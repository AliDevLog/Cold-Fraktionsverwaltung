"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Users,
  Radio,
  Flag,
  FileText,
  ListChecks,
  Landmark,
  UserX,
  CalendarDays,
  ArrowUpRight,
  BellRing,
  Clock,
  Globe,
  Lock,
  ShieldCheck,
  BarChart3,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import type { AppointmentItem, AuditLogItem } from "@/types/app";

interface DashboardData {
  totalUsers: number;
  activeUsers: number;
  onlineCount: number;
  recentLogs: AuditLogItem[];
  factionStats: {
    totalActive: number;
    bad: number;
    neutral: number;
    state: number;
    archived: number;
  };
  conceptStats: {
    total: number;
    accepted: number;
    waitlist: number;
    rejected: number;
  };
  topicStats: {
    open: number;
    completed: number;
  };
  activePollsCount: number;
  creditStats: {
    openCount: number;
    totalCount: number;
    totalDebtAll: number;
    totalPaidAll: number;
    totalRemainingDebt: number;
  };
  activeLeaderBansCount: number;
  upcomingAppointments: AppointmentItem[];
}

function formatMoney(amount: number): string {
  return (
    "$" +
    amount.toLocaleString("de-DE", {
      maximumFractionDigits: 0,
    })
  );
}

