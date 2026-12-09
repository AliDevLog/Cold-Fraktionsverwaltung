import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { uuidSchema, votePollSchema } from "@/lib/validation";
import { emitSocketEvent } from "@/lib/socket-server";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { choice } = votePollSchema.parse(body);

    const poll = await prisma.poll.findUnique({
      where: { id },
      select: { id: true, expires_at: true },
    });

    if (!poll) {
      return NextResponse.json(
        { error: "Abstimmung nicht gefunden." },
        { status: 404 }
      );
    }

    if (poll.expires_at && poll.expires_at <= new Date()) {
      return NextResponse.json(
        { error: "Diese Abstimmung ist bereits abgelaufen." },
        { status: 400 }
      );
    }

    const existingVote = await prisma.pollVote.findUnique({
      where: {
        poll_id_user_id: {
          poll_id: id,
          user_id: user.id,
        },
      },
    });

    if (existingVote) {
      if (existingVote.choice === choice) {
        // Toggle off if clicking the same choice again
        await prisma.pollVote.delete({
          where: { id: existingVote.id },
        });
      } else {
        await prisma.pollVote.update({
          where: { id: existingVote.id },
          data: { choice },
        });
      }
    } else {
      await prisma.pollVote.create({
        data: {
          poll_id: id,
          user_id: user.id,
          choice,
        },
      });
    }

    const updatedPoll = await prisma.poll.findUnique({
      where: { id },
      include: {
        created_by: { select: USER_REF_SELECT },
        votes: {
          include: {
            user: { select: USER_REF_SELECT },
          },
        },
      },
    });

    if (updatedPoll) {
      emitSocketEvent("poll:updated", updatedPoll);
    }

    return NextResponse.json({ poll: updatedPoll });
  } catch (err) {
    return handleApiError(err);
  }
}
