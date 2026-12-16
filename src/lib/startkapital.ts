import type {
  StartkapitalCategory,
  StartkapitalExtraVehicle,
  StartkapitalVehicleEntry,
  StartkapitalVehiclePools,
} from "@/types/app";

export const STARTKAPITAL_CATEGORIES: StartkapitalCategory[] = [
  "GANG",
  "MAFIA",
  "MC",
  "REDNECK",
  "TUNER",
];

export const STARTKAPITAL_CATEGORY_META: Record<
  StartkapitalCategory,
  { label: string; description: string; badgeClass: string }
> = {
  GANG: {
    label: "Gang",
    description: "Straßengangs (wie MG13, Grove, Ballas, Vagos, Aztecas)",
    badgeClass: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  },
  MAFIA: {
    label: "Mafia",
    description: "Mafien, Kartelle & Syndikate (wie LCN, Triaden, Yuki, Madrazo)",
    badgeClass: "border-purple-500/35 bg-purple-500/15 text-purple-300",
  },
  MC: {
    label: "MC / Biker",
    description: "Motorradclubs (wie Lost MC, Hounds of Hell, Bandoleros MC)",
    badgeClass: "border-orange-500/35 bg-orange-500/15 text-orange-300",
  },
  REDNECK: {
    label: "Redneck",
    description: "Country / Redneck Fraktionen",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  },
  TUNER: {
    label: "Tuner / Club",
    description: "Street-Racer / Club-Fraktionen (wie Midnight Club)",
    badgeClass: "border-cyan-500/35 bg-cyan-500/15 text-cyan-300",
  },
};

export const DEFAULT_RP_VEHICLE_COUNT = 14;

export const DEFAULT_EXTRA_VEHICLES: StartkapitalExtraVehicle[] = [
  {
    id: "schafter6",
    model: "schafter6",
    label: "Schafter6",
    count: 1,
    enabled: true,
  },
  {
    id: "burrito",
    model: "burrito",
    label: "Burritos",
    count: 3,
    enabled: true,
  },
  {
    id: "journey2",
    model: "journey2",
    label: "Journey2",
    count: 1,
    enabled: true,
  },
  {
    id: "rallytruck",
    model: "rallytruck",
    label: "Rallytruck",
    count: 1,
    enabled: true,
  },
  {
    id: "jugular",
    model: "jugular",
    label: "Jugular",
    count: 1,
    enabled: true,
  },
  {
    id: "sentinel5",
    model: "sentinel5",
    label: "Sentinel5",
    count: 3,
    enabled: true,
  },
  {
    id: "komoda",
    model: "komoda",
    label: "Komoda",
    count: 1,
    enabled: true,
  },
];

export const DEFAULT_VEHICLE_POOLS: StartkapitalVehiclePools = {
  GANG: [
    "oracle2",
    "granger",
    "bmx",
    "faction3",
    "vamos",
    "minivan2",
    "chino2",
    "bucaneer2",
  ],
  MAFIA: [
    "oracle2",
    "granger",
    "feltzer3",
    "windsor2",
    "btype",
    "btype2",
    "coquette3",
    "stafford",
  ],
  MC: [
    "oracle2",
    "granger",
    "nightblade",
    "zombieb",
    "dloader",
    "bfinjection",
    "voodoo2",
  ],
  REDNECK: [
    "oracle2",
    "granger",
    "tornado6",
    "ratloader",
    "utilitruck3",
    "tractor",
    "tractor2",
    "bison3",
  ],
  TUNER: [
    "oracle2",
    "granger",
    "hakuchou",
    "blazer4",
    "comet2",
    "sentinel4",
    "futo2",
  ],
};

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeCategory(val: unknown): StartkapitalCategory {
  if (
    typeof val === "string" &&
    (STARTKAPITAL_CATEGORIES as string[]).includes(val)
  ) {
    return val as StartkapitalCategory;
  }
  return "GANG";
}

export function inferStartkapitalCategory(
  name: string,
  shortCode: string
): StartkapitalCategory {
  const text = `${name} ${shortCode}`.toLowerCase();

  if (
    /\b(mc|lost|hounds|bandoleros|biker|angels|reapers|sons|hoh|bmc)\b/.test(
      text
    )
  ) {
    return "MC";
  }

  if (/\b(redneck|rednecks|hillbilly|grr)\b/.test(text)) {
    return "REDNECK";
  }

  if (/\b(midnight|tuner|drift|racer|mnc)\b/.test(text)) {
    return "TUNER";
  }

  if (
    /\b(lcn|cosa|nostra|mafia|kartell|cartel|madrazo|triaden|triad|organizazija|orga|yuki|waisen|bratva|yakuza|camorra|syndikat|000|t4i|mzc)\b/.test(
      text
    )
  ) {
    return "MAFIA";
  }

  return "GANG";
}

