import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateFactionProtectionSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const FACTION_PROTECTION_SELECT = {
  id: true,
  name: true,
  short_code: true,
  faction_type: true,
  is_active: true,
  color_hex: true,
  logo_url: true,
  build_protection_until: true,
  camper_protection_until: true,
} as const;

export async function GET() {
  try {
    await requireRole(1);

    const factions = await prisma.faction.findMany({
      orderBy: { name: "asc" },
      select: FACTION_PROTECTION_SELECT,
    });

    return NextResponse.json({ factions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = updateFactionProtectionSchema.parse(body);

    const existing = await prisma.faction.findUnique({
      where: { id: data.faction_id },
      select: { id: true, name: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Fraktion wurde nicht gefunden." },
        { status: 404 }
      );
    }

    const updated = await prisma.faction.update({
      where: { id: data.faction_id },
      data: {
        ...(data.build_protection_until !== undefined
          ? {
              build_protection_until: data.build_protection_until
                ? new Date(data.build_protection_until)
                : null,
            }
          : {}),
        ...(data.camper_protection_until !== undefined
          ? {
              camper_protection_until: data.camper_protection_until
                ? new Date(data.camper_protection_until)
                : null,
            }
          : {}),
      },
      select: FACTION_PROTECTION_SELECT,
    });

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_PROTECTION_UPDATED",
      details: {
        faction_id: updated.id,
        faction_name: updated.name,
        build_protection_until:
          updated.build_protection_until?.toISOString() ?? null,
        camper_protection_until:
          updated.camper_protection_until?.toISOString() ?? null,
      },
    });

    emitSocketEvent("protection:updated", updated);

    return NextResponse.json({ faction: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
