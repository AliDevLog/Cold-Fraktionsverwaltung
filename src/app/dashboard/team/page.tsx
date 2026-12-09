"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, Search } from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import type { ClientUser } from "@/types/app";

export default function TeamPage() {
  const { socket, onlineUserIds } = useRealtime();
  const [members, setMembers] = useState<ClientUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadTeam = useCallback(async () => {
    const res = await fetch("/api/team", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMembers(data.users);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (newUser: ClientUser) => {
      setMembers((prev) =>
        [...prev, newUser].sort((a, b) => b.role_level - a.role_level)
      );
    };

    const onUpdated = (updatedUser: ClientUser) => {
      setMembers((prev) =>
        prev
          .map((m) => (m.id === updatedUser.id ? updatedUser : m))
          .sort((a, b) => b.role_level - a.role_level)
      );
    };

    const onStatus = (updatedUser: ClientUser) => {
      setMembers((prev) =>
        prev.map((m) => (m.id === updatedUser.id ? updatedUser : m))
      );
    };

    const onDeleted = ({ id }: { id: string }) => {
      setMembers((prev) => prev.filter((m) => m.id !== id));
    };

    socket.on("user:created", onCreated);
    socket.on("user:updated", onUpdated);
    socket.on("user:status_changed", onStatus);
    socket.on("user:deleted", onDeleted);

    return () => {
      socket.off("user:created", onCreated);
      socket.off("user:updated", onUpdated);
      socket.off("user:status_changed", onStatus);
      socket.off("user:deleted", onDeleted);
    };
  }, [socket]);

  const filtered = members.filter(
    (m) =>
      m.display_name.toLowerCase().includes(search.toLowerCase()) ||
      m.username.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Verwaltungsteam ({members.length})
          </h2>
          <p className="text-xs text-slate-400">
            Echtzeit-Übersicht aller Mitglieder und deren Online-Status
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mitglied suchen..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Team-Übersicht...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <Users className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Keine Teammitglieder gefunden.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((member) => {
            const isOnline = onlineUserIds.has(member.id);
            return (
              <motion.div
                key={member.id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center justify-between rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm"
              >
                <div className="flex items-center gap-3.5">
                  <div className="relative">
                    <img
                      src={member.avatar_url || "/default-avatar.svg"}
                      alt={member.display_name}
                      className="h-12 w-12 rounded-full border border-slate-700 object-cover"
                    />
                    <span
                      title={isOnline ? "Online" : "Offline"}
                      className={`absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-slate-900 ${
                        isOnline ? "bg-emerald-400" : "bg-slate-600"
                      }`}
                    />
                  </div>
                  <div>
                    <p className="font-semibold text-white">
                      {member.display_name}
                    </p>
                    <p className="text-xs text-slate-400">@{member.username}</p>
                    <div className="mt-1.5">
                      <RoleBadge roleLevel={member.role_level} compact />
                    </div>
                  </div>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    member.is_active
                      ? "bg-emerald-500/10 text-emerald-300"
                      : "bg-red-500/10 text-red-400"
                  }`}
                >
                  {member.is_active ? "Aktiv" : "Gesperrt"}
                </span>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
