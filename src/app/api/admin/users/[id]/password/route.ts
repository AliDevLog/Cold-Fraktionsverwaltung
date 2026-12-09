import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPassword, requireRole } from "@/lib/auth";
import { resetPasswordSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { kickUserSockets } from "@/lib/socket-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireRole(3);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { new_password } = resetPasswordSchema.parse(body);

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true },
    });

    if (!target) {
      return NextResponse.json(
        { error: "Benutzer nicht gefunden." },
        { status: 404 }
      );
    }

    const passwordHash = await hashPassword(new_password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { password_hash: passwordHash },
      }),
      prisma.session.deleteMany({
        where: { user_id: id },
      }),
    ]);

    if (id !== actor.id) {
      await kickUserSockets(
        id,
        "Dein Passwort wurde von der Leitung zurückgesetzt. Bitte melde dich erneut an."
      );
    }

    await createAuditLog({
      actorId: actor.id,
      action: "PASSWORD_RESET",
      targetUserId: id,
      details: {
        username: target.username,
        sessions_cleared: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Passwort zurückgesetzt und alle aktiven Sitzungen beendet.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
