import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateConceptSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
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
    const data = updateConceptSchema.parse(body);

    const existing = await prisma.concept.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Konzept nicht gefunden." },
        { status: 404 }
      );
    }

    const nextScheduledAt =
      data.scheduled_at !== undefined
        ? data.scheduled_at
          ? new Date(data.scheduled_at)
          : null
        : undefined;

    const updated = await prisma.concept.update({
      where: { id },
      data: {
        ...(data.faction_name !== undefined
          ? { faction_name: data.faction_name }
          : {}),
        ...(data.concept_url !== undefined
          ? { concept_url: data.concept_url }
          : {}),
        ...(data.concept_file_url !== undefined
          ? { concept_file_url: data.concept_file_url }
          : {}),
        ...(data.ticket_url !== undefined
          ? { ticket_url: data.ticket_url }
          : {}),
        ...(data.invited_period !== undefined
          ? { invited_period: data.invited_period }
          : {}),
        ...(nextScheduledAt !== undefined
          ? { scheduled_at: nextScheduledAt }
          : {}),
        ...(data.member_list_url !== undefined
          ? { member_list_url: data.member_list_url }
          : {}),
        ...(data.member_list_file_url !== undefined
          ? { member_list_file_url: data.member_list_file_url }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
      include: {
        created_by: {
          select: CREATOR_SELECT,
        },
      },
    });

    // Clean up old files if replaced or removed
    if (
      data.concept_file_url !== undefined &&
      existing.concept_file_url &&
      existing.concept_file_url !== data.concept_file_url
    ) {
      await safeUnlinkConceptFile(existing.concept_file_url);
    }
    if (
      data.member_list_file_url !== undefined &&
      existing.member_list_file_url &&
      existing.member_list_file_url !== data.member_list_file_url
    ) {
      await safeUnlinkConceptFile(existing.member_list_file_url);
    }

    // Create global calendar appointment if a new scheduled_at was set
    if (
      nextScheduledAt &&
      (!existing.scheduled_at ||
        existing.scheduled_at.getTime() !== nextScheduledAt.getTime())
    ) {
      await createGlobalCalendarAppointment({
        title: `Konzept: ${updated.faction_name}`,
        description: `Zeitraum: ${updated.invited_period} · Ticket: ${updated.ticket_url}`,
        startsAt: nextScheduledAt,
        createdById: user.id,
        source: "concepts",
        linkUrl: `/dashboard/concepts?highlight=${updated.id}&open=1`,
      });
    }

    const isStatusOnly =
      data.status !== undefined && Object.keys(data).length === 1;

    await createAuditLog({
      actorId: user.id,
      action: isStatusOnly ? "CONCEPT_STATUS_UPDATED" : "CONCEPT_UPDATED",
      details: {
        concept_id: id,
        faction_name: updated.faction_name,
        status: updated.status,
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
