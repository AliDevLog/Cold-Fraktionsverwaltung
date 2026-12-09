import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  requireAuth,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export async function PATCH(req: NextRequest) {
  try {
    const { user } = await requireAuth();
    const body = await req.json();
    const { display_name } = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { display_name },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: user.id,
      action: "PROFILE_UPDATED",
      targetUserId: user.id,
      details: {
        previous_display_name: user.display_name,
        new_display_name: display_name,
      },
    });

    emitSocketEvent("user:updated", safeUser);

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
