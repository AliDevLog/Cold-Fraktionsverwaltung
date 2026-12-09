import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import crypto from "crypto";

const prisma = new PrismaClient();

function generateSecurePassword(length = 16): string {
  const charset =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
  const bytes = crypto.randomBytes(length);
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }
  return password;
}

export async function ensureInitialAdmin(): Promise<void> {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    return;
  }

  const username = "leitung";
  const initialPassword =
    process.env.ADMIN_INITIAL_PASSWORD || "frakverwaltung1234";
  const passwordHash = await argon2.hash(initialPassword, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const admin = await prisma.user.create({
    data: {
      username,
      display_name: "Fraktionsverwaltungs-Leitung",
      password_hash: passwordHash,
      avatar_url: "/default-avatar.svg",
      role_level: 3,
      is_active: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actor_id: admin.id,
      action: "USER_CREATED",
      target_user_id: admin.id,
      details: {
        source: "initial_seed",
        role_level: 3,
        username: admin.username,
      },
    },
  });

  console.log("\n========================================================");
  console.log("  INITIALER LEITUNGS-ACCOUNT WURDE ERSTELLT");
  console.log("========================================================");
  console.log(`  Benutzername : ${username}`);
  console.log(`  Passwort     : ${initialPassword}`);
  console.log("  Rang         : 3 (Fraktionsverwaltungs-Leitung)");
  console.log("--------------------------------------------------------");
  console.log("  Bitte Zugangsdaten sicher speichern & Passwort ändern!");
  console.log("========================================================\n");
}

async function main() {
  await ensureInitialAdmin();
}

// Run directly when executed via `tsx prisma/seed.ts`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/seed.ts");

if (isDirectRun) {
  main()
    .catch((err) => {
      console.error("Seed-Fehler:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
