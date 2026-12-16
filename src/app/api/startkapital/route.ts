import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import {
  reshuffleAllStartkapitalSchema,
  updateStartkapitalConfigSchema,
} from "@/lib/validation";
import {
  DEFAULT_VEHICLE_POOLS,
  generateRandomRpVehicles,
  normalizeCategory,
  normalizeExtraVehicles,
  normalizeVehiclePools,
} from "@/lib/startkapital";
import {
  ensureStartkapitalConfig,
  loadAllBadFactionEntries,
  STARTKAPITAL_USER_REF_SELECT,
} from "@/lib/startkapital-server";
import type {
  FactionStartkapitalEntry,
  StartkapitalConfigData,
} from "@/types/app";

export async function GET() {
  try {
    await requireRole(1);

    const config = await ensureStartkapitalConfig();
    const [entries, members] = await Promise.all([
      loadAllBadFactionEntries(config),
      prisma.user.findMany({
        where: { is_active: true },
        select: STARTKAPITAL_USER_REF_SELECT,
        orderBy: { display_name: "asc" },
      }),
    ]);

    return NextResponse.json({
      config,
      entries,
      members,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = updateStartkapitalConfigSchema.parse(body);

    const currentConfig = await ensureStartkapitalConfig();
    const nextPools = data.vehicle_pools
      ? normalizeVehiclePools(data.vehicle_pools)
      : currentConfig.vehicle_pools;

    const updated = await prisma.startkapitalConfig.upsert({
      where: { id: "default" },
      update: {
        rp_vehicle_count: data.rp_vehicle_count,
        extra_vehicles:
          data.extra_vehicles as unknown as Prisma.InputJsonValue,
        vehicle_pools: nextPools as unknown as Prisma.InputJsonValue,
        ...(data.include_slash !== undefined
          ? { include_slash: data.include_slash }
          : {}),
      },
      create: {
        id: "default",
        rp_vehicle_count: data.rp_vehicle_count,
        extra_vehicles:
          data.extra_vehicles as unknown as Prisma.InputJsonValue,
        vehicle_pools: nextPools as unknown as Prisma.InputJsonValue,
        include_slash: data.include_slash ?? true,
      },
    });

    const config: StartkapitalConfigData = {
      id: updated.id,
      rp_vehicle_count: updated.rp_vehicle_count,
      extra_vehicles: normalizeExtraVehicles(updated.extra_vehicles),
      vehicle_pools: normalizeVehiclePools(updated.vehicle_pools),
      include_slash: updated.include_slash,
      updated_at: updated.updated_at.toISOString(),
    };

    const countChanged =
      currentConfig.rp_vehicle_count !== config.rp_vehicle_count;
    let bulkEntries: FactionStartkapitalEntry[] | null = null;

    if (data.reshuffle_open || countChanged) {
      const openRows = await prisma.factionStartkapital.findMany({
        where: {
          is_completed: false,
          faction: { faction_type: "BAD", is_active: true },
        },
        select: { id: true, category: true },
      });

      for (const row of openRows) {
        const category = normalizeCategory(row.category);
        const pool =
          config.vehicle_pools[category] ?? DEFAULT_VEHICLE_POOLS.GANG;
        const rpVehicles = generateRandomRpVehicles(
          pool,
          config.rp_vehicle_count
        );
        await prisma.factionStartkapital.update({
          where: { id: row.id },
          data: {
            rp_vehicles: rpVehicles as unknown as Prisma.InputJsonValue,
          },
        });
      }

      bulkEntries = await loadAllBadFactionEntries(config);
    }

    await createAuditLog({
      actorId: user.id,
      action: "STARTKAPITAL_CONFIG_UPDATED",
      details: {
        rp_vehicle_count: config.rp_vehicle_count,
        extra_count: config.extra_vehicles.length,
        reshuffled_open: Boolean(data.reshuffle_open || countChanged),
      },
    });

    emitSocketEvent("startkapital:config-updated", config);
    if (bulkEntries) {
      emitSocketEvent("startkapital:bulk-updated", bulkEntries);
    }

    return NextResponse.json({
      config,
      entries: bulkEntries,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json().catch(() => ({}));
    const data = reshuffleAllStartkapitalSchema.parse(body);

    const config = await ensureStartkapitalConfig();
    await loadAllBadFactionEntries(config);

    const rowsToShuffle = await prisma.factionStartkapital.findMany({
      where: {
        ...(data.only_open ? { is_completed: false } : {}),
        faction: { faction_type: "BAD", is_active: true },
      },
      select: { id: true, category: true },
    });

    for (const row of rowsToShuffle) {
      const category = normalizeCategory(row.category);
      const pool = config.vehicle_pools[category] ?? DEFAULT_VEHICLE_POOLS.GANG;
      const rpVehicles = generateRandomRpVehicles(pool, config.rp_vehicle_count);

      await prisma.factionStartkapital.update({
        where: { id: row.id },
        data: {
          rp_vehicles: rpVehicles as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const entries = await loadAllBadFactionEntries(config);

    await createAuditLog({
      actorId: user.id,
      action: "STARTKAPITAL_RESHUFFLED_ALL",
      details: {
        only_open: data.only_open,
        count: rowsToShuffle.length,
      },
    });

    emitSocketEvent("startkapital:bulk-updated", entries);

    return NextResponse.json({ entries });
  } catch (err) {
    return handleApiError(err);
  }
}
