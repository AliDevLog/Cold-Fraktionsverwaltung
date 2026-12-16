import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_EXTRA_VEHICLES,
  DEFAULT_RP_VEHICLE_COUNT,
  DEFAULT_VEHICLE_POOLS,
  generateRandomRpVehicles,
  inferStartkapitalCategory,
  normalizeCategory,
  normalizeExtraVehicles,
  normalizeRpVehicles,
  normalizeVehiclePools,
} from "@/lib/startkapital";
import type {
  FactionStartkapitalEntry,
  StartkapitalConfigData,
} from "@/types/app";

export const STARTKAPITAL_USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export const STARTKAPITAL_FACTION_REF_SELECT = {
  id: true,
  name: true,
  short_code: true,
  color_hex: true,
  logo_url: true,
  faction_type: true,
  is_active: true,
} as const;

export async function ensureStartkapitalConfig(): Promise<StartkapitalConfigData> {
  const existing = await prisma.startkapitalConfig.findUnique({
    where: { id: "default" },
  });

  if (existing) {
    return {
      id: existing.id,
      rp_vehicle_count: existing.rp_vehicle_count,
      extra_vehicles: normalizeExtraVehicles(existing.extra_vehicles),
      vehicle_pools: normalizeVehiclePools(existing.vehicle_pools),
      include_slash: existing.include_slash,
      updated_at: existing.updated_at.toISOString(),
    };
  }

  const created = await prisma.startkapitalConfig.create({
    data: {
      id: "default",
      rp_vehicle_count: DEFAULT_RP_VEHICLE_COUNT,
      extra_vehicles: DEFAULT_EXTRA_VEHICLES as unknown as Prisma.InputJsonValue,
      vehicle_pools: DEFAULT_VEHICLE_POOLS as unknown as Prisma.InputJsonValue,
      include_slash: true,
    },
  });

  return {
    id: created.id,
    rp_vehicle_count: created.rp_vehicle_count,
    extra_vehicles: normalizeExtraVehicles(created.extra_vehicles),
    vehicle_pools: normalizeVehiclePools(created.vehicle_pools),
    include_slash: created.include_slash,
    updated_at: created.updated_at.toISOString(),
  };
}

export function serializeStartkapitalEntry(row: {
  id: string;
  faction_id: string;
  category: string;
  rp_vehicles: Prisma.JsonValue;
  command_code: string | null;
  assigned_to_id: string | null;
  is_completed: boolean;
  completed_at: Date | null;
  completed_by_id: string | null;
  updated_at: Date;
  faction: {
    id: string;
    name: string;
    short_code: string;
    color_hex: string;
    logo_url: string | null;
    faction_type: string;
    is_active: boolean;
  };
  assigned_to: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
  completed_by: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
}): FactionStartkapitalEntry {
  return {
    id: row.id,
    faction_id: row.faction_id,
    category: normalizeCategory(row.category),
    rp_vehicles: normalizeRpVehicles(row.rp_vehicles),
    command_code: row.command_code,
    assigned_to_id: row.assigned_to_id,
    is_completed: row.is_completed,
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    completed_by_id: row.completed_by_id,
    updated_at: row.updated_at.toISOString(),
    faction: {
      id: row.faction.id,
      name: row.faction.name,
      short_code: row.faction.short_code,
      color_hex: row.faction.color_hex,
      logo_url: row.faction.logo_url,
      faction_type: row.faction.faction_type as "BAD" | "NEUTRAL" | "STATE",
      is_active: row.faction.is_active,
    },
    assigned_to: row.assigned_to,
    completed_by: row.completed_by,
  };
}

export async function loadAllBadFactionEntries(
  config: StartkapitalConfigData
): Promise<FactionStartkapitalEntry[]> {
  const badFactions = await prisma.faction.findMany({
    where: {
      faction_type: "BAD",
      is_active: true,
    },
    select: STARTKAPITAL_FACTION_REF_SELECT,
    orderBy: { name: "asc" },
  });

  if (badFactions.length === 0) {
    return [];
  }

  const existingRows = await prisma.factionStartkapital.findMany({
    where: {
      faction_id: { in: badFactions.map((f) => f.id) },
    },
    include: {
      faction: { select: STARTKAPITAL_FACTION_REF_SELECT },
      assigned_to: { select: STARTKAPITAL_USER_REF_SELECT },
      completed_by: { select: STARTKAPITAL_USER_REF_SELECT },
    },
  });

  const byFactionId = new Map(existingRows.map((r) => [r.faction_id, r]));
  const missingFactions = badFactions.filter((f) => !byFactionId.has(f.id));

  for (const faction of missingFactions) {
    const category = inferStartkapitalCategory(
      faction.name,
      faction.short_code
    );
    const pool = config.vehicle_pools[category] ?? DEFAULT_VEHICLE_POOLS.GANG;
    const rpVehicles = generateRandomRpVehicles(pool, config.rp_vehicle_count);

    const created = await prisma.factionStartkapital.create({
      data: {
        faction_id: faction.id,
        category,
        rp_vehicles: rpVehicles as unknown as Prisma.InputJsonValue,
      },
      include: {
        faction: { select: STARTKAPITAL_FACTION_REF_SELECT },
        assigned_to: { select: STARTKAPITAL_USER_REF_SELECT },
        completed_by: { select: STARTKAPITAL_USER_REF_SELECT },
      },
    });
    byFactionId.set(faction.id, created);
  }

  return badFactions
    .map((f) => byFactionId.get(f.id))
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .map(serializeStartkapitalEntry);
}
