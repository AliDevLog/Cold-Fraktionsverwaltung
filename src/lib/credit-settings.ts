import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DEFAULT_PRESETS = [
  { amount: 5000000, interestRate: 40 },
  { amount: 3000000, interestRate: 33.33 },
  { amount: 1000000, interestRate: 25 },
];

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
