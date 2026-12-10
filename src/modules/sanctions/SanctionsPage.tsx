"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  Gavel,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { useSanctionsSocket } from "@/modules/sanctions/useSanctionsSocket";
import type { FactionEntryFactionRef, FactionStrikeItem } from "@/types/app";

const MAX_STRIKES = 5;

type FactionRef = FactionEntryFactionRef & {
  is_active: boolean;
  logo_url: string | null;
};

type StrikeStatus = "active" | "expired" | "revoked";

function getStrikeStatus(
  strike: FactionStrikeItem,
  nowMs: number
): StrikeStatus {
  if (strike.revoked_at) return "revoked";
  if (new Date(strike.expires_at).getTime() <= nowMs) return "expired";
  return "active";
}

function addTwoMonthsLocal(date: Date): Date {
  const result = new Date(date.getTime());
  const targetMonth = result.getMonth() + 2;
  const targetYear = result.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const maxDayInTargetMonth = new Date(
    targetYear,
    normalizedMonth + 1,
    0
  ).getDate();
  const clampedDay = Math.min(result.getDate(), maxDayInTargetMonth);
  result.setFullYear(targetYear, normalizedMonth, clampedDay);
  return result;
}

function formatRemainingTime(expiresAtIso: string, nowMs: number): string {
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return "Abgelaufen";
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days >= 1) return `noch ${days} ${days === 1 ? "Tag" : "Tage"}`;
  if (hours >= 1) return `noch ${hours} Std.`;
  return "läuft bald ab";
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function SanctionsPage() {
  const { user } = useRealtime();
  const [strikes, setStrikes] = useState<FactionStrikeItem[]>([]);
  const [factions, setFactions] = useState<FactionRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Filter & Search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StrikeStatus>("all");
  const [selectedFactionId, setSelectedFactionId] = useState<string>("all");
  const [onlyWithStrikes, setOnlyWithStrikes] = useState(true);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [factionId, setFactionId] = useState("");
  const [reason, setReason] = useState("");
  const [penaltyText, setPenaltyText] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [customIssuedAt, setCustomIssuedAt] = useState("");
  const [createAppointment, setCreateAppointment] = useState(false);
  const [appointmentAt, setAppointmentAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Revoke Modal
  const [revokeTarget, setRevokeTarget] = useState<FactionStrikeItem | null>(
    null
  );
  const [revokeReason, setRevokeReason] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/modules/sanctions", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStrikes(data.strikes ?? []);
        setFactions(data.factions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const handleCreated = useCallback((strike: FactionStrikeItem) => {
    setStrikes((prev) => {
      if (prev.some((s) => s.id === strike.id)) return prev;
      return [strike, ...prev];
    });
  }, []);

  const handleUpdated = useCallback((strike: FactionStrikeItem) => {
    setStrikes((prev) => prev.map((s) => (s.id === strike.id ? strike : s)));
  }, []);

  const handleDeleted = useCallback(({ id }: { id: string }) => {
    setStrikes((prev) => prev.filter((s) => s.id !== id));
  }, []);

  useSanctionsSocket({
    onCreated: handleCreated,
    onUpdated: handleUpdated,
    onDeleted: handleDeleted,
  });

  // Active strikes per faction
  const activeCountByFaction = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of strikes) {
      if (getStrikeStatus(s, nowMs) === "active") {
        map.set(s.faction_id, (map.get(s.faction_id) ?? 0) + 1);
      }
    }
    return map;
  }, [strikes, nowMs]);

  const stats = useMemo(() => {
    let active = 0;
    let expiringSoon = 0;
    let expired = 0;
    let revoked = 0;
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

    for (const s of strikes) {
      const st = getStrikeStatus(s, nowMs);
      if (st === "active") {
        active++;
        const rem = new Date(s.expires_at).getTime() - nowMs;
        if (rem <= fourteenDaysMs) expiringSoon++;
      } else if (st === "expired") {
        expired++;
      } else {
        revoked++;
      }
    }

    const factionsAtMax = Array.from(activeCountByFaction.values()).filter(
      (c) => c >= MAX_STRIKES
    ).length;

    return {
      active,
      expiringSoon,
      expired,
      revoked,
      factionsWithActive: activeCountByFaction.size,
      factionsAtMax,
    };
  }, [strikes, nowMs, activeCountByFaction]);

  const overviewFactions = useMemo(() => {
    const list = factions.map((f) => ({
      ...f,
      activeCount: activeCountByFaction.get(f.id) ?? 0,
    }));
    const filtered = onlyWithStrikes
      ? list.filter((f) => f.activeCount > 0)
      : list;
    return filtered.sort(
      (a, b) => b.activeCount - a.activeCount || a.name.localeCompare(b.name)
    );
  }, [factions, activeCountByFaction, onlyWithStrikes]);

  const filteredStrikes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return strikes.filter((s) => {
      const st = getStrikeStatus(s, nowMs);
      if (statusFilter !== "all" && st !== statusFilter) return false;
      if (selectedFactionId !== "all" && s.faction_id !== selectedFactionId)
        return false;
      if (!q) return true;
      return (
        s.faction.name.toLowerCase().includes(q) ||
        s.faction.short_code.toLowerCase().includes(q) ||
        s.reason.toLowerCase().includes(q) ||
        (s.penalty_text?.toLowerCase().includes(q) ?? false) ||
        s.created_by.display_name.toLowerCase().includes(q)
      );
    });
  }, [strikes, nowMs, statusFilter, selectedFactionId, search]);

  const previewExpiresAt = useMemo(() => {
    const base = customIssuedAt ? new Date(customIssuedAt) : new Date();
    if (Number.isNaN(base.getTime())) return null;
    return addTwoMonthsLocal(base);
  }, [customIssuedAt]);

  const openCreateModal = (preselectedFactionId?: string) => {
    setModalError(null);
    setReason("");
    setPenaltyText("");
    setEvidenceUrl("");
    setCustomIssuedAt("");
    setCreateAppointment(false);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setMinutes(0, 0, 0);
    setAppointmentAt(toLocalInputValue(tomorrow));

    if (preselectedFactionId) {
      setFactionId(preselectedFactionId);
    } else if (factions.length > 0) {
      const activeFirst = factions.find((f) => f.is_active) ?? factions[0];
      setFactionId(activeFirst.id);
    } else {
      setFactionId("");
    }
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!factionId) {
      setModalError("Bitte wähle eine Fraktion aus.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/modules/sanctions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_id: factionId,
          reason,
          penalty_text: penaltyText || null,
          evidence_url: evidenceUrl || null,
          issued_at: customIssuedAt
            ? new Date(customIssuedAt).toISOString()
            : null,
          create_appointment: createAppointment,
          appointment_at:
            createAppointment && appointmentAt
              ? new Date(appointmentAt).toISOString()
              : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Strike konnte nicht gespeichert werden.");
        return;
      }

      if (data.strike) {
        handleCreated(data.strike);
      }
      setCreateOpen(false);
    } catch {
      setModalError("Netzwerkfehler beim Speichern.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokeTarget) return;
    setRevoking(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/modules/sanctions/${revokeTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REVOKE",
          revoke_reason: revokeReason || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Aufheben fehlgeschlagen.");
        return;
      }
      if (data.strike) handleUpdated(data.strike);
      setRevokeTarget(null);
      setRevokeReason("");
    } catch {
      setActionError("Netzwerkfehler beim Aufheben.");
    } finally {
      setRevoking(false);
    }
  };

  const handleRestore = async (strike: FactionStrikeItem) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/modules/sanctions/${strike.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESTORE" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || "Wiederherstellen fehlgeschlagen.");
        return;
      }
      if (data.strike) handleUpdated(data.strike);
    } catch {
      setActionError("Netzwerkfehler beim Wiederherstellen.");
    }
  };

  const handleDelete = async (strike: FactionStrikeItem) => {
    if (
      !window.confirm(
        `Strike für "${strike.faction.name}" wirklich endgültig löschen?`
      )
    ) {
      return;
    }
    setActionError(null);
    try {
      const res = await fetch(`/api/modules/sanctions/${strike.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(data.error || "Löschen fehlgeschlagen.");
        return;
      }
      handleDeleted({ id: strike.id });
    } catch {
      setActionError("Netzwerkfehler beim Löschen.");
    }
  };

  if (!user) return null;

  const selectedFactionActiveCount = factionId
    ? activeCountByFaction.get(factionId) ?? 0
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
            <Gavel className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              Fraktions-Sanktions- &amp; Strike-System
            </h1>
            <p className="text-xs text-slate-400">
              Maximal <span className="font-semibold text-slate-200">5/5</span>{" "}
              aktive Strikes pro Fraktion · Jeder Strike läuft automatisch nach{" "}
              <span className="font-semibold text-slate-200">2 Monaten</span>{" "}
              ab.
            </p>
          </div>
        </div>

        <button
          onClick={() =>
            openCreateModal(
              selectedFactionId !== "all" ? selectedFactionId : undefined
            )
          }
          disabled={factions.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-amber-900/25 transition hover:bg-amber-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Strike vergeben
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Aktive Strikes
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-400">
            {stats.active}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            auf {stats.factionsWithActive}{" "}
            {stats.factionsWithActive === 1 ? "Fraktion" : "Fraktionen"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Kritisch (5/5)
          </p>
          <p
            className={`mt-1 text-2xl font-bold ${
              stats.factionsAtMax > 0 ? "text-rose-400" : "text-slate-200"
            }`}
          >
            {stats.factionsAtMax}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Fraktionen am Limit
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Läuft bald ab (&le;14d)
          </p>
          <p className="mt-1 text-2xl font-bold text-sky-400">
            {stats.expiringSoon}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            automatischer Verfall
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Historie
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-300">
            {stats.expired + stats.revoked}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {stats.expired} abgelaufen · {stats.revoked} aufgehoben
          </p>
        </div>
      </div>

      {actionError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span>{actionError}</span>
          <button
            onClick={() => setActionError(null)}
            className="text-rose-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Fraktions-Strike-Stand (5/5 Übersicht) */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Fraktions-Kontostand (max. {MAX_STRIKES}/{MAX_STRIKES})
            </h2>
            <p className="text-[11px] text-slate-400">
              Klicke auf eine Fraktion, um ihre Strikes zu filtern.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={onlyWithStrikes}
              onChange={(e) => setOnlyWithStrikes(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
            />
            Nur Fraktionen mit aktiven Strikes
          </label>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Lade Strike-Daten...
          </div>
        ) : overviewFactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-6 text-center text-xs text-slate-400">
            {onlyWithStrikes
              ? "Aktuell hat keine Fraktion aktive Strikes (0/5)."
              : "Keine Fraktionen vorhanden."}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {overviewFactions.map((f) => {
              const isSelected = selectedFactionId === f.id;
              const isMax = f.activeCount >= MAX_STRIKES;
              const isHigh = f.activeCount >= 3 && !isMax;
              return (
                <div
                  key={f.id}
                  onClick={() =>
                    setSelectedFactionId((prev) =>
                      prev === f.id ? "all" : f.id
                    )
                  }
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    isSelected
                      ? "border-amber-500/50 bg-amber-500/10"
                      : isMax
                        ? "border-rose-500/40 bg-rose-950/20 hover:border-rose-500/60"
                        : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/20"
                        style={{ backgroundColor: f.color_hex }}
                      />
                      <span className="truncate text-xs font-semibold text-white">
                        {f.name}
                      </span>
                      <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {f.short_code}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        isMax
                          ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
                          : isHigh
                            ? "bg-amber-500/20 text-amber-300"
                            : f.activeCount > 0
                              ? "bg-yellow-500/15 text-yellow-300"
                              : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {f.activeCount} / {MAX_STRIKES}
                    </span>
                  </div>

                  {/* 5-Segment Strike Bar */}
                  <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                    {Array.from({ length: MAX_STRIKES }).map((_, idx) => {
                      const filled = idx < f.activeCount;
                      return (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full transition-all ${
                            filled
                              ? isMax
                                ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]"
                                : isHigh
                                  ? "bg-amber-500"
                                  : "bg-yellow-400"
                              : "bg-slate-800"
                          }`}
                        />
                      );
                    })}
                  </div>

                  {isMax && (
                    <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-rose-300">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      Maximale Strike-Anzahl erreicht – Eskalation erforderlich!
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Filterbar & Strike-Historie */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nach Fraktion, Begründung, Sanktion oder Teamler suchen..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
              {(
                [
                  { id: "all", label: "Alle" },
                  { id: "active", label: "Aktiv" },
                  { id: "expired", label: "Abgelaufen" },
                  { id: "revoked", label: "Aufgehoben" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    statusFilter === tab.id
                      ? "bg-amber-600 text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex items-center">
              <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
              <select
                value={selectedFactionId}
                onChange={(e) => setSelectedFactionId(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950/70 py-2 pr-3 pl-8 text-xs text-slate-200 focus:border-amber-500/60 focus:outline-none"
              >
                <option value="all">Alle Fraktionen</option>
                {factions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({activeCountByFaction.get(f.id) ?? 0}/{MAX_STRIKES})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Strike List */}
        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Lade Einträge...
          </div>
        ) : filteredStrikes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-xs text-slate-400">
            Keine Strikes passend zu den aktuellen Filtern gefunden.
          </div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {filteredStrikes.map((strike) => {
                const status = getStrikeStatus(strike, nowMs);
                const factionActive =
                  activeCountByFaction.get(strike.faction_id) ?? 0;

                return (
                  <motion.div
                    key={strike.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className={`rounded-xl border p-4 transition ${
                      status === "active"
                        ? "border-slate-800 bg-slate-950/60"
                        : "border-slate-800/60 bg-slate-950/30 opacity-80"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1 space-y-2">
                        {/* Top Meta */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: strike.faction.color_hex }}
                          />
                          <span className="text-sm font-semibold text-white">
                            {strike.faction.name}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                            {strike.faction.short_code}
                          </span>
                          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                            Stand: {factionActive}/{MAX_STRIKES}
                          </span>

                          {status === "active" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30">
                              <AlertTriangle className="h-3 w-3" />
                              Aktiv · {formatRemainingTime(strike.expires_at, nowMs)}
                            </span>
                          )}
                          {status === "expired" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                              <Clock className="h-3 w-3" />
                              Abgelaufen
                            </span>
                          )}
                          {status === "revoked" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                              <CheckCircle2 className="h-3 w-3" />
                              Aufgehoben
                            </span>
                          )}
                        </div>

                        {/* Reason */}
                        <p className="text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
                          {strike.reason}
                        </p>

                        {/* Penalty */}
                        {strike.penalty_text && (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200">
                            <Gavel className="h-3 w-3 shrink-0" />
                            <span>
                              <strong>Zusatzsanktion:</strong>{" "}
                              {strike.penalty_text}
                            </span>
                          </div>
                        )}

                        {/* Revoke Info */}
                        {status === "revoked" && strike.revoked_at && (
                          <p className="text-[11px] text-emerald-300/90">
                            Aufgehoben am {formatDateTime(strike.revoked_at)}
                            {strike.revoked_by
                              ? ` von ${strike.revoked_by.display_name}`
                              : ""}
                            {strike.revoke_reason
                              ? ` — Grund: ${strike.revoke_reason}`
                              : ""}
                          </p>
                        )}

                        {/* Footer Meta */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-400">
                          <span>
                            Ausgestellt:{" "}
                            <strong className="text-slate-300">
                              {formatDateTime(strike.issued_at)}
                            </strong>{" "}
                            von {strike.created_by.display_name}
                          </span>
                          <span>
                            Ablauf (+2 Monate):{" "}
                            <strong className="text-slate-300">
                              {formatDateShort(strike.expires_at)}
                            </strong>
                          </span>
                          {strike.evidence_url && (
                            <a
                              href={strike.evidence_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                            >
                              Beweis ansehen
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {status !== "revoked" ? (
                          <button
                            onClick={() => {
                              setRevokeTarget(strike);
                              setRevokeReason("");
                            }}
                            title="Strike vorzeitig aufheben"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300"
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            Aufheben
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRestore(strike)}
                            title="Strike wiederherstellen"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-300"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reaktivieren
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(strike)}
                          title="Strike endgültig löschen"
                          className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Create Strike Modal */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Fraktions-Strike vergeben
                </h3>
                <button
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4">
                {modalError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {modalError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fraktion *
                  </label>
                  <select
                    value={factionId}
                    onChange={(e) => setFactionId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  >
                    {factions.map((f) => {
                      const count = activeCountByFaction.get(f.id) ?? 0;
                      return (
                        <option key={f.id} value={f.id}>
                          {f.name} [{f.short_code}] — {count}/{MAX_STRIKES}{" "}
                          Strikes
                        </option>
                      );
                    })}
                  </select>
                  {selectedFactionActiveCount >= MAX_STRIKES && (
                    <p className="mt-1.5 text-[11px] font-medium text-rose-400">
                      Hinweis: Diese Fraktion hat bereits {MAX_STRIKES}/
                      {MAX_STRIKES} aktive Strikes. Ein neuer aktiver Strike ist
                      nicht möglich.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Begründung / Regelverstoß *
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                    minLength={3}
                    rows={3}
                    placeholder="Beschreibe den Vorfall bzw. Verstoß..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Zusatzsanktion (optional)
                    </label>
                    <input
                      type="text"
                      value={penaltyText}
                      onChange={(e) => setPenaltyText(e.target.value)}
                      placeholder="z. B. 500.000$ Strafe"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Beweis-Link (optional)
                    </label>
                    <input
                      type="url"
                      value={evidenceUrl}
                      onChange={(e) => setEvidenceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Ausstellungsdatum (optional, Standard: Jetzt)
                  </label>
                  <input
                    type="datetime-local"
                    value={customIssuedAt}
                    onChange={(e) => setCustomIssuedAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                  {previewExpiresAt && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      Automatischer Ablauf (+2 Monate):{" "}
                      <span className="font-semibold text-amber-300">
                        {previewExpiresAt.toLocaleDateString("de-DE", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </span>
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
                    <input
                      type="checkbox"
                      checked={createAppointment}
                      onChange={(e) => setCreateAppointment(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-amber-500"
                    />
                    <CalendarPlus className="h-3.5 w-3.5 text-amber-400" />
                    Klärungsgespräch im globalen Terminkalender anlegen
                  </label>
                  {createAppointment && (
                    <input
                      type="datetime-local"
                      value={appointmentAt}
                      onChange={(e) => setAppointmentAt(e.target.value)}
                      required
                      className="mt-2.5 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                  >
                    {submitting && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Strike speichern
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Revoke Strike Modal */}
      <AnimatePresence>
        {revokeTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Strike aufheben
                </h3>
                <button
                  onClick={() => setRevokeTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mb-4 text-xs text-slate-400">
                Der Strike für{" "}
                <strong className="text-white">
                  {revokeTarget.faction.name}
                </strong>{" "}
                wird vorzeitig aufgehoben und zählt nicht mehr zum 5/5-Limit.
              </p>

              <form onSubmit={handleRevokeConfirm} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Aufhebungsgrund (optional)
                  </label>
                  <input
                    type="text"
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    placeholder="z. B. Nach Klärungsgespräch zurückgezogen"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={revoking}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {revoking && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Strike aufheben
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
