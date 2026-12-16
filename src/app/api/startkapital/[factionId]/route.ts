import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import {
  updateFactionStartkapitalSchema,
  uuidSchema,
} from "@/lib/validation";
import {
  DEFAULT_VEHICLE_POOLS,
  generateRandomRpVehicles,
  inferStartkapitalCategory,
  normalizeCategory,
} from "@/lib/startkapital";
import {
  ensureStartkapitalConfig,
  serializeStartkapitalEntry,
  STARTKAPITAL_FACTION_REF_SELECT,
  STARTKAPITAL_USER_REF_SELECT,
} from "@/lib/startkapital-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ factionId: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { factionId } = await context.params;
    const validFactionId = uuidSchema.parse(factionId);

    const body = await req.json();
    const data = updateFactionStartkapitalSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id: validFactionId },
      select: STARTKAPITAL_FACTION_REF_SELECT,
    });

    if (!faction || faction.faction_type !== "BAD") {
      return NextResponse.json(
        { error: "Nur aktive Bad-Fraktionen werden im Startkapital geführt." },
        { status: 404 }
      );
    }

    if (data.assigned_to_id) {
      const assignee = await prisma.user.findUnique({
        where: { id: data.assigned_to_id },
        select: { id: true, is_active: true },
      });
      if (!assignee || !assignee.is_active) {
        return NextResponse.json(
          { error: "Ausgewähltes Teammitglied wurde nicht gefunden." },
          { status: 400 }
        );
      }
    }

    const config = await ensureStartkapitalConfig();

    let existing = await prisma.factionStartkapital.findUnique({
      where: { faction_id: validFactionId },
    });

    if (!existing) {
      const initialCat =
        data.category ??
        inferStartkapitalCategory(faction.name, faction.short_code);
      const initialPool =
        config.vehicle_pools[initialCat] ?? DEFAULT_VEHICLE_POOLS.GANG;
      const initialRp = generateRandomRpVehicles(
        initialPool,
        config.rp_vehicle_count
      );
      existing = await prisma.factionStartkapital.create({
        data: {
          faction_id: validFactionId,
          category: initialCat,
          rp_vehicles: initialRp as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const currentCat = normalizeCategory(existing.category);
    const nextCategory = data.category ?? currentCat;
    const categoryChanged =
      data.category !== undefined && data.category !== currentCat;

    let nextRpVehiclesJson: Prisma.InputJsonValue | undefined;
    if (data.rp_vehicles !== undefined) {
      nextRpVehiclesJson = data.rp_vehicles as unknown as Prisma.InputJsonValue;
    } else if (data.reshuffle || categoryChanged) {
      const pool =
        config.vehicle_pools[nextCategory] ?? DEFAULT_VEHICLE_POOLS.GANG;
      const generated = generateRandomRpVehicles(
        pool,
        config.rp_vehicle_count
      );
      nextRpVehiclesJson = generated as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.factionStartkapital.update({
      where: { faction_id: validFactionId },
      data: {
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(nextRpVehiclesJson !== undefined
          ? { rp_vehicles: nextRpVehiclesJson }
          : {}),
        ...(data.command_code !== undefined
          ? { command_code: data.command_code }
          : {}),
        ...(data.assigned_to_id !== undefined
          ? { assigned_to_id: data.assigned_to_id }
          : {}),
        ...(data.is_completed !== undefined
          ? {
              is_completed: data.is_completed,
              completed_at: data.is_completed ? new Date() : null,
              completed_by_id: data.is_completed ? user.id : null,
            }
          : {}),
      },
      include: {
        faction: { select: STARTKAPITAL_FACTION_REF_SELECT },
        assigned_to: { select: STARTKAPITAL_USER_REF_SELECT },
        completed_by: { select: STARTKAPITAL_USER_REF_SELECT },
      },
    });

    const entry = serializeStartkapitalEntry(updated);

    await createAuditLog({
      actorId: user.id,
      action: "STARTKAPITAL_UPDATED",
      details: {
        faction_id: faction.id,
        faction_name: faction.name,
        category: entry.category,
        reshuffled: Boolean(data.reshuffle || categoryChanged),
        assigned_to_id: entry.assigned_to_id,
        is_completed: entry.is_completed,
      },
    });

    emitSocketEvent("startkapital:entry-updated", entry);

    return NextResponse.json({ entry });
  } catch (err) {
    return handleApiError(err);
  }
}
