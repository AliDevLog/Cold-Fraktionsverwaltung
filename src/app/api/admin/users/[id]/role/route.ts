import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  isMasterDiscordId,
  requireRole,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { updateRoleSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireRole(3);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const { role_level } = updateRoleSchema.parse(body);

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

    if (isMasterDiscordId(target.discord_id) && role_level < 3) {
      return NextResponse.json(
        { error: "Der Rang dieses Leitungs-Accounts kann nicht herabgestuft werden." },
        { status: 403 }
      );
    }

    // Anti-Lockout: Prevent demoting the last remaining active role_level 3 account
    if (target.role_level === 3 && target.is_active && role_level < 3) {
      const activeAdmins = await prisma.user.count({
        where: { role_level: 3, is_active: true },
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          {
            error:
              "Anti-Lockout-Schutz: Der letzte verbleibende aktive Leitungs-Account (Rang 3) kann nicht herabgestuft werden.",
          },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role_level },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: actor.id,
      action: "ROLE_UPDATED",
      targetUserId: id,
      details: {
        username: target.username,
        previous_role: target.role_level,
        new_role: role_level,
      },
    });

    emitSocketEvent("user:updated", safeUser);

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
