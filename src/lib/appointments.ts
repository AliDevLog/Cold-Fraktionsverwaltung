import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export interface GlobalAppointmentInput {
  title: string;
  description?: string | null;
  startsAt: Date;
  createdById: string;
  source?: string;
  linkUrl?: string | null;
}

/**
 * Zentraler Helper für alle Module:
 * Erstellt automatisch einen globalen Termin im Terminkalender
 * und sendet ihn per Socket.IO live an alle verbundenen Benutzer.
 */
export async function createGlobalCalendarAppointment(
  input: GlobalAppointmentInput
) {
  const appointment = await prisma.appointment.create({
    data: {
      title: input.title,
      description: input.description ?? null,
      starts_at: input.startsAt,
      is_global: true,
      link_url: input.linkUrl ?? null,
      created_by_id: input.createdById,
    },
    include: {
      created_by: {
        select: {
          id: true,
          username: true,
          display_name: true,
          avatar_url: true,
        },
      },
    },
  });

  await createAuditLog({
    actorId: input.createdById,
    action: "APPOINTMENT_CREATED",
    details: {
      appointment_id: appointment.id,
      title: appointment.title,
      is_global: true,
      starts_at: appointment.starts_at.toISOString(),
      source: input.source ?? "module",
    },
  });

  emitSocketEvent("appointment:created", appointment);
  return appointment;
}
