import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createPollSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { emitSocketEvent } from "@/lib/socket-server";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function GET() {
  try {
    await requireRole(1);

    const polls = await prisma.poll.findMany({
      orderBy: { created_at: "desc" },
      include: {
        created_by: { select: USER_REF_SELECT },
        votes: {
          include: {
            user: { select: USER_REF_SELECT },
          },
        },
      },
    });

    return NextResponse.json({ polls });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createPollSchema.parse(body);

    const expiresAtDate = data.expires_at ? new Date(data.expires_at) : null;

    const poll = await prisma.poll.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        expires_at: expiresAtDate,
        created_by_id: user.id,
      },
      include: {
        created_by: { select: USER_REF_SELECT },
        votes: {
          include: {
            user: { select: USER_REF_SELECT },
          },
        },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "POLL_CREATED",
      details: {
        poll_id: poll.id,
        title: poll.title,
        expires_at: expiresAtDate ? expiresAtDate.toISOString() : null,
      },
    });

    if (expiresAtDate) {
      await createGlobalCalendarAppointment({
        title: `Abstimmung endet: ${poll.title}`,
        description: poll.description ?? "Fälligkeit der Abstimmung",
        startsAt: expiresAtDate,
        createdById: user.id,
        source: "polls",
        linkUrl: `/dashboard/polls?highlight=${poll.id}`,
      });
    }

    emitSocketEvent("poll:created", poll);

    return NextResponse.json({ poll }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
