import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateProtocolSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "protocols");

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

function collectTopicImages(topicsJson: unknown): string[] {
  if (!Array.isArray(topicsJson)) return [];
  const urls: string[] = [];
  for (const t of topicsJson) {
    if (t && typeof t === "object" && Array.isArray((t as { image_urls?: unknown }).image_urls)) {
      for (const u of (t as { image_urls: unknown[] }).image_urls) {
        if (typeof u === "string" && u.startsWith("/uploads/protocols/")) {
          urls.push(u);
        }
      }
    }
  }
  return urls;
}

async function safeUnlinkImages(urls: string[]) {
  for (const url of urls) {
    const target = path.join(UPLOAD_DIR, path.basename(url));
    if (target.startsWith(UPLOAD_DIR)) {
      await fs.unlink(target).catch(() => {});
    }
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const data = updateProtocolSchema.parse(body);

    const existing = await prisma.protocol.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Protokoll nicht gefunden." },
        { status: 404 }
      );
    }

    const updated = await prisma.protocol.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.attendees !== undefined
          ? { attendees: data.attendees as Prisma.InputJsonValue }
          : {}),
        ...(data.topics !== undefined
          ? { topics: data.topics as Prisma.InputJsonValue }
          : {}),
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    if (data.topics !== undefined) {
      const oldImages = collectTopicImages(existing.topics);
      const newImages = new Set(collectTopicImages(data.topics));
      const removed = oldImages.filter((u) => !newImages.has(u));
      await safeUnlinkImages(removed);
    }

    await createAuditLog({
      actorId: user.id,
      action: "PROTOCOL_UPDATED",
      details: {
        protocol_id: id,
        title: updated.title,
      },
    });

    emitSocketEvent("protocol:updated", updated);

    return NextResponse.json({ protocol: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const existing = await prisma.protocol.findUnique({
      where: { id },
      select: { id: true, title: true, topics: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Protokoll nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.protocol.delete({ where: { id } });
    await safeUnlinkImages(collectTopicImages(existing.topics));

    await createAuditLog({
      actorId: user.id,
      action: "PROTOCOL_DELETED",
      details: {
        protocol_id: id,
        title: existing.title,
      },
    });

    emitSocketEvent("protocol:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
