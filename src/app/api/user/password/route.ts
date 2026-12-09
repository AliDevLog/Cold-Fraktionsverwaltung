import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  hashPassword,
  requireAuth,
  verifyPassword,
} from "@/lib/auth";
import { changePasswordSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest) {
  try {
    const { user, sessionId } = await requireAuth();
    const body = await req.json();
    const { current_password, new_password } =
      changePasswordSchema.parse(body);

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { password_hash: true },
    });

    if (!dbUser) {
      return NextResponse.json(
        { error: "Benutzer nicht gefunden" },
        { status: 404 }
      );
    }

    const isValid = await verifyPassword(dbUser.password_hash, current_password);
    if (!isValid) {
      return NextResponse.json(
        { error: "Das aktuelle Passwort ist nicht korrekt." },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(new_password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { password_hash: newHash },
      }),
      // Invalidate all OTHER active sessions of this user
      prisma.session.deleteMany({
        where: {
          user_id: user.id,
          id: { not: sessionId },
        },
      }),
    ]);

    await createAuditLog({
      actorId: user.id,
      action: "PASSWORD_CHANGED",
      targetUserId: user.id,
      details: { invalidated_other_sessions: true },
    });

    return NextResponse.json({
      success: true,
      message: "Passwort geändert und alle anderen Sitzungen abgemeldet.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
