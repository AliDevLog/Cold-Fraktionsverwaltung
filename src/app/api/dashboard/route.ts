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
      factionGroups,
      conceptGroups,
      openTopicsCount,
      completedTopicsCount,
      activePollsCount,
      creditTotals,
      openCreditsAgg,
      activeLeaderBansCount,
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
      prisma.faction.groupBy({
        by: ["faction_type", "is_active"],
        _count: { _all: true },
      }),
      prisma.concept.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.topic.count({ where: { is_completed: false } }),
      prisma.topic.count({ where: { is_completed: true } }),
      prisma.poll.count({
        where: {
          OR: [{ expires_at: null }, { expires_at: { gt: now } }],
        },
      }),
      prisma.credit.aggregate({
        _count: { _all: true },
        _sum: { total_debt: true, paid_amount: true },
      }),
      prisma.credit.aggregate({
        where: { status: "OPEN" },
        _count: { _all: true },
        _sum: { total_debt: true, paid_amount: true },
      }),
      prisma.leaderBan.count({
        where: {
          OR: [{ expires_at: null }, { expires_at: { gt: now } }],
        },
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

    let bad = 0;
    let neutral = 0;
    let state = 0;
    let archived = 0;
    for (const g of factionGroups) {
      if (!g.is_active) {
        archived += g._count._all;
      } else if (g.faction_type === "BAD") {
        bad += g._count._all;
      } else if (g.faction_type === "NEUTRAL") {
        neutral += g._count._all;
      } else if (g.faction_type === "STATE") {
        state += g._count._all;
      }
    }

    let accepted = 0;
    let waitlist = 0;
    let rejected = 0;
    for (const g of conceptGroups) {
      if (g.status === "ACCEPTED") accepted += g._count._all;
      else if (g.status === "WAITLIST") waitlist += g._count._all;
      else if (g.status === "REJECTED") rejected += g._count._all;
    }

    const totalDebtAll = creditTotals._sum.total_debt ?? 0;
    const totalPaidAll = creditTotals._sum.paid_amount ?? 0;
    const openDebt = openCreditsAgg._sum.total_debt ?? 0;
    const openPaid = openCreditsAgg._sum.paid_amount ?? 0;

    return NextResponse.json({
      totalUsers,
      activeUsers,
      onlineCount: onlineUserIds.length,
      onlineUserIds,
      recentLogs,
      factionStats: {
        totalActive: bad + neutral + state,
        bad,
        neutral,
        state,
        archived,
      },
      conceptStats: {
        total: accepted + waitlist + rejected,
        accepted,
        waitlist,
        rejected,
      },
      topicStats: {
        open: openTopicsCount,
        completed: completedTopicsCount,
      },
      activePollsCount,
      creditStats: {
        openCount: openCreditsAgg._count._all,
        totalCount: creditTotals._count._all,
        totalDebtAll,
        totalPaidAll,
        totalRemainingDebt: Math.max(0, openDebt - openPaid),
      },
      activeLeaderBansCount,
      upcomingAppointments,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
