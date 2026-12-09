import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createCreditSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { emitSocketEvent } from "@/lib/socket-server";

const DEFAULT_PRESETS = [
  { amount: 5000000, interestRate: 40 },
  { amount: 3000000, interestRate: 33.33 },
  { amount: 1000000, interestRate: 25 },
];

const FACTION_REF_SELECT = {
  id: true,
  name: true,
  short_code: true,
  color_hex: true,
  faction_type: true,
  is_active: true,
} as const;

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function ensureCreditSettings() {
  let settings = await prisma.creditSettings.findUnique({
    where: { id: "default" },
  });
  if (!settings) {
    settings = await prisma.creditSettings.create({
      data: {
        id: "default",
        first_payment_weeks: 4,
        recurring_payment_weeks: 2,
        min_rate_percent: 25,
        extra_credit_interest_step: 5,
        presets: DEFAULT_PRESETS as Prisma.InputJsonValue,
      },
    });
  }
  return settings;
}

export async function GET() {
  try {
    await requireRole(1);

    const [credits, badFactions, settings] = await Promise.all([
      prisma.credit.findMany({
        where: {
          faction: {
            faction_type: "BAD",
          },
        },
        orderBy: [{ status: "asc" }, { created_at: "desc" }],
        include: {
          faction: { select: FACTION_REF_SELECT },
          created_by: { select: USER_REF_SELECT },
        },
      }),
      prisma.faction.findMany({
        where: {
          faction_type: "BAD",
          is_active: true,
        },
        select: FACTION_REF_SELECT,
        orderBy: { name: "asc" },
      }),
      ensureCreditSettings(),
    ]);

    return NextResponse.json({ credits, badFactions, settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createCreditSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id: data.faction_id },
      select: FACTION_REF_SELECT,
    });

    if (!faction) {
      return NextResponse.json(
        { error: "Fraktion nicht gefunden." },
        { status: 404 }
      );
    }

    if (faction.faction_type !== "BAD") {
      return NextResponse.json(
        {
          error:
            "Kredite können ausschließlich von Bad-Fraktionen aufgenommen werden.",
        },
        { status: 400 }
      );
    }

    const settings = await ensureCreditSettings();
    const firstWeeks =
      data.first_payment_weeks ?? settings.first_payment_weeks;
    const recurringWeeks =
      data.recurring_payment_weeks ?? settings.recurring_payment_weeks;

    const interestAmount = Math.round(
      (data.principal * data.interest_rate) / 100
    );
    const totalDebt = data.principal + interestAmount;
    const nextDueAt = new Date(
      Date.now() + firstWeeks * 7 * 24 * 60 * 60 * 1000
    );

    const credit = await prisma.credit.create({
      data: {
        faction_id: faction.id,
        principal: data.principal,
        interest_rate: data.interest_rate,
        interest_amount: interestAmount,
        total_debt: totalDebt,
        paid_amount: 0,
        first_payment_weeks: firstWeeks,
        recurring_payment_weeks: recurringWeeks,
        next_due_at: nextDueAt,
        payments_count: 0,
        status: "OPEN",
        created_by_id: user.id,
      },
      include: {
        faction: { select: FACTION_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CREDIT_CREATED",
      details: {
        credit_id: credit.id,
        faction_name: faction.name,
        principal: data.principal,
        interest_rate: data.interest_rate,
        total_debt: totalDebt,
      },
    });

    await createGlobalCalendarAppointment({
      title: `1. Kredit-Rate: ${faction.name}`,
      description: `Gesamtschuld: $${totalDebt.toLocaleString("de-DE")} · Mindest-Rate (${settings.min_rate_percent}%): $${Math.round(
        (totalDebt * settings.min_rate_percent) / 100
      ).toLocaleString("de-DE")}`,
      startsAt: nextDueAt,
      createdById: user.id,
      source: "credits",
      linkUrl: "/dashboard/credits",
    });

    emitSocketEvent("credit:created", credit);

    return NextResponse.json({ credit }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