export function normalizeExtraVehicles(
  raw: unknown
): StartkapitalExtraVehicle[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_EXTRA_VEHICLES;
  }
  const normalized: StartkapitalExtraVehicle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const model =
      typeof obj.model === "string" ? obj.model.trim().toLowerCase() : "";
    const count = Number(obj.count);
    if (!model || !Number.isFinite(count) || count < 1) continue;
    normalized.push({
      id:
        typeof obj.id === "string" && obj.id.trim().length > 0
          ? obj.id.trim()
          : `${model}-${normalized.length}`,
      model,
      label:
        typeof obj.label === "string" && obj.label.trim().length > 0
          ? obj.label.trim()
          : model,
      count: Math.min(50, Math.floor(count)),
      enabled: obj.enabled !== false,
    });
  }
  return normalized;
}

export function normalizeVehiclePools(raw: unknown): StartkapitalVehiclePools {
  const result: StartkapitalVehiclePools = {
    GANG: [...DEFAULT_VEHICLE_POOLS.GANG],
    MAFIA: [...DEFAULT_VEHICLE_POOLS.MAFIA],
    MC: [...DEFAULT_VEHICLE_POOLS.MC],
    REDNECK: [...DEFAULT_VEHICLE_POOLS.REDNECK],
    TUNER: [...DEFAULT_VEHICLE_POOLS.TUNER],
  };

  if (!raw || typeof raw !== "object") {
    return result;
  }

  const obj = raw as Record<string, unknown>;
  for (const cat of STARTKAPITAL_CATEGORIES) {
    const arr = obj[cat];
    if (Array.isArray(arr)) {
      const cleaned = Array.from(
        new Set(
          arr
            .filter((v): v is string => typeof v === "string")
            .map((v) => v.trim().toLowerCase())
            .filter((v) => v.length > 0)
        )
      );
      if (cleaned.length > 0) {
        result[cat] = cleaned;
      }
    }
  }

  return result;
}

export function normalizeRpVehicles(raw: unknown): StartkapitalVehicleEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: StartkapitalVehicleEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const model =
      typeof obj.model === "string" ? obj.model.trim().toLowerCase() : "";
    const count = Number(obj.count);
    if (!model || !Number.isFinite(count) || count < 1) continue;
    out.push({ model, count: Math.min(50, Math.floor(count)) });
  }
  return out;
}

/**
 * Mischt zufällig `targetCount` RP-Fahrzeuge strikt aus dem Pool der jeweiligen Kategorie.
 */
export function generateRandomRpVehicles(
  pool: string[],
  targetCount: number
): StartkapitalVehicleEntry[] {
  const cleanPool = Array.from(
    new Set(
      pool
        .map((m) => m.trim().toLowerCase())
        .filter((m) => m.length > 0)
    )
  );

  const safeTarget = Math.max(0, Math.min(100, Math.floor(targetCount)));
  if (safeTarget === 0 || cleanPool.length === 0) {
    return [];
  }

  const shuffledPool = shuffleArray(cleanPool);
  const minModels = Math.min(shuffledPool.length, Math.min(5, safeTarget));
  const maxModels = Math.min(shuffledPool.length, safeTarget);
  const chosenCount =
    minModels === maxModels
      ? minModels
      : minModels + Math.floor(Math.random() * (maxModels - minModels + 1));

  const selected = shuffledPool.slice(0, chosenCount);
  const counts = new Map<string, number>();
  for (const model of selected) {
    counts.set(model, 1);
  }

  let remaining = safeTarget - selected.length;
  let softCap = Math.max(4, Math.ceil(safeTarget / selected.length) + 1);

  while (remaining > 0) {
    const eligible = selected.filter((m) => (counts.get(m) ?? 0) < softCap);
    if (eligible.length === 0) {
      softCap += 2;
      continue;
    }
    const pick = eligible[Math.floor(Math.random() * eligible.length)];
    counts.set(pick, (counts.get(pick) ?? 0) + 1);
    remaining -= 1;
  }

  return shuffleArray(
    selected.map((model) => ({
      model,
      count: counts.get(model) ?? 1,
    }))
  );
}
