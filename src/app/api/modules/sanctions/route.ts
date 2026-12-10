import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createFactionStrikeSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { sendFactionStrikeWebhookNotification } from "@/lib/discord-notify";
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

/**
 * Addiert genau 2 Kalendermonate auf ein Datum (mit Monatsende-Clamping,
 * z. B. 31.12. -> 28./29.02. statt Überlauf in den März).
 */
function addTwoMonths(date: Date): Date {
  const result = new Date(date.getTime());
  const targetMonth = result.getMonth() + 2;
  const targetYear = result.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const maxDayInTargetMonth = new Date(
    targetYear,
    normalizedMonth + 1,
    0
  ).getDate();
  const clampedDay = Math.min(result.getDate(), maxDayInTargetMonth);
  result.setFullYear(targetYear, normalizedMonth, clampedDay);
  return result;
}

export async function GET() {
  try {
    await requireRole(1);

    const [strikes, factions] = await Promise.all([
      prisma.factionStrike.findMany({
        orderBy: { issued_at: "desc" },
        include: {
          faction: { select: FACTION_REF_SELECT },
          created_by: { select: USER_REF_SELECT },
          revoked_by: { select: USER_REF_SELECT },
        },
      }),
      prisma.faction.findMany({
        orderBy: { name: "asc" },
        select: FACTION_REF_SELECT,
      }),
    ]);

    return NextResponse.json({
      strikes,
      factions,
      maxStrikes: MAX_ACTIVE_STRIKES,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createFactionStrikeSchema.parse(body);

    const faction = await prisma.faction.findUnique({
      where: { id: data.faction_id },
      select: FACTION_REF_SELECT,
    });

    if (!faction) {
      return NextResponse.json(
        { error: "Fraktion wurde nicht gefunden." },
        { status: 404 }
      );
    }

    const now = new Date();
    const issuedAt = data.issued_at ? new Date(data.issued_at) : now;
    const expiresAt = addTwoMonths(issuedAt);
    const isNewStrikeActive = expiresAt.getTime() > now.getTime();

    const activeCount = await prisma.factionStrike.count({
      where: {
        faction_id: faction.id,
        revoked_at: null,
        expires_at: { gt: now },
      },
    });

    if (isNewStrikeActive && activeCount >= MAX_ACTIVE_STRIKES) {
      return NextResponse.json(
        {
          error: `Maximale Strike-Anzahl erreicht: ${faction.name} hat bereits ${MAX_ACTIVE_STRIKES}/${MAX_ACTIVE_STRIKES} aktive Strikes.`,
        },
        { status: 400 }
      );
    }

    const strike = await prisma.factionStrike.create({
      data: {
        faction_id: faction.id,
        reason: data.reason,
        penalty_text: data.penalty_text ?? null,
        evidence_url: data.evidence_url ?? null,
        issued_at: issuedAt,
        expires_at: expiresAt,
        created_by_id: user.id,
      },
      include: {
        faction: { select: FACTION_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
        revoked_by: { select: USER_REF_SELECT },
      },
    });

    const newActiveCount = isNewStrikeActive ? activeCount + 1 : activeCount;

    if (data.create_appointment && data.appointment_at) {
      await createGlobalCalendarAppointment({
        title: `Sanktionsgespräch: ${faction.name} (${newActiveCount}/${MAX_ACTIVE_STRIKES} Strikes)`,
        description: `Grund: ${data.reason}${data.penalty_text ? `\nZusatzsanktion: ${data.penalty_text}` : ""}`,
        startsAt: new Date(data.appointment_at),
        createdById: user.id,
        source: "sanctions",
        linkUrl: "/dashboard/modules/sanctions",
      });
    }

    await createAuditLog({
      actorId: user.id,
      action: "FACTION_STRIKE_CREATED",
      details: {
        strike_id: strike.id,
        faction_id: faction.id,
        faction_name: faction.name,
        active_strikes: newActiveCount,
        max_strikes: MAX_ACTIVE_STRIKES,
        expires_at: strike.expires_at.toISOString(),
      },
    });

    emitSocketEvent("sanctions:strike:created", strike);

    void sendFactionStrikeWebhookNotification({
      factionName: faction.name,
      shortCode: faction.short_code,
      activeStrikes: newActiveCount,
      maxStrikes: MAX_ACTIVE_STRIKES,
      reason: strike.reason,
      penaltyText: strike.penalty_text,
      expiresAt: strike.expires_at,
      issuedBy: user.display_name,
    });

    return NextResponse.json({ strike }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
