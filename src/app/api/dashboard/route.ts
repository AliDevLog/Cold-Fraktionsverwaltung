import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";
import { getOnlineUserIds } from "@/lib/socket-server";

export async function GET() {
  try {
    const { user } = await requireAuth();
    const now = new Date();
    const twelveHoursAgo = new Date(now.getTime() - 12 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      recentLogs,
      factions,
      concepts,
      openTopicsCount,
      completedTopicsCount,
      polls,
      credits,
      leaderBans,
      upcomingAppointments,
    ] = await Promise.all([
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
      prisma.faction.findMany({
        select: { faction_type: true, is_active: true },
      }),
      prisma.concept.findMany({
        select: { status: true },
      }),
      prisma.topic.count({ where: { is_completed: false } }),
      prisma.topic.count({ where: { is_completed: true } }),
      prisma.poll.findMany({
        select: { expires_at: true },
      }),
      prisma.credit.findMany({
        select: { total_debt: true, paid_amount: true, status: true },
      }),
      prisma.leaderBan.findMany({
        select: { expires_at: true },
      }),
      prisma.appointment.findMany({
        where: {
          AND: [
            { OR: [{ is_global: true }, { created_by_id: user.id }] },
            { starts_at: { gte: twelveHoursAgo } },
          ],
        },
        orderBy: { starts_at: "asc" },
        take: 6,
        include: {
          created_by: {
            select: {
              id: true,
              username: true,
              display_name: true,
              avatar_url: true,
            },
          },
        },
      }),
    ]);

    const onlineUserIds = getOnlineUserIds();

    const activeFactions = factions.filter((f) => f.is_active);
    const factionStats = {
      totalActive: activeFactions.length,
      bad: activeFactions.filter((f) => f.faction_type === "BAD").length,
      neutral: activeFactions.filter((f) => f.faction_type === "NEUTRAL").length,
      state: activeFactions.filter((f) => f.faction_type === "STATE").length,
      archived: factions.filter((f) => !f.is_active).length,
    };

    const conceptStats = {
      total: concepts.length,
      accepted: concepts.filter((c) => c.status === "ACCEPTED").length,
      waitlist: concepts.filter((c) => c.status === "WAITLIST").length,
      rejected: concepts.filter((c) => c.status === "REJECTED").length,
    };

    const activePollsCount = polls.filter(
      (p) => !p.expires_at || p.expires_at > now
    ).length;

    const openCredits = credits.filter((c) => c.status === "OPEN");
    const totalDebtAll = credits.reduce((acc, c) => acc + c.total_debt, 0);
    const totalPaidAll = credits.reduce((acc, c) => acc + c.paid_amount, 0);
    const totalRemainingDebt = openCredits.reduce(
      (acc, c) => acc + Math.max(0, c.total_debt - c.paid_amount),
      0
    );

    const activeLeaderBansCount = leaderBans.filter(
      (b) => !b.expires_at || b.expires_at > now
    ).length;

    return NextResponse.json({
      totalUsers,
      activeUsers,
      onlineCount: onlineUserIds.length,
      onlineUserIds,
      recentLogs,
      factionStats,
      conceptStats,
      topicStats: {
        open: openTopicsCount,
        completed: completedTopicsCount,
      },
      activePollsCount,
      creditStats: {
        openCount: openCredits.length,
        totalCount: credits.length,
        totalDebtAll,
        totalPaidAll,
        totalRemainingDebt,
      },
      activeLeaderBansCount,
      upcomingAppointments,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
