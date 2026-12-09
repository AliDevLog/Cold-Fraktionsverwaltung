import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createTopicSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

function normalizeTopic(topic: {
  id: string;
  title: string;
  description: string;
  image_urls: Prisma.JsonValue;
  links: Prisma.JsonValue;
  is_completed: boolean;
  completed_at: Date | null;
  assigned_to_id: string | null;
  created_by_id: string;
  completed_by_id: string | null;
  created_at: Date;
  updated_at: Date;
  assigned_to: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
  created_by: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
  completed_by: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
}) {
  return {
    ...topic,
    image_urls: Array.isArray(topic.image_urls) ? topic.image_urls : [],
    links: Array.isArray(topic.links) ? topic.links : [],
  };
}

export async function GET() {
  try {
    await requireRole(1);

    const [topics, members] = await Promise.all([
      prisma.topic.findMany({
        orderBy: [
          { is_completed: "asc" },
          { completed_at: "desc" },
          { created_at: "desc" },
        ],
        include: {
          assigned_to: { select: USER_REF_SELECT },
          created_by: { select: USER_REF_SELECT },
          completed_by: { select: USER_REF_SELECT },
        },
      }),
      prisma.user.findMany({
        where: { is_active: true },
        select: USER_REF_SELECT,
        orderBy: { display_name: "asc" },
      }),
    ]);

    return NextResponse.json({
      topics: topics.map(normalizeTopic),
      members,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createTopicSchema.parse(body);

    if (data.assigned_to_id) {
      const assignee = await prisma.user.findUnique({
        where: { id: data.assigned_to_id },
        select: { id: true, is_active: true },
      });
      if (!assignee || !assignee.is_active) {
        return NextResponse.json(
          { error: "Zugewiesener Benutzer wurde nicht gefunden oder ist gesperrt." },
          { status: 400 }
        );
      }
    }

    const created = await prisma.topic.create({
      data: {
        title: data.title,
        description: data.description,
        image_urls: data.image_urls as Prisma.InputJsonValue,
        links: data.links as Prisma.InputJsonValue,
        assigned_to_id: data.assigned_to_id ?? null,
        created_by_id: user.id,
      },
      include: {
        assigned_to: { select: USER_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
        completed_by: { select: USER_REF_SELECT },
      },
    });

    const normalized = normalizeTopic(created);

    await createAuditLog({
      actorId: user.id,
      action: "TOPIC_CREATED",
      targetUserId: data.assigned_to_id ?? null,
      details: {
        topic_id: created.id,
        title: created.title,
      },
    });

    emitSocketEvent("topic:created", normalized);

    return NextResponse.json({ topic: normalized }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
