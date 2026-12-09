import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/auth";
import { createLeaderBanSchema } from "@/lib/validation";
import { createAuditLog } from "@/lib/audit";
import { emitSocketEvent } from "@/lib/socket-server";

const USER_REF_SELECT = {
  id: true,
  username: true,
  display_name: true,
  avatar_url: true,
} as const;

export async function GET() {
  try {
    await requireRole(1);

    const bans = await prisma.leaderBan.findMany({
      orderBy: { created_at: "desc" },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    return NextResponse.json({ bans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user } = await requireRole(1);
    const body = await req.json();
    const data = createLeaderBanSchema.parse(body);

    const ban = await prisma.leaderBan.create({
      data: {
        player_name: data.player_name,
        discord_tag: data.discord_tag,
        faction: data.faction,
        duration: data.duration,
        expires_at: data.expires_at ? new Date(data.expires_at) : null,
        reason: data.reason,
        link_url: data.link_url ?? null,
        image_url: data.image_url ?? null,
        created_by_id: user.id,
      },
      include: {
        created_by: { select: USER_REF_SELECT },
      },
    });

    await createAuditLog({
      actorId: user.id,
      action: "LEADER_BAN_CREATED",
      details: {
        ban_id: ban.id,
        player_name: ban.player_name,
        faction: ban.faction,
        duration: ban.duration,
      },
    });

    emitSocketEvent("leader_ban:created", ban);

    return NextResponse.json({ ban }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
