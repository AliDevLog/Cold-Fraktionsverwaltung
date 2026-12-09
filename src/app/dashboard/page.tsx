"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, Radio, Activity, ShieldCheck } from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import type { AuditLogItem } from "@/types/app";

interface DashboardData {
  totalUsers: number;
  activeUsers: number;
  onlineCount: number;
  recentLogs: AuditLogItem[];
}

export default function DashboardPage() {
  const { user, socket, onlineUserIds } = useRealtime();
  const [data, setData] = useState<DashboardData | null>(null);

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

    const handleUserChange = () => {
      loadDashboard();
    };

    socket.on("audit:new", handleNewAudit);
    socket.on("user:created", handleUserChange);
    socket.on("user:deleted", handleUserChange);
    socket.on("user:status_changed", handleUserChange);

    return () => {
      socket.off("audit:new", handleNewAudit);
      socket.off("user:created", handleUserChange);
      socket.off("user:deleted", handleUserChange);
      socket.off("user:status_changed", handleUserChange);
    };
  }, [socket, loadDashboard]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Welcome Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-blue-950/30 p-6 shadow-xl"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src={user.avatar_url || "/default-avatar.svg"}
              alt={user.display_name}
              className="h-14 w-14 rounded-2xl border border-slate-700 object-cover shadow-lg"
            />
            <div>
              <p className="text-xs font-medium text-blue-400 uppercase tracking-wider">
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

          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Sitzung aktiv & verschlüsselt</span>
          </div>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">
              Teammitglieder gesamt
            </span>
            <div className="rounded-xl bg-blue-500/15 p-2 text-blue-400">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {data ? data.totalUsers : "–"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data ? `${data.activeUsers} aktive Accounts` : "Lade Daten..."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">
              Aktuell Online
            </span>
            <div className="rounded-xl bg-emerald-500/15 p-2 text-emerald-400">
              <Radio className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-400">
            {onlineUserIds.size}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Echtzeit-Präsenz via Socket.IO
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-400">
              Live-Aktivitäten
            </span>
            <div className="rounded-xl bg-indigo-500/15 p-2 text-indigo-400">
              <Activity className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {data ? data.recentLogs.length : "–"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Letzte Ereignisse im Audit-Feed
          </p>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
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
                className="flex items-center justify-between gap-4 py-3.5"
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
  );
}
