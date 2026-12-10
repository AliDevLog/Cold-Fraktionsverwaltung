import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateAppointmentSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent, emitToUser } from "@/lib/socket-server";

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
    const data = updateAppointmentSchema.parse(body);

    const existing = await prisma.appointment.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Termin nicht gefunden." },
        { status: 404 }
      );
    }

    const canEdit =
      existing.created_by_id === user.id ||
      (existing.is_global && user.role_level === 3);

    if (!canEdit) {
      return NextResponse.json(
        { error: "Du darfst diesen Termin nicht bearbeiten." },
        { status: 403 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.starts_at !== undefined
          ? {
              starts_at: new Date(data.starts_at),
              discord_notified_at: null,
            }
          : {}),
        ...(data.is_global !== undefined ? { is_global: data.is_global } : {}),
      },
      include: {
        created_by: { select: CREATOR_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "APPOINTMENT_UPDATED",
      details: {
        appointment_id: id,
        title: updated.title,
        is_global: updated.is_global,
      },
    });

    if (existing.is_global && !updated.is_global) {
      // Switched from global to private -> remove for others, update for owner
      emitSocketEvent("appointment:deleted", { id });
      emitToUser(updated.created_by_id, "appointment:created", updated);
    } else if (updated.is_global) {
      emitSocketEvent("appointment:updated", updated);
    } else {
      emitToUser(updated.created_by_id, "appointment:updated", updated);
    }

    return NextResponse.json({ appointment: updated });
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

    const existing = await prisma.appointment.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Termin nicht gefunden." },
        { status: 404 }
      );
    }

    const canDelete =
      existing.created_by_id === user.id ||
      (existing.is_global && user.role_level === 3);

    if (!canDelete) {
      return NextResponse.json(
        { error: "Du darfst diesen Termin nicht löschen." },
        { status: 403 }
      );
    }

    await prisma.appointment.delete({ where: { id } });

    await createAuditLog({
      actorId: user.id,
      action: "APPOINTMENT_DELETED",
      details: {
        appointment_id: id,
        title: existing.title,
      },
    });

    if (existing.is_global) {
      emitSocketEvent("appointment:deleted", { id });
    } else {
      emitToUser(existing.created_by_id, "appointment:deleted", { id });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
