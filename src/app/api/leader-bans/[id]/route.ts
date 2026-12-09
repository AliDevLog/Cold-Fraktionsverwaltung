import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { updateLeaderBanSchema, uuidSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "leader-bans");

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

async function safeUnlinkImage(url: string | null) {
  if (!url || !url.startsWith("/uploads/leader-bans/")) return;
  const target = path.join(UPLOAD_DIR, path.basename(url));
  if (target.startsWith(UPLOAD_DIR)) {
    await fs.unlink(target).catch(() => {});
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const body = await req.json();
    const data = updateLeaderBanSchema.parse(body);

    const existing = await prisma.leaderBan.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Eintrag nicht gefunden." },
        { status: 404 }
      );
    }

    const updated = await prisma.leaderBan.update({
      where: { id },
      data: {
        ...(data.player_name !== undefined
          ? { player_name: data.player_name }
          : {}),
        ...(data.discord_tag !== undefined
          ? { discord_tag: data.discord_tag }
          : {}),
        ...(data.faction !== undefined ? { faction: data.faction } : {}),
        ...(data.duration !== undefined ? { duration: data.duration } : {}),
        ...(data.expires_at !== undefined
          ? { expires_at: data.expires_at ? new Date(data.expires_at) : null }
          : {}),
        ...(data.reason !== undefined ? { reason: data.reason } : {}),
        ...(data.link_url !== undefined ? { link_url: data.link_url } : {}),
        ...(data.image_url !== undefined ? { image_url: data.image_url } : {}),
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    if (
      data.image_url !== undefined &&
      existing.image_url &&
      existing.image_url !== data.image_url
    ) {
      await safeUnlinkImage(existing.image_url);
    }

    await createAuditLog({
      actorId: user.id,
      action: "LEADER_BAN_UPDATED",
      details: {
        ban_id: id,
        player_name: updated.player_name,
        faction: updated.faction,
      },
    });

    emitSocketEvent("leader_ban:updated", updated);

    return NextResponse.json({ ban: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(1);
    const { id } = await context.params;
    uuidSchema.parse(id);

    const existing = await prisma.leaderBan.findUnique({
      where: { id },
      select: { id: true, player_name: true, image_url: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Eintrag nicht gefunden." },
        { status: 404 }
      );
    }

    await prisma.leaderBan.delete({ where: { id } });
    await safeUnlinkImage(existing.image_url);

    await createAuditLog({
      actorId: user.id,
      action: "LEADER_BAN_DELETED",
      details: {
        ban_id: id,
        player_name: existing.player_name,
      },
    });

    emitSocketEvent("leader_ban:deleted", { id });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
