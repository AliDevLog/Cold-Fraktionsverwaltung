"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Check,
  Copy,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Pencil,
  Search,
  Shield,
  ShieldCheck,
  Tent,
  Trash2,
  X,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { FactionProtectionItem } from "@/types/app";

const INFO_TEXT =
  "Camperschutz bedeutet der Camper darf von der Gegnerischen Partei nicht zerstört werden !";

function formatDateDE(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addWeeksToDateInput(weeks: number): string {
  const d = new Date();
  d.setDate(d.getDate() + weeks * 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dateInputToEndOfDayIso(dateStr: string): string | null {
  if (!dateStr.trim()) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 23, 59, 59, 999);
  return dt.toISOString();
}

function isProtectionActive(iso: string | null, nowMs: number): boolean {
  if (!iso) return false;
  return new Date(iso).getTime() > nowMs;
}

function formatRemainingDays(iso: string, nowMs: number): string {
  const diffMs = new Date(iso).getTime() - nowMs;
  if (diffMs <= 0) return "Abgelaufen";
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days === 1 ? "noch 1 Tag" : `noch ${days} Tage`;
}

export default function FactionProtectionPage() {
  const { user, socket } = useRealtime();
  const [factions, setFactions] = useState<FactionProtectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<
    "bad" | "protected" | "active" | "all"
  >("bad");
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Edit Modal
  const [editingFaction, setEditingFaction] =
    useState<FactionProtectionItem | null>(null);
  const [buildDate, setBuildDate] = useState("");
  const [buildWeeksInput, setBuildWeeksInput] = useState("");
  const [camperDate, setCamperDate] = useState("");
  const [camperWeeksInput, setCamperWeeksInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadFactions = useCallback(async () => {
    try {
      const res = await fetch("/api/protection", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setFactions(data.factions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFactions();
  }, [loadFactions]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = (updated: FactionProtectionItem) => {
      setFactions((prev) =>
        prev.map((f) => (f.id === updated.id ? updated : f))
      );
    };
    socket.on("protection:updated", onUpdated);
    return () => {
      socket.off("protection:updated", onUpdated);
    };
  }, [socket]);

  const badFactionsActive = useMemo(
    () =>
      factions.filter((f) => f.faction_type === "BAD" && f.is_active),
    [factions]
  );

  // Discord-Text nur für aktive Badfraktionen mit Dickschrift
  const discordExportText = useMemo(() => {
    const lines = badFactionsActive.map((f) => {
      const hasBuild = isProtectionActive(f.build_protection_until, nowMs);
      const hasCamper = isProtectionActive(f.camper_protection_until, nowMs);

      const parts: string[] = [];
      if (hasBuild && f.build_protection_until) {
        parts.push(
          `(**Aufbauschutz** bis zum ${formatDateDE(f.build_protection_until)})`
        );
      }
      if (hasCamper && f.camper_protection_until) {
        parts.push(
          `(**Camperschutz** bis zum ${formatDateDE(f.camper_protection_until)})`
        );
      }

      if (parts.length === 0) {
        return `**${f.name}** -`;
      }
      return `**${f.name}** - ${parts.join(" ")}`;
    });

    return [...lines, "", `**${INFO_TEXT}**`, "", "@everyone"].join("\n");
  }, [badFactionsActive, nowMs]);

  const handleCopyDiscord = async () => {
    try {
      await navigator.clipboard.writeText(discordExportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      const textarea = document.createElement("textarea");
      textarea.value = discordExportText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const filteredFactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return factions.filter((f) => {
      if (filterMode === "bad" && (f.faction_type !== "BAD" || !f.is_active)) {
        return false;
      }
      if (filterMode === "active" && !f.is_active) {
        return false;
      }
      if (filterMode === "protected") {
        const hasAny =
          isProtectionActive(f.build_protection_until, nowMs) ||
          isProtectionActive(f.camper_protection_until, nowMs);
        if (!hasAny) return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.short_code.toLowerCase().includes(q)
      );
    });
  }, [factions, filterMode, search, nowMs]);

  const stats = useMemo(() => {
    let buildCount = 0;
    let camperCount = 0;
    for (const f of badFactionsActive) {
      if (isProtectionActive(f.build_protection_until, nowMs)) buildCount++;
      if (isProtectionActive(f.camper_protection_until, nowMs)) camperCount++;
    }
    return {
      totalBad: badFactionsActive.length,
      buildCount,
      camperCount,
    };
  }, [badFactionsActive, nowMs]);

  const openEditModal = (faction: FactionProtectionItem) => {
    setEditingFaction(faction);
    setModalError(null);
    setBuildDate(
      isProtectionActive(faction.build_protection_until, nowMs)
        ? toDateInputValue(faction.build_protection_until)
        : ""
    );
    setCamperDate(
      isProtectionActive(faction.camper_protection_until, nowMs)
        ? toDateInputValue(faction.camper_protection_until)
        : ""
    );
    setBuildWeeksInput("");
    setCamperWeeksInput("");
  };

  const applyBuildWeeks = (weeksVal: string) => {
    setBuildWeeksInput(weeksVal);
    const num = parseInt(weeksVal, 10);
    if (!Number.isNaN(num) && num > 0 && num <= 52) {
      setBuildDate(addWeeksToDateInput(num));
    }
  };

  const applyCamperWeeks = (weeksVal: string) => {
    setCamperWeeksInput(weeksVal);
    const num = parseInt(weeksVal, 10);
    if (!Number.isNaN(num) && num > 0 && num <= 52) {
      setCamperDate(addWeeksToDateInput(num));
    }
  };

  const handleSaveProtection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaction) return;
    setSaving(true);
    setModalError(null);

    try {
      const res = await fetch("/api/protection", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_id: editingFaction.id,
          build_protection_until: dateInputToEndOfDayIso(buildDate),
          camper_protection_until: dateInputToEndOfDayIso(camperDate),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Speichern fehlgeschlagen.");
        return;
      }

      if (data.faction) {
        setFactions((prev) =>
          prev.map((f) => (f.id === data.faction.id ? data.faction : f))
        );
      }
      setEditingFaction(null);
    } catch {
      setModalError("Netzwerkfehler beim Speichern.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickClear = async (
    faction: FactionProtectionItem,
    type: "build" | "camper"
  ) => {
    try {
      const res = await fetch("/api/protection", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_id: faction.id,
          ...(type === "build"
            ? { build_protection_until: null }
            : { camper_protection_until: null }),
        }),
      });
      const data = await res.json();
      if (res.ok && data.faction) {
        setFactions((prev) =>
          prev.map((f) => (f.id === data.faction.id ? data.faction : f))
        );
      }
    } catch {
      // Ignore transient error
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              Fraktionsaufbauschutz
            </h1>
            <p className="text-xs text-slate-400">
              Aufbauschutz &amp; Camperschutz pro Fraktion verwalten und direkt
              für Discord kopieren.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowPreview((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            {showPreview ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            Discord-Vorschau
          </button>

          <button
            onClick={handleCopyDiscord}
            disabled={badFactionsActive.length === 0}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition disabled:opacity-50 ${
              copied
                ? "bg-emerald-600 shadow-emerald-900/25"
                : "bg-indigo-600 shadow-indigo-900/25 hover:bg-indigo-500"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Für Discord kopiert!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Für Discord kopieren (Badfraktionen)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Info Banner ganz oben über den Fraktionen */}
      <div className="flex items-center gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-5 py-4 text-sky-100 backdrop-blur-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
          <Info className="h-4 w-4" />
        </div>
        <p className="text-sm font-semibold">{INFO_TEXT}</p>
      </div>

      {/* Optionale Discord-Vorschau */}
      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl border border-indigo-500/30 bg-slate-950/80 p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-indigo-300 uppercase">
                  Discord-Zwischenablage Vorschau (nur Badfraktionen)
                </span>
                <span className="text-[11px] text-slate-400">
                  {badFactionsActive.length} aktive Badfraktionen
                </span>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/80 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
                {discordExportText}
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Aktive Badfraktionen
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{stats.totalBad}</p>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Mit Aufbauschutz
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            {stats.buildCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Mit Camperschutz
          </p>
          <p className="mt-1 text-2xl font-bold text-sky-400">
            {stats.camperCount}
          </p>
        </div>
      </div>

      {/* Filter & Fraktionsliste */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Fraktion suchen..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
            {(
              [
                { id: "bad", label: "Badfraktionen" },
                { id: "protected", label: "Mit Schutz" },
                { id: "active", label: "Alle aktiven" },
                { id: "all", label: "Alle" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  filterMode === tab.id
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Lade Fraktionen...
          </div>
        ) : filteredFactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center text-xs text-slate-400">
            Keine passenden Fraktionen gefunden.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredFactions.map((f) => {
              const hasBuild = isProtectionActive(
                f.build_protection_until,
                nowMs
              );
              const hasCamper = isProtectionActive(
                f.camper_protection_until,
                nowMs
              );

              return (
                <div
                  key={f.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition ${
                    hasBuild || hasCamper
                      ? "border-emerald-500/30 bg-slate-950/70"
                      : "border-slate-800 bg-slate-950/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/20"
                        style={{ backgroundColor: f.color_hex }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {f.name}
                          </span>
                          <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                            {f.short_code}
                          </span>
                          <span className="shrink-0 rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {f.faction_type}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => openEditModal(f)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-300"
                    >
                      <Pencil className="h-3 w-3" />
                      Bearbeiten
                    </button>
                  </div>

                  {/* Schutz-Badges */}
                  <div className="flex flex-wrap gap-2">
                    {hasBuild && f.build_protection_until ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200">
                        <Shield className="h-3.5 w-3.5 text-emerald-400" />
                        <span>
                          <strong>Aufbauschutz</strong> bis{" "}
                          {formatDateDE(f.build_protection_until)} (
                          {formatRemainingDays(f.build_protection_until, nowMs)})
                        </span>
                        <button
                          onClick={() => handleQuickClear(f, "build")}
                          title="Aufbauschutz entfernen"
                          className="ml-1 text-emerald-400/70 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-500">
                        <Shield className="h-3 w-3" />
                        Kein Aufbauschutz
                      </span>
                    )}

                    {hasCamper && f.camper_protection_until ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-200">
                        <Tent className="h-3.5 w-3.5 text-sky-400" />
                        <span>
                          <strong>Camperschutz</strong> bis{" "}
                          {formatDateDE(f.camper_protection_until)} (
                          {formatRemainingDays(
                            f.camper_protection_until,
                            nowMs
                          )}
                          )
                        </span>
                        <button
                          onClick={() => handleQuickClear(f, "camper")}
                          title="Camperschutz entfernen"
                          className="ml-1 text-sky-400/70 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-500">
                        <Tent className="h-3 w-3" />
                        Kein Camperschutz
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Protection Modal */}
      <AnimatePresence>
        {editingFaction && (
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
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: editingFaction.color_hex }}
                  />
                  <h3 className="text-base font-bold text-white">
                    Schutz bearbeiten: {editingFaction.name}
                  </h3>
                </div>
                <button
                  onClick={() => setEditingFaction(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProtection} className="space-y-5">
                {modalError && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {modalError}
                  </div>
                )}

                {/* Aufbauschutz */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Shield className="h-4 w-4" />
                      Aufbauschutz
                    </span>
                    {buildDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setBuildDate("");
                          setBuildWeeksInput("");
                        }}
                        className="text-[11px] text-rose-400 hover:text-rose-300"
                      >
                        Entfernen
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Wochen ab heute eintragen
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={52}
                          value={buildWeeksInput}
                          onChange={(e) => applyBuildWeeks(e.target.value)}
                          placeholder="z. B. 2"
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                        {[1, 2, 4].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => applyBuildWeeks(String(w))}
                            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-emerald-500/50 hover:text-white"
                          >
                            {w}W
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        Oder Datum bis wann
                      </label>
                      <input
                        type="date"
                        value={buildDate}
                        onChange={(e) => {
                          setBuildDate(e.target.value);
                          setBuildWeeksInput("");
                        }}
                        className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Camperschutz */}
                <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                      <Tent className="h-4 w-4" />
                      Camperschutz
                    </span>
                    {camperDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setCamperDate("");
                          setCamperWeeksInput("");
                        }}
                        className="text-[11px] text-rose-400 hover:text-rose-300"
                      >
                        Entfernen
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">
                        Wochen ab heute eintragen
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={52}
                          value={camperWeeksInput}
                          onChange={(e) => applyCamperWeeks(e.target.value)}
                          placeholder="z. B. 2"
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                        />
                        {[1, 2, 4].map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => applyCamperWeeks(String(w))}
                            className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-sky-500/50 hover:text-white"
                          >
                            {w}W
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        Oder Datum bis wann
                      </label>
                      <input
                        type="date"
                        value={camperDate}
                        onChange={(e) => {
                          setCamperDate(e.target.value);
                          setCamperWeeksInput("");
                        }}
                        className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingFaction(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {saving && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Speichern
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
