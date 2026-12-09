import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  requireAuth,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { BACKGROUND_PRESETS } from "@/lib/backgrounds";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const BG_DIR = path.join(process.cwd(), "public", "uploads", "backgrounds");

function isSupportedImage(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

async function safeUnlinkBackground(url: string | null) {
  if (!url || !url.startsWith("/uploads/backgrounds/")) return;
  const target = path.join(BG_DIR, path.basename(url));
  if (target.startsWith(BG_DIR)) {
    await fs.unlink(target).catch(() => {});
  }
}

const presetSchema = z.object({
  preset_id: z
    .string()
    .refine(
      (id) => BACKGROUND_PRESETS.some((p) => p.id === id),
      "Unbekannter Hintergrund-Vorschlag"
    ),
});

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    const body = await req.json();
    const { preset_id } = presetSchema.parse(body);

    const oldBg = user.background_url;
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { background_url: preset_id },
      select: SAFE_USER_SELECT,
    });

    await safeUnlinkBackground(oldBg);

    const safeUser = toSafeUser(updated);
    await createAuditLog({
      actorId: user.id,
      action: "BACKGROUND_CHANGED",
      targetUserId: user.id,
      details: { preset_id },
    });

    emitSocketEvent("user:updated", safeUser);
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    const formData = await req.formData();
    const file = formData.get("background");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Keine Bilddatei hochgeladen." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Das Hintergrundbild darf maximal 5 MB groß sein." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    if (!isSupportedImage(inputBuffer)) {
      return NextResponse.json(
        { error: "Erlaubt sind ausschließlich JPEG, PNG und WebP." },
        { status: 400 }
      );
    }

    await fs.mkdir(BG_DIR, { recursive: true });

    const processed = await sharp(inputBuffer)
      .rotate()
      .resize(1920, 1080, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();

    const filename = `${crypto.randomUUID()}.webp`;
    await fs.writeFile(path.join(BG_DIR, filename), processed);

    const newUrl = `/uploads/backgrounds/${filename}`;
    const oldBg = user.background_url;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { background_url: newUrl },
      select: SAFE_USER_SELECT,
    });

    if (oldBg !== newUrl) {
      await safeUnlinkBackground(oldBg);
    }

    const safeUser = toSafeUser(updated);
    await createAuditLog({
      actorId: user.id,
      action: "BACKGROUND_CHANGED",
      targetUserId: user.id,
      details: { custom_url: newUrl },
    });

    emitSocketEvent("user:updated", safeUser);
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