export default function DashboardPage() {
  const { user, socket, onlineUserIds } = useRealtime();
  const [data, setData] = useState<DashboardData | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async () => {
    const res = await fetch("/api/dashboard", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!socket) return;

    const handleNewAudit = (log: AuditLogItem) => {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          recentLogs: [log, ...prev.recentLogs].slice(0, 5),
        };
      });
    };

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleDashboardRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadDashboard();
      }, 150);
    };

    const refreshEvents = [
      "user:created",
      "user:deleted",
      "user:status_changed",
      "faction:created",
      "faction:updated",
      "faction:deleted",
      "concept:created",
      "concept:updated",
      "concept:deleted",
      "topic:created",
      "topic:updated",
      "topic:deleted",
      "poll:created",
      "poll:updated",
      "poll:deleted",
      "credit:created",
      "credit:updated",
      "credit:deleted",
      "appointment:created",
      "appointment:updated",
      "appointment:deleted",
      "leader_ban:created",
      "leader_ban:updated",
      "leader_ban:deleted",
    ];

    socket.on("audit:new", handleNewAudit);
    for (const ev of refreshEvents) {
      socket.on(ev, scheduleDashboardRefresh);
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      socket.off("audit:new", handleNewAudit);
      for (const ev of refreshEvents) {
        socket.off(ev, scheduleDashboardRefresh);
      }
    };
  }, [socket, loadDashboard]);

  if (!user) return null;

  const fStats = data?.factionStats ?? {
    totalActive: 0,
    bad: 0,
    neutral: 0,
    state: 0,
    archived: 0,
  };
  const cStats = data?.conceptStats ?? {
    total: 0,
    accepted: 0,
    waitlist: 0,
    rejected: 0,
  };
  const crStats = data?.creditStats ?? {
    openCount: 0,
    totalCount: 0,
    totalDebtAll: 0,
    totalPaidAll: 0,
    totalRemainingDebt: 0,
  };

  const paidPercent =
    crStats.totalDebtAll > 0
      ? Math.min(
          100,
          Math.round((crStats.totalPaidAll / crStats.totalDebtAll) * 100)
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900/95 via-slate-900/75 to-blue-950/35 p-6 shadow-xl"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src={user.avatar_url || "/default-avatar.svg"}
              alt={user.display_name}
              className="h-14 w-14 rounded-2xl border border-slate-700 object-cover shadow-lg"
            />
            <div>
              <p className="text-xs font-medium tracking-wider text-blue-400 uppercase">
                Willkommen zurück
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-white sm:text-2xl">
                {user.display_name}
              </h2>
              <div className="mt-2">
                <RoleBadge roleLevel={user.role_level} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300">
              <Radio className="h-4 w-4 animate-pulse" />
              <span>{onlineUserIds.size} Online</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 text-blue-400" />
              <span>Discord-OAuth2 aktiv</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* 6 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link
          href="/dashboard/team"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Team</span>
            <Users className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {data ? data.totalUsers : "–"}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-400">
            {onlineUserIds.size} aktuell online
          </p>
        </Link>

        <Link
          href="/dashboard/factions"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Fraktionen
            </span>
            <Flag className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {data ? fStats.totalActive : "–"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {fStats.bad} Bad · {fStats.archived} Archiv
          </p>
        </Link>

        <Link
          href="/dashboard/concepts"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Konzepte</span>
            <FileText className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {data ? cStats.total : "–"}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-400">
            {cStats.accepted} angenommen
          </p>
        </Link>

        <Link
          href="/dashboard/topics"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Offene Themen
            </span>
            <ListChecks className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {data ? data.topicStats.open : "–"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {data ? `${data.activePollsCount} aktive Abstimmungen` : "–"}
          </p>
        </Link>

        <Link
          href="/dashboard/credits"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Offene Kredite
            </span>
            <Landmark className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {data ? crStats.openCount : "–"}
          </p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-rose-300">
            {formatMoney(crStats.totalRemainingDebt)} offen
          </p>
        </Link>

        <Link
          href="/dashboard/leader-bans"
          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm transition hover:border-blue-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Leadersperren
            </span>
            <UserX className="h-4 w-4 text-red-400" />
          </div>
          <p className="mt-2.5 text-2xl font-bold text-red-300">
            {data ? data.activeLeaderBansCount : "–"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Aktive Sperren</p>
        </Link>
      </div>

      {/* 3 Grafiken / Statistiken */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Grafik 1: Fraktionen Verteilung */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <BarChart3 className="h-4 w-4 text-indigo-400" />
              Fraktionen nach Typ
            </h3>
            <span className="text-xs text-slate-400">
              {fStats.totalActive} aktiv
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Bad Fraktionen",
                count: fStats.bad,
                color: "bg-red-500",
              },
              {
                label: "Neutrale Fraktionen",
                count: fStats.neutral,
                color: "bg-amber-400",
              },
              {
                label: "Staatsfraktionen",
                count: fStats.state,
                color: "bg-sky-400",
              },
            ].map((row) => {
              const pct =
                fStats.totalActive > 0
                  ? Math.round((row.count / fStats.totalActive) * 100)
                  : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{row.label}</span>
                    <span className="font-mono font-semibold text-white">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4 }}
                      className={`h-full rounded-full ${row.color}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Grafik 2: Konzepte Status */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <FileText className="h-4 w-4 text-sky-400" />
              Konzepte-Status
            </h3>
            <span className="text-xs text-slate-400">
              {cStats.total} gesamt
            </span>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Angenommen",
                count: cStats.accepted,
                color: "bg-emerald-500",
              },
              {
                label: "Warteschlange",
                count: cStats.waitlist,
                color: "bg-amber-400",
              },
              {
                label: "Abgelehnt",
                count: cStats.rejected,
                color: "bg-red-500",
              },
            ].map((row) => {
              const pct =
                cStats.total > 0
                  ? Math.round((row.count / cStats.total) * 100)
                  : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{row.label}</span>
                    <span className="font-mono font-semibold text-white">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.4 }}
                      className={`h-full rounded-full ${row.color}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Grafik 3: Kredit-Tilgung */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Landmark className="h-4 w-4 text-emerald-400" />
              Kredit-Rückzahlung
            </h3>
            <span className="font-mono text-xs font-bold text-emerald-300">
              {paidPercent}% getilgt
            </span>
          </div>

          <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${paidPercent}%` }}
              transition={{ duration: 0.45 }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
            />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span className="block text-[11px] text-slate-400">
                Bereits gezahlt
              </span>
              <span className="mt-1 block font-mono text-sm font-bold text-emerald-300">
                {formatMoney(crStats.totalPaidAll)}
              </span>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <span className="block text-[11px] text-slate-400">
                Offene Restschuld
              </span>
              <span className="mt-1 block font-mono text-sm font-bold text-rose-300">
                {formatMoney(crStats.totalRemainingDebt)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Termine-Übersicht + Live-Aktivitäts-Feed */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Termine Übersicht */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-white">
                <CalendarDays className="h-4 w-4 text-blue-400" />
                Anstehende Termine
              </h3>
              <p className="text-xs text-slate-400">
                Nächste persönliche &amp; globale Termine im Überblick
              </p>
            </div>
            <Link
              href="/dashboard/appointments"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              Kalender
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!data || data.upcomingAppointments.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Keine anstehenden Termine eingetragen.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.upcomingAppointments.map((apt) => {
                const startMs = new Date(apt.starts_at).getTime();
                const isDue =
                  nowMs >= startMs && nowMs - startMs <= 12 * 60 * 60 * 1000;

                return (
                  <Link
                    key={apt.id}
                    href={apt.link_url || "/dashboard/appointments"}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      isDue
                        ? "animate-pulse border-red-500/70 bg-red-950/30"
                        : "border-slate-800/80 bg-slate-950/50 hover:border-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {apt.title}
                        </p>
                        {isDue && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-2 py-0.5 text-[10px] font-bold text-red-300">
                            <BellRing className="h-3 w-3" />
                            FÄLLIG
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-blue-400" />
                          {new Date(apt.starts_at).toLocaleString("de-DE", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          Uhr
                        </span>
                        {apt.is_global ? (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Globe className="h-3 w-3" />
                            Global
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <Lock className="h-3 w-3" />
                            Persönlich
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Activity Feed */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">
                Live-Aktivitäts-Feed
              </h3>
              <p className="text-xs text-slate-400">
                Die letzten 5 System- und Verwaltungsereignisse in Echtzeit
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live
            </span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {!data || data.recentLogs.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Noch keine Aktivitäten vorhanden.
              </p>
            ) : (
              data.recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={log.actor?.avatar_url || "/default-avatar.svg"}
                      alt={log.actor?.display_name || "System"}
                      className="h-9 w-9 rounded-full border border-slate-700 object-cover"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-slate-200">
                          {log.actor?.display_name ?? "Unbekannt"}
                        </span>
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-blue-300">
                          {log.action}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        @{log.actor?.username}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {new Date(log.created_at).toLocaleString("de-DE", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
