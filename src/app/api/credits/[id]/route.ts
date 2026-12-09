import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { creditPaymentSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { createGlobalCalendarAppointment } from "@/lib/appointments";
import { emitSocketEvent } from "@/lib/socket-server";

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

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { payment_amount } = creditPaymentSchema.parse(body);

    const existing = await prisma.credit.findUnique({
      where: { id },
      include: { faction: { select: FACTION_REF_SELECT } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Kredit nicht gefunden." },
        { status: 404 }
      );
    }

    const nextPaid = Math.min(
      existing.total_debt,
      existing.paid_amount + payment_amount
    );
    const isPaidOff = nextPaid >= existing.total_debt;
    const nextPaymentsCount = existing.payments_count + 1;

    const nextDueAt = isPaidOff
      ? existing.next_due_at
      : new Date(
          Date.now() +
            existing.recurring_payment_weeks * 7 * 24 * 60 * 60 * 1000
        );

    const updated = await prisma.credit.update({
      where: { id },
      data: {
        paid_amount: nextPaid,
        payments_count: nextPaymentsCount,
        next_due_at: nextDueAt,
        status: isPaidOff ? "PAID" : "OPEN",
      },
      include: {
        faction: { select: FACTION_REF_SELECT },
        created_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CREDIT_PAYMENT",
      details: {
        credit_id: id,
        faction_name: existing.faction.name,
        payment_amount,
        paid_amount: nextPaid,
        remaining: Math.max(0, existing.total_debt - nextPaid),
        status: updated.status,
      },
    });

    if (!isPaidOff) {
      await createGlobalCalendarAppointment({
        title: `${nextPaymentsCount + 1}. Kredit-Rate: ${existing.faction.name}`,
        description: `Restschuld: $${Math.max(
          0,
          existing.total_debt - nextPaid
        ).toLocaleString("de-DE")}`,
        startsAt: nextDueAt,
        createdById: user.id,
        source: "credits",
        linkUrl: "/dashboard/credits",
      });
    }

    emitSocketEvent("credit:updated", updated);

    return NextResponse.json({ credit: updated });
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

    const existing = await prisma.credit.findUnique({
      where: { id },
      include: { faction: { select: { name: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Kredit nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.credit.delete({ where: { id } });

    await createAuditLog({
      actorId: user.id,
      action: "CREDIT_DELETED",
      details: {
        credit_id: id,
        faction_name: existing.faction.name,
      },
    });

    emitSocketEvent("credit:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
