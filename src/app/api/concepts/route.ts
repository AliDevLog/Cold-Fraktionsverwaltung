import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createConceptSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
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

    const concepts = await prisma.concept.findMany({
      orderBy: { created_at: "desc" },
      include: {
        created_by: {
          select: CREATOR_SELECT,
        },
      },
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

    const concept = await prisma.concept.create({
      data: {
        faction_name: data.faction_name,
        concept_url: data.concept_url ?? null,
        concept_file_url: data.concept_file_url ?? null,
        ticket_url: data.ticket_url,
        invited_period: data.invited_period,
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
      },
    });

    emitSocketEvent("concept:created", concept);

    return NextResponse.json({ concept }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
