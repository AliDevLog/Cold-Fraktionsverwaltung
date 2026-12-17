import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateMemberListSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import type { FactionMemberListItem, FactionType } from "@/types/app";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ factionId: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { factionId } = await context.params;
    const id = uuidSchema.parse(factionId);

    const body = await req.json();
    const { members } = updateMemberListSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id },
    });

    if (!faction) {
      return NextResponse.json(
        { error: "Fraktion nicht gefunden" },
        { status: 404 }
      );
    }

    const saved = await prisma.factionMemberList.upsert({
      where: { faction_id: id },
      create: {
        faction_id: id,
        members: members as Prisma.InputJsonValue,
        updated_by_id: user.id,
      },
      update: {
        members: members as Prisma.InputJsonValue,
        updated_by_id: user.id,
      },
      include: {
        updated_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_MEMBER_LIST_UPDATED",
      details: {
        faction_id: faction.id,
        faction_name: faction.name,
        member_count: members.length,
      },
    });

    const item: FactionMemberListItem = {
      id: faction.id,
      name: faction.name,
      short_code: faction.short_code,
      faction_type: faction.faction_type as FactionType,
      is_active: faction.is_active,
      logo_url: faction.logo_url,
      color_hex: faction.color_hex,
      members,
      updated_at: saved.updated_at.toISOString(),
      updated_by: saved.updated_by,
    };

    emitSocketEvent("member-list:updated", item);

    return NextResponse.json({ faction: item });
  } catch (err) {
    return handleApiError(err);
  }
}
