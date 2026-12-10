import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  requireAuth,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { updateThemeConfigSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    const body = await req.json();
    const parsed = updateThemeConfigSchema.parse(body);

    const nextTheme =
      parsed.reset || !parsed.theme_config
        ? Prisma.JsonNull
        : (parsed.theme_config as unknown as Prisma.InputJsonValue);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { theme_config: nextTheme },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: user.id,
      action: "THEME_UPDATED",
      targetUserId: user.id,
      details: {
        reset: Boolean(parsed.reset),
      },
    });

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
