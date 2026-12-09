import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";
import { getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    await requireAuth();

    const [totalUsers, activeUsers, recentLogs] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { is_active: true } }),
      prisma.auditLog.findMany({
        take: 5,
        orderBy: { created_at: "desc" },
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              display_name: true,
              avatar_url: true,
              role_level: true,
            },
          },
        },
      }),
    ]);

    const onlineUserIds = getOnlineUserIds();

    return NextResponse.json({
      totalUsers,
      activeUsers,
      onlineCount: onlineUserIds.length,
      onlineUserIds,
      recentLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
