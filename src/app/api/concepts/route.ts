import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createConceptSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { emitSocketEvent } from "@/lib/socket-server";

const CREATOR_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function GET() {
  try {
    await requireRole(1);

    const rawConcepts = await prisma.concept.findMany({
      orderBy: { created_at: "desc" },
      include: {
        created_by: {
          select: CREATOR_SELECT,
        },
      },
    });

    const concepts = rawConcepts.sort((a, b) => {
      if (a.scheduled_at && !b.scheduled_at) return -1;
      if (!a.scheduled_at && b.scheduled_at) return 1;
      if (a.scheduled_at && b.scheduled_at) {
        return a.scheduled_at.getTime() - b.scheduled_at.getTime();
      }
      return b.created_at.getTime() - a.created_at.getTime();
    });

    return NextResponse.json({ concepts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createConceptSchema.parse(body);

    const scheduledAtDate = data.scheduled_at
      ? new Date(data.scheduled_at)
      : null;

    const concept = await prisma.concept.create({
      data: {
        faction_name: data.faction_name,
        concept_url: data.concept_url ?? null,
        concept_file_url: data.concept_file_url ?? null,
        ticket_url: data.ticket_url,
        invited_period: data.invited_period,
        scheduled_at: scheduledAtDate,
        member_list_url: data.member_list_url ?? null,
        member_list_file_url: data.member_list_file_url ?? null,
        status: data.status,
        created_by_id: user.id,
      },
      include: {
        created_by: {
          select: CREATOR_SELECT,
        },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CONCEPT_CREATED",
      details: {
        concept_id: concept.id,
        faction_name: concept.faction_name,
        status: concept.status,
        scheduled_at: scheduledAtDate ? scheduledAtDate.toISOString() : null,
      },
    });

    if (scheduledAtDate) {
      await createGlobalCalendarAppointment({
        title: `Konzept: ${concept.faction_name}`,
        description: `Ticket: ${concept.ticket_url}`,
        startsAt: scheduledAtDate,
        createdById: user.id,
        source: "concepts",
        linkUrl: `/dashboard/concepts?highlight=${concept.id}&open=1`,
      });
    }

    emitSocketEvent("concept:created", concept);

    return NextResponse.json({ concept }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
