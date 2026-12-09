import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  isMasterDiscordId,
  requireRole,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { createUserSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent, getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    await requireRole(3);

    const users = await prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: [{ role_level: "desc" }, { created_at: "asc" }],
    });

    return NextResponse.json({
      users,
      onlineUserIds: getOnlineUserIds(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user: actor } = await requireRole(3);
    const body = await req.json();
    const data = createUserSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { username: data.username },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Dieser Benutzername ist bereits vergeben." },
        { status: 409 }
      );
    }

    if (data.discord_id) {
      const existingDiscord = await prisma.user.findUnique({
        where: { discord_id: data.discord_id },
        select: { id: true },
      });
      if (existingDiscord) {
        return NextResponse.json(
          { error: "Diese Discord-ID ist bereits einem anderen Account zugewiesen." },
          { status: 409 }
        );
      }
    }

    // Unusable random hash since authentication is strictly Discord-only
    const unusableHash = `DISCORD_ONLY_${crypto.randomBytes(32).toString("hex")}`;

    const created = await prisma.user.create({
      data: {
        username: data.username,
        display_name: data.display_name,
        discord_id: data.discord_id,
        password_hash: unusableHash,
        avatar_url: "/default-avatar.svg",
        role_level: isMasterDiscordId(data.discord_id) ? 3 : data.role_level,
        is_active: true,
      },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(created);

    await createAuditLog({
      actorId: actor.id,
      action: "USER_CREATED",
      targetUserId: safeUser.id,
      details: {
        username: safeUser.username,
        display_name: safeUser.display_name,
        discord_id: safeUser.discord_id,
        role_level: safeUser.role_level,
      },
    });

    emitSocketEvent("user:created", safeUser);

    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
