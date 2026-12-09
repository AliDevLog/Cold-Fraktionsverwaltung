import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  requireAuth,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const AVATAR_DIR = path.join(process.cwd(), "public", "uploads", "avatars");

function detectImageMime(buffer: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    const formData = await req.formData();
    const file = formData.get("avatar");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Keine Bilddatei hochgeladen." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Die Datei darf maximal 2 MB groß sein." },
        { status: 400 }
      );
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageMime(inputBuffer);

    if (!detectedMime) {
      return NextResponse.json(
        {
          error:
            "Ungültiges Dateiformat. Erlaubt sind ausschließlich JPEG, PNG und WebP.",
        },
        { status: 400 }
      );
    }

    await fs.mkdir(AVATAR_DIR, { recursive: true });

    const processedBuffer = await sharp(inputBuffer)
      .rotate()
      .resize(256, 256, { fit: "cover", position: "center" })
      .webp({ quality: 88 })
      .toBuffer();

    const filename = `${crypto.randomUUID()}.webp`;
    const targetPath = path.join(AVATAR_DIR, filename);
    await fs.writeFile(targetPath, processedBuffer);

    const newAvatarUrl = `/uploads/avatars/${filename}`;
    const oldAvatarUrl = user.avatar_url;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { avatar_url: newAvatarUrl },
      select: SAFE_USER_SELECT,
    });

    // Clean up previous custom avatar safely
    if (oldAvatarUrl && oldAvatarUrl.startsWith("/uploads/avatars/")) {
      const oldBasename = path.basename(oldAvatarUrl);
      const oldPath = path.join(AVATAR_DIR, oldBasename);
      if (oldPath.startsWith(AVATAR_DIR) && oldBasename !== filename) {
        await fs.unlink(oldPath).catch(() => {});
      }
    }

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: user.id,
      action: "AVATAR_CHANGED",
      targetUserId: user.id,
      details: {
        mime: detectedMime,
        new_avatar_url: newAvatarUrl,
      },
    });

    emitSocketEvent("user:updated", safeUser);

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
