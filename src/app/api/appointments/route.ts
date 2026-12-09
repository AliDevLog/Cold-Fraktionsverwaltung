import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createAppointmentSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { emitToUser } from "@/lib/socket-server";

const CREATOR_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function GET() {
  try {
    const { user } = await requireRole(1);

    const appointments = await prisma.appointment.findMany({
      where: {
        OR: [{ is_global: true }, { created_by_id: user.id }],
      },
      orderBy: { starts_at: "asc" },
      include: {
        created_by: { select: CREATOR_SELECT },
      },
    });

    return NextResponse.json({ appointments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createAppointmentSchema.parse(body);

    if (data.is_global) {
      const appointment = await createGlobalCalendarAppointment({
        title: data.title,
        description: data.description ?? null,
        startsAt: new Date(data.starts_at),
        createdById: user.id,
        source: "appointments",
      });
      return NextResponse.json({ appointment }, { status: 201 });
    }

    const appointment = await prisma.appointment.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        starts_at: new Date(data.starts_at),
        is_global: false,
        created_by_id: user.id,
      },
      include: {
        created_by: { select: CREATOR_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "APPOINTMENT_CREATED",
      details: {
        appointment_id: appointment.id,
        title: appointment.title,
        is_global: false,
        starts_at: appointment.starts_at.toISOString(),
      },
    });

    emitToUser(user.id, "appointment:created", appointment);

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
