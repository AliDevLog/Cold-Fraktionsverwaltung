import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  isMasterDiscordId,
  requireRole,
  SAFE_USER_SELECT,
} from "@/lib/auth";
import { uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent, kickUserSockets } from "@/lib/socket-server";

const AVATAR_DIR = path.join(process.cwd(), "public", "uploads", "avatars");

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireRole(3);
    const { id } = await context.params;
    uuidSchema.parse(id);

    if (id === actor.id) {
      return NextResponse.json(
        { error: "Du kannst deinen eigenen Account nicht löschen." },
        { status: 400 }
      );
    }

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

    if (isMasterDiscordId(target.discord_id)) {
      return NextResponse.json(
        { error: "Dieser Leitungs-Account kann nicht gelöscht werden." },
        { status: 403 }
      );
    }

    // Anti-Lockout: Prevent deleting the last remaining active role_level 3 account
    if (target.role_level === 3 && target.is_active) {
      const activeAdmins = await prisma.user.count({
        where: { role_level: 3, is_active: true },
      });
      if (activeAdmins <= 1) {
        return NextResponse.json(
          {
            error:
              "Anti-Lockout-Schutz: Der letzte verbleibende aktive Leitungs-Account (Rang 3) kann nicht gelöscht werden.",
          },
          { status: 400 }
        );
      }
    }

    await kickUserSockets(id, "Dein Account wurde gelöscht");

    await prisma.user.delete({
      where: { id },
    });

    if (
      target.avatar_url &&
      target.avatar_url.startsWith("/uploads/avatars/")
    ) {
      const oldPath = path.join(AVATAR_DIR, path.basename(target.avatar_url));
      if (oldPath.startsWith(AVATAR_DIR)) {
        await fs.unlink(oldPath).catch(() => {});
      }
    }

    await createAuditLog({
      actorId: actor.id,
      action: "USER_DELETED",
      targetUserId: id,
      details: {
        deleted_username: target.username,
        deleted_display_name: target.display_name,
        deleted_role_level: target.role_level,
      },
    });

    emitSocketEvent("user:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
