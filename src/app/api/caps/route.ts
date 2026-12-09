import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { upsertFactionCapSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const DEFAULT_CATEGORIES = [
  {
    key: "HEIST",
    tab_label: "Juwelier / Staatsbank / Camper / HL",
    title: "Juwelier, Staatsbank, Camper, Human Labs",
    description: "Faktor-Berechnung für Überfälle & Heists",
    state_label: "LSPD/FIB",
  },
  {
    key: "CONVOY",
    tab_label: "Mini Waffenkonvoi",
    title: "Mini Waffenkonvoi",
    description: "Faktor-Berechnung für Mini Waffenkonvois",
    state_label: "LSPD/FIB",
  },
  {
    key: "FIB",
    tab_label: "Camper, Human Labs (FIB)",
    title: "Camper, Human Labs (FIB)",
    description: "Faktor-Berechnung speziell für FIB-Einsätze",
    state_label: "FIB",
  },
  {
    key: "MATRIX",
    tab_label: "Badfraktion vs Badfraktion Camper",
    title: "Badfraktion vs Badfraktion Camper — Fraktions Caps",
    description: "Jedes Cap wird ohne Frau berechnet",
    state_label: "Cap",
  },
];

export async function GET() {
  try {
    await requireRole(1);

    const [badFactions, caps, matrixCaps, existingConfigs] = await Promise.all([
      prisma.faction.findMany({
        where: {
          faction_type: "BAD",
          is_active: true,
        },
        select: {
          id: true,
          name: true,
          short_code: true,
          color_hex: true,
          faction_type: true,
          is_active: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.factionCap.findMany(),
      prisma.factionMatrixCap.findMany(),
      prisma.capCategoryConfig.findMany(),
    ]);

    const configMap = new Map(existingConfigs.map((c) => [c.key, c]));
    for (const def of DEFAULT_CATEGORIES) {
      if (!configMap.has(def.key)) {
        const created = await prisma.capCategoryConfig.create({ data: def });
        configMap.set(def.key, created);
      }
    }

    return NextResponse.json({
      badFactions,
      caps,
      matrixCaps,
      categoryConfigs: Array.from(configMap.values()),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = upsertFactionCapSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id: data.faction_id },
      select: { id: true, name: true, faction_type: true },
    });

    if (!faction || faction.faction_type !== "BAD") {
      return NextResponse.json(
        { error: "Nur aktive Bad-Fraktionen können Caps erhalten." },
        { status: 400 }
      );
    }

    const cap = await prisma.factionCap.upsert({
      where: {
        category_faction_id: {
          category: data.category,
          faction_id: data.faction_id,
        },
      },
      update: {
        factor: data.factor,
        bad_cap: data.bad_cap,
      },
      create: {
        category: data.category,
        faction_id: data.faction_id,
        factor: data.factor,
        bad_cap: data.bad_cap,
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CAP_UPDATED",
      details: {
        category: data.category,
        faction_name: faction.name,
        factor: data.factor,
        bad_cap: data.bad_cap,
        state_cap: Math.round(data.bad_cap * data.factor),
      },
    });

    emitSocketEvent("cap:updated", cap);

    return NextResponse.json({ cap });
  } catch (err) {
    return handleApiError(err);
  }
}
