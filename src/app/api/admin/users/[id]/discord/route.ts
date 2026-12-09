import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  handleApiError,
  isMasterDiscordId,
  requireRole,
  SAFE_USER_SELECT,
  toSafeUser,
} from "@/lib/auth";
import { updateDiscordIdSchema, uuidSchema } from "@/lib/validation";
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
    const { discord_id } = updateDiscordIdSchema.parse(body);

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
        { error: "Die Discord-ID dieses Accounts kann nicht geändert werden." },
        { status: 403 }
      );
    }

    if (discord_id) {
      const collision = await prisma.user.findFirst({
        where: {
          discord_id,
          id: { not: id },
        },
        select: { id: true },
      });
      if (collision) {
        return NextResponse.json(
          {
            error:
              "Diese Discord-ID ist bereits einem anderen Benutzer zugewiesen.",
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { discord_id: discord_id ?? null },
      select: SAFE_USER_SELECT,
    });

    const safeUser = toSafeUser(updated);

    await createAuditLog({
      actorId: actor.id,
      action: "DISCORD_UPDATED",
      targetUserId: id,
      details: {
        username: target.username,
        previous_discord_id: target.discord_id,
        new_discord_id: safeUser.discord_id,
      },
    });

    emitSocketEvent("user:updated", safeUser);

    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return handleApiError(err);
  }
}
