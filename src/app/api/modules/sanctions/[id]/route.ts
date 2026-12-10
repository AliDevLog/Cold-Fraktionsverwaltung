import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateFactionStrikeSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import { MAX_ACTIVE_STRIKES } from "@/modules/sanctions/constants";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

const FACTION_REF_SELECT = {
  id: true,
  name: true,
  short_code: true,
  color_hex: true,
  faction_type: true,
  is_active: true,
  logo_url: true,
} as const;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const data = updateFactionStrikeSchema.parse(body);

    const existing = await prisma.factionStrike.findUnique({
      where: { id },
      include: { faction: { select: FACTION_REF_SELECT } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Strike nicht gefunden." },
        { status: 404 }
      );
    }

    const now = new Date();

    if (data.action === "RESTORE") {
      const stillUnexpired = existing.expires_at.getTime() > now.getTime();
      if (stillUnexpired) {
        const activeCount = await prisma.factionStrike.count({
          where: {
            faction_id: existing.faction_id,
            revoked_at: null,
            expires_at: { gt: now },
            id: { not: existing.id },
          },
        });
        if (activeCount >= MAX_ACTIVE_STRIKES) {
          return NextResponse.json(
            {
              error: `Wiederherstellen nicht möglich: ${existing.faction.name} hat bereits ${MAX_ACTIVE_STRIKES}/${MAX_ACTIVE_STRIKES} aktive Strikes.`,
            },
            { status: 400 }
          );
        }
      }
    }

    const updated = await prisma.factionStrike.update({
      where: { id },
      data:
        data.action === "REVOKE"
          ? {
              revoked_at: now,
              revoked_by_id: user.id,
              revoke_reason: data.revoke_reason ?? null,
            }
          : {
              revoked_at: null,
              revoked_by_id: null,
              revoke_reason: null,
            },
      include: {
        faction: { select: FACTION_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
        revoked_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action:
        data.action === "REVOKE"
          ? "FACTION_STRIKE_REVOKED"
          : "FACTION_STRIKE_RESTORED",
      details: {
        strike_id: id,
        faction_id: existing.faction_id,
        faction_name: existing.faction.name,
        revoke_reason: data.revoke_reason ?? null,
      },
    });

    emitSocketEvent("sanctions:strike:updated", updated);

    return NextResponse.json({ strike: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const existing = await prisma.factionStrike.findUnique({
      where: { id },
      include: {
        faction: { select: { id: true, name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Strike nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.factionStrike.delete({ where: { id } });

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_STRIKE_DELETED",
      details: {
        strike_id: id,
        faction_id: existing.faction_id,
        faction_name: existing.faction.name,
      },
    });

    emitSocketEvent("sanctions:strike:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
