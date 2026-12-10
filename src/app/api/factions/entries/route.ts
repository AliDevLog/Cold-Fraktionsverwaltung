import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createFactionEntriesSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const ENTRY_INCLUDE = {
  faction: {
    select: {
      id: true,
      name: true,
      short_code: true,
      color_hex: true,
      faction_type: true,
    },
  },
  created_by: {
    select: {
      id: true,
      username: true,
      display_name: true,
      avatar_url: true,
    },
  },
} as const;

export async function GET(req: NextRequest) {
  try {
    await requireRole(1);
    const { searchParams } = new URL(req.url);
    const factionId = searchParams.get("factionId")?.trim() || undefined;

    const entries = await prisma.factionEntry.findMany({
      where: factionId ? { faction_id: factionId } : undefined,
      orderBy: { created_at: "desc" },
      include: ENTRY_INCLUDE,
      take: 500,
    });

    return NextResponse.json({ entries });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createFactionEntriesSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id: data.faction_id },
      select: { id: true, name: true, short_code: true },
    });

    if (!faction) {
      return NextResponse.json(
        { error: "Fraktion nicht gefunden." },
        { status: 404 }
      );
    }

    const createdEntries = await prisma.$transaction(
      data.entries.map((entry) =>
        prisma.factionEntry.create({
          data: {
            faction_id: faction.id,
            category: entry.category,
            description: entry.description ?? null,
            amount: entry.amount,
            created_by_id: user.id,
          },
          include: ENTRY_INCLUDE,
        })
      )
    );

    for (const item of createdEntries) {
      await createAuditLog({
        actorId: user.id,
        action: "FACTION_ENTRY_CREATED",
        details: {
          entry_id: item.id,
          faction_id: faction.id,
          faction_name: faction.name,
          category: item.category,
          description: item.description,
          amount: item.amount,
        },
      });
      emitSocketEvent("faction_entry:created", item);
    }

    return NextResponse.json({ entries: createdEntries }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
