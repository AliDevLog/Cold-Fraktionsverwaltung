"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ScrollText, Filter } from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { AuditLogItem } from "@/types/app";

const ACTION_BADGE_STYLES: Record<string, string> = {
  LOGIN_SUCCESS: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  LOGIN_FAILED: "bg-red-500/15 text-red-300 border-red-500/30",
  USER_CREATED: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  ROLE_UPDATED: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  USER_BANNED: "bg-red-500/15 text-red-300 border-red-500/30",
  USER_UNBANNED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  USER_DELETED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  PASSWORD_RESET: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  AVATAR_CHANGED: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  PASSWORD_CHANGED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  PROFILE_UPDATED: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};

const ALL_ACTIONS = Object.keys(ACTION_BADGE_STYLES);

export default function AdminLogsPage() {
  const router = useRouter();
  const { user, socket } = useRealtime();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [actors, setActors] = useState<
    Array<{ id: string; username: string; display_name: string }>
  >([]);
  const [actionFilter, setActionFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (actionFilter) params.set("action", actionFilter);
    if (actorFilter) params.set("actorId", actorFilter);

    const res = await fetch(`/api/admin/logs?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.status === 403) {
      router.replace("/dashboard");
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs);
      setActors(data.actors);
    }
    setLoading(false);
  }, [actionFilter, actorFilter, router]);

  useEffect(() => {
    if (currentUserGuard(user, router)) {
      loadLogs();
    }
  }, [user, router, loadLogs]);

  useEffect(() => {
    if (!socket) return;
    const onNewLog = (newLog: AuditLogItem) => {
      if (actionFilter && newLog.action !== actionFilter) return;
      if (actorFilter && newLog.actor_id !== actorFilter) return;
      setLogs((prev) => [newLog, ...prev].slice(0, 150));
    };

    socket.on("audit:new", onNewLog);
    return () => {
      socket.off("audit:new", onNewLog);
    };
  }, [socket, actionFilter, actorFilter]);

  if (!user || user.role_level < 3) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">Audit-Log</h2>
          <p className="text-xs text-slate-400">
            Revisionssichere Echtzeit-Historie aller sicherheitsrelevanten
            Ereignisse
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Filter className="h-4 w-4" />
            <span>Filter:</span>
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Alle Aktionen</option>
            {ALL_ACTIONS.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="">Alle Akteure</option>
            {actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name} (@{a.username})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Zeitpunkt</th>
                <th className="px-5 py-3.5">Akteur</th>
                <th className="px-5 py-3.5">Aktion</th>
                <th className="px-5 py-3.5">Ziel-ID</th>
                <th className="px-5 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-400"
                  >
                    Lade Audit-Log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-400"
                  >
                    <ScrollText className="mx-auto mb-2 h-7 w-7 text-slate-600" />
                    Keine Einträge gefunden.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const badgeStyle =
                    ACTION_BADGE_STYLES[log.action] ??
                    "bg-slate-800 text-slate-300 border-slate-700";

                  return (
                    <tr
                      key={log.id}
                      className="transition hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-400">
                        {new Date(log.created_at).toLocaleString("de-DE")}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={log.actor?.avatar_url || "/default-avatar.svg"}
                            alt={log.actor?.display_name || "Akteur"}
                            className="h-7 w-7 rounded-full border border-slate-700 object-cover"
                          />
                          <div>
                            <span className="block text-xs font-medium text-white">
                              {log.actor?.display_name ?? "Unbekannt"}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              @{log.actor?.username}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${badgeStyle}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-400">
                        {log.target_user_id
                          ? `${log.target_user_id.slice(0, 8)}…`
                          : "–"}
                      </td>
                      <td className="px-5 py-3.5">
                        {log.details ? (
                          <pre className="max-w-xs overflow-x-auto rounded-lg bg-slate-950/70 px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                            {JSON.stringify(log.details)}
                          </pre>
                        ) : (
                          <span className="text-xs text-slate-500">–</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function currentUserGuard(
  user: { role_level: number } | null,
  router: ReturnType<typeof useRouter>
): boolean {
  if (!user) return false;
  if (user.role_level < 3) {
    router.replace("/dashboard");
    return false;
  }
  return true;
}
