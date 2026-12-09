import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateTopicSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "topics");

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

async function safeUnlinkTopicImages(urls: unknown) {
  if (!Array.isArray(urls)) return;
  for (const url of urls) {
    if (typeof url === "string" && url.startsWith("/uploads/topics/")) {
      const target = path.join(UPLOAD_DIR, path.basename(url));
      if (target.startsWith(UPLOAD_DIR)) {
        await fs.unlink(target).catch(() => {});
      }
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
    const data = updateTopicSchema.parse(body);

    const existing = await prisma.topic.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Thema nicht gefunden." },
        { status: 404 }
      );
    }

    const updateData: {
      is_completed?: boolean;
      completed_at?: Date | null;
      completed_by_id?: string | null;
      assigned_to_id?: string | null;
      title?: string;
      description?: string;
      image_urls?: Prisma.InputJsonValue;
      links?: Prisma.InputJsonValue;
    } = {};

    if (typeof data.is_completed === "boolean") {
      updateData.is_completed = data.is_completed;
      updateData.completed_at = data.is_completed ? new Date() : null;
      updateData.completed_by_id = data.is_completed ? user.id : null;
    }

    if (data.assigned_to_id !== undefined) {
      updateData.assigned_to_id = data.assigned_to_id;
    }
    if (data.title !== undefined) {
      updateData.title = data.title;
    }
    if (data.description !== undefined) {
      updateData.description = data.description;
    }
    if (data.image_urls !== undefined) {
      updateData.image_urls = data.image_urls as Prisma.InputJsonValue;
      // Clean up images that were removed during edit
      const prevImages = Array.isArray(existing.image_urls)
        ? existing.image_urls
        : [];
      const removed = prevImages.filter(
        (u) => typeof u === "string" && !data.image_urls!.includes(u)
      );
      await safeUnlinkTopicImages(removed);
    }
    if (data.links !== undefined) {
      updateData.links = data.links as Prisma.InputJsonValue;
    }

    const updated = await prisma.topic.update({
      where: { id },
      data: updateData,
      include: {
        assigned_to: { select: USER_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
        completed_by: { select: USER_REF_SELECT },
      },
    });

    const normalized = {
      ...updated,
      image_urls: Array.isArray(updated.image_urls) ? updated.image_urls : [],
      links: Array.isArray(updated.links) ? updated.links : [],
    };

    if (typeof data.is_completed === "boolean") {
      await createAuditLog({
        actorId: user.id,
        action: data.is_completed ? "TOPIC_COMPLETED" : "TOPIC_REOPENED",
        details: {
          topic_id: id,
          title: updated.title,
        },
      });
    } else if (
      data.title !== undefined ||
      data.description !== undefined ||
      data.image_urls !== undefined ||
      data.links !== undefined
    ) {
      await createAuditLog({
        actorId: user.id,
        action: "TOPIC_UPDATED",
        details: {
          topic_id: id,
          title: updated.title,
        },
      });
    }

    emitSocketEvent("topic:updated", normalized);

    return NextResponse.json({ topic: normalized });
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

    const existing = await prisma.topic.findUnique({
      where: { id },
      select: { id: true, title: true, image_urls: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Thema nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.topic.delete({ where: { id } });
    await safeUnlinkTopicImages(existing.image_urls);

    await createAuditLog({
      actorId: user.id,
      action: "TOPIC_DELETED",
      details: {
        topic_id: id,
        title: existing.title,
      },
    });

    emitSocketEvent("topic:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
