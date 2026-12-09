import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createFactionSchema } from "@/lib/validation";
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

    const factions = await prisma.faction.findMany({
      orderBy: { name: "asc" },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    return NextResponse.json({ factions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createFactionSchema.parse(body);

    const faction = await prisma.faction.create({
      data: {
        name: data.name,
        short_code: data.short_code,
        faction_type: data.faction_type,
        is_active: data.is_active ?? true,
        logo_url: data.logo_url ?? null,
        leaders: data.leaders as Prisma.InputJsonValue,
        color_hex: data.color_hex,
        color_id: data.color_id ?? null,
        radio_freq: data.radio_freq,
        location: data.location,
        created_by_id: user.id,
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_CREATED",
      details: {
        faction_id: faction.id,
        name: faction.name,
        short_code: faction.short_code,
      },
    });

    emitSocketEvent("faction:created", faction);

    return NextResponse.json({ faction }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
