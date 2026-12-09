import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateCreditSettingsSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";
import { ensureCreditSettings } from "@/app/api/credits/route";

export async function GET() {
  try {
    await requireRole(1);
    const settings = await ensureCreditSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = updateCreditSettingsSchema.parse(body);

    const settings = await prisma.creditSettings.upsert({
      where: { id: "default" },
      update: {
        first_payment_weeks: data.first_payment_weeks,
        recurring_payment_weeks: data.recurring_payment_weeks,
        min_rate_percent: data.min_rate_percent,
        extra_credit_interest_step: data.extra_credit_interest_step,
        presets: data.presets as Prisma.InputJsonValue,
      },
      create: {
        id: "default",
        first_payment_weeks: data.first_payment_weeks,
        recurring_payment_weeks: data.recurring_payment_weeks,
        min_rate_percent: data.min_rate_percent,
        extra_credit_interest_step: data.extra_credit_interest_step,
        presets: data.presets as Prisma.InputJsonValue,
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "CREDIT_SETTINGS_UPDATED",
      details: {
        first_payment_weeks: settings.first_payment_weeks,
        recurring_payment_weeks: settings.recurring_payment_weeks,
        min_rate_percent: settings.min_rate_percent,
      },
    });

    emitSocketEvent("credit:settings_updated", settings);

    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
