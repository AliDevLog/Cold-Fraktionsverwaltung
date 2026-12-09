import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  isMasterDiscordId,
  requireRole,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { updateStatusSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent, kickUserSockets } from "@/lib/socket-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireRole(3);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { is_active } = updateStatusSchema.parse(body);

    const target = await prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_SELECT,
    });

    if (!target) {
      return NextResponse.json(
        { error: "Benutzer nicht gefunden." },
        { status: 404 }
      );
    }

    if (isMasterDiscordId(target.discord_id) && !is_active) {
      return NextResponse.json(
        { error: "Dieser Leitungs-Account kann nicht gesperrt werden." },
        { status: 403 }
      );
    }

    // Anti-Lockout: Prevent banning the last remaining active role_level 3 account
    if (!is_active && target.role_level === 3 && target.is_active) {
      const activeAdmins = await prisma.user.count({
        where: { role_level: 3, is_active: true },
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          {
            error:
              "Anti-Lockout-Schutz: Der letzte verbleibende aktive Leitungs-Account (Rang 3) kann nicht gesperrt werden.",
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { is_active },
      select: SAFE_USER_SELECT,
    });

    if (!is_active) {
      await prisma.session.deleteMany({
        where: { user_id: id },
      });
      await kickUserSockets(id, "Dein Account wurde deaktiviert");
    }

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: actor.id,
      action: is_active ? "USER_UNBANNED" : "USER_BANNED",
      targetUserId: id,
      details: {
        username: target.username,
        is_active,
      },
    });

    emitSocketEvent("user:status_changed", safeUser);

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
