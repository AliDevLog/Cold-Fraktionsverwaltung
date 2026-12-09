import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createProtocolSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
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

    const [protocols, members] = await Promise.all([
      prisma.protocol.findMany({
        orderBy: { created_at: "desc" },
        include: {
          created_by: { select: USER_REF_SELECT },
        },
      }),
      prisma.user.findMany({
        where: { is_active: true },
        select: USER_REF_SELECT,
        orderBy: { display_name: "asc" },
      }),
    ]);

    return NextResponse.json({ protocols, members });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createProtocolSchema.parse(body);

    const protocol = await prisma.protocol.create({
      data: {
        title: data.title,
        attendees: data.attendees as Prisma.InputJsonValue,
        topics: data.topics as Prisma.InputJsonValue,
        created_by_id: user.id,
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "PROTOCOL_CREATED",
      details: {
        protocol_id: protocol.id,
        title: protocol.title,
        attendee_count: data.attendees.length,
        topic_count: data.topics.length,
      },
    });

    emitSocketEvent("protocol:created", protocol);

    return NextResponse.json({ protocol }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
