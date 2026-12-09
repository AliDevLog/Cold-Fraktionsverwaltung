import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateConceptStatusSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "concepts");

async function safeUnlinkConceptFile(fileUrl: string | null) {
  if (!fileUrl || !fileUrl.startsWith("/uploads/concepts/")) return;
  const target = path.join(UPLOAD_DIR, path.basename(fileUrl));
  if (target.startsWith(UPLOAD_DIR)) {
    await fs.unlink(target).catch(() => {});
  }
}

const CREATOR_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { status } = updateConceptStatusSchema.parse(body);

    const existing = await prisma.concept.findUnique({
      where: { id },
      select: { id: true, faction_name: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Konzept nicht gefunden." },
        { status: 404 }
      );
    }

    const updated = await prisma.concept.update({
      where: { id },
      data: { status },
      include: {
        created_by: {
          select: CREATOR_SELECT,
        },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CONCEPT_STATUS_UPDATED",
      details: {
        concept_id: id,
        faction_name: existing.faction_name,
        previous_status: existing.status,
        new_status: status,
      },
    });

    emitSocketEvent("concept:updated", updated);

    return NextResponse.json({ concept: updated });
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

    const existing = await prisma.concept.findUnique({
      where: { id },
      select: {
        id: true,
        faction_name: true,
        concept_file_url: true,
        member_list_file_url: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Konzept nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.concept.delete({ where: { id } });

    await Promise.all([
      safeUnlinkConceptFile(existing.concept_file_url),
      safeUnlinkConceptFile(existing.member_list_file_url),
    ]);

    await createAuditLog({
      actorId: user.id,
      action: "CONCEPT_DELETED",
      details: {
        concept_id: id,
        faction_name: existing.faction_name,
      },
    });

    emitSocketEvent("concept:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
