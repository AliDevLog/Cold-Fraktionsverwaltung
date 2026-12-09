"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  Flag,
  Radio,
  MapPin,
  Crown,
  Pencil,
  Trash2,
  X,
  Palette,
  Archive,
  ArchiveRestore,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type {
  FactionItem,
  FactionLeaderEntry,
  FactionType,
} from "@/types/app";

function normalizeLeader(entry: FactionLeaderEntry | string): FactionLeaderEntry {
  if (typeof entry === "string") {
    return { name: entry, rank: "Rang 12" };
  }
  return { name: entry.name ?? "", rank: entry.rank || "Rang 12" };
}

type TabFilter = "ALL" | FactionType | "ARCHIVE";

const FACTION_TYPE_META: Record<
  FactionType,
  { label: string; badgeClass: string }
> = {
  BAD: {
    label: "Bad Fraktion",
    badgeClass: "border-red-500/35 bg-red-500/15 text-red-300",
  },
  NEUTRAL: {
    label: "Neutrale Fraktion",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  },
  STATE: {
    label: "Staatsfraktion",
    badgeClass: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
};

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return { r: 59, g: 130, b: 246 };
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n) || 0));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

export default function FactionsPage() {
  const { socket } = useRealtime();
  const [factions, setFactions] = useState<FactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabFilter>("ALL");
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFaction, setEditingFaction] = useState<FactionItem | null>(
    null
  );
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [factionType, setFactionType] = useState<FactionType>("BAD");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [leaders, setLeaders] = useState<FactionLeaderEntry[]>([
    { name: "", rank: "Rang 12" },
  ]);
  const [colorHex, setColorHex] = useState("#3b82f6");
  const [colorId, setColorId] = useState("");
  const [radioFreq, setRadioFreq] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadFactions = useCallback(async () => {
    const res = await fetch("/api/factions", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setFactions(data.factions);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadFactions();
  }, [loadFactions]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: FactionItem) => {
      setFactions((prev) => {
        if (prev.some((f) => f.id === item.id)) return prev;
        return [...prev, item].sort((a, b) => a.name.localeCompare(b.name));
      });
    };

    const onUpdated = (item: FactionItem) => {
      setFactions((prev) =>
        prev
          .map((f) => (f.id === item.id ? item : f))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
    };

    const onDeleted = ({ id }: { id: string }) => {
      setFactions((prev) => prev.filter((f) => f.id !== id));
    };

    socket.on("faction:created", onCreated);
    socket.on("faction:updated", onUpdated);
    socket.on("faction:deleted", onDeleted);

    return () => {
      socket.off("faction:created", onCreated);
      socket.off("faction:updated", onUpdated);
      socket.off("faction:deleted", onDeleted);
    };
  }, [socket]);

  const resetModal = () => {
    setEditingFaction(null);
    setName("");
    setShortCode("");
    setFactionType(
      activeTab === "BAD" || activeTab === "NEUTRAL" || activeTab === "STATE"
        ? activeTab
        : "BAD"
    );
    setLogoUrl(null);
    setLeaders([{ name: "", rank: "Rang 12" }]);
    setColorHex("#3b82f6");
    setColorId("");
    setRadioFreq("");
    setLocation("");
    setModalError(null);
  };

  const openEditModal = (item: FactionItem) => {
    setEditingFaction(item);
    setName(item.name);
    setShortCode(item.short_code);
    setFactionType(item.faction_type || "BAD");
    setLogoUrl(item.logo_url ?? null);
    setLeaders(
      Array.isArray(item.leaders) && item.leaders.length > 0
        ? item.leaders.map(normalizeLeader)
        : [{ name: "", rank: "Rang 12" }]
    );
    setColorHex(item.color_hex || "#3b82f6");
    setColorId(item.color_id ?? "");
    setRadioFreq(item.radio_freq);
    setLocation(item.location);
    setModalError(null);
    setModalOpen(true);
  };

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setModalError("Das Logo darf maximal 5 MB groß sein.");
      return;
    }

    setModalError(null);
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/factions/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Logo-Upload fehlgeschlagen.");
      } else {
        setLogoUrl(data.url);
      }
    } catch {
      setModalError("Netzwerkfehler beim Logo-Upload.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const cleanedLeaders = leaders
      .map((l) => ({ name: l.name.trim(), rank: l.rank || "Rang 12" }))
      .filter((l) => l.name.length > 0);
    if (cleanedLeaders.length === 0) {
      setModalError("Bitte mindestens einen Leader eintragen.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingFaction
        ? `/api/factions/${editingFaction.id}`
        : "/api/factions";
      const method = editingFaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          short_code: shortCode,
          faction_type: factionType,
          logo_url: logoUrl,
          leaders: cleanedLeaders,
          color_hex: colorHex,
          color_id: colorId.trim() || null,
          radio_freq: radioFreq,
          location,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Fraktion konnte nicht gespeichert werden.");
        setSubmitting(false);
        return;
      }

      setModalOpen(false);
      resetModal();
    } catch {
      setModalError("Netzwerkfehler.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchive = async (item: FactionItem) => {
    setError(null);
    const res = await fetch(`/api/factions/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !item.is_active }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Status konnte nicht geändert werden.");
    }
  };

  const handleDelete = async (item: FactionItem) => {
    if (!window.confirm(`Fraktion „${item.name}“ wirklich löschen?`)) return;
    setError(null);
    const res = await fetch(`/api/factions/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const rgb = hexToRgb(colorHex);

  const counts = useMemo(() => {
    const active = factions.filter((f) => f.is_active);
    return {
      ALL: active.length,
      BAD: active.filter((f) => f.faction_type === "BAD").length,
      NEUTRAL: active.filter((f) => f.faction_type === "NEUTRAL").length,
      STATE: active.filter((f) => f.faction_type === "STATE").length,
      ARCHIVE: factions.filter((f) => !f.is_active).length,
    };
  }, [factions]);

  const filtered = factions.filter((f) => {
    const matchesTab =
      activeTab === "ARCHIVE"
        ? !f.is_active
        : activeTab === "ALL"
          ? f.is_active
          : f.is_active && f.faction_type === activeTab;

    const matchesSearch =
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.short_code.toLowerCase().includes(search.toLowerCase()) ||
      (f.color_id ?? "").includes(search) ||
      f.radio_freq.toLowerCase().includes(search.toLowerCase()) ||
      f.location.toLowerCase().includes(search.toLowerCase()) ||
      f.leaders.some((l) =>
        normalizeLeader(l).name.toLowerCase().includes(search.toLowerCase())
      );

    return matchesTab && matchesSearch;
  });

  const tabs: Array<{ key: TabFilter; label: string; count: number }> = [
    { key: "ALL", label: "Alle Fraktionen", count: counts.ALL },
    { key: "BAD", label: "Bad Fraktion", count: counts.BAD },
    { key: "NEUTRAL", label: "Neutrale Fraktion", count: counts.NEUTRAL },
    { key: "STATE", label: "Staatsfraktion", count: counts.STATE },
    { key: "ARCHIVE", label: "Archiv", count: counts.ARCHIVE },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Fraktionen ({counts.ALL} aktiv · {counts.ARCHIVE} im Archiv)
          </h2>
          <p className="text-xs text-slate-400">
            Fraktionen nach Kategorie verwalten, Logos hinterlegen & bei Bedarf
            archivieren
          </p>
        </div>

        <button
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Fraktion hinzufügen
        </button>
      </div>

      {/* Category & Archive Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? tab.key === "ARCHIVE"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-blue-500/40 bg-blue-600/20 text-blue-300"
                  : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {tab.key === "ARCHIVE" && <Archive className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
              <span className="rounded-md bg-slate-950/70 px-1.5 py-0.5 text-[10px]">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nach Fraktionsname, Kürzel, Leader, Funk oder Ort suchen..."
          className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Factions Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Fraktionen...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <Flag className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          {activeTab === "ARCHIVE"
            ? "Keine deaktivierten Fraktionen im Archiv."
            : "Keine Fraktionen in dieser Kategorie."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const cardRgb = hexToRgb(item.color_hex);
            const typeMeta =
              FACTION_TYPE_META[item.faction_type] ?? FACTION_TYPE_META.BAD;

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  borderColor: `rgba(${cardRgb.r}, ${cardRgb.g}, ${cardRgb.b}, 0.45)`,
                }}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-slate-900/65 backdrop-blur-sm ${
                  !item.is_active ? "opacity-80" : ""
                }`}
              >
                {/* Color Top Bar */}
                <div
                  style={{ backgroundColor: item.color_hex }}
                  className="h-2 w-full"
                />

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {item.logo_url && (
                          <img
                            src={item.logo_url}
                            alt={item.name}
                            className="h-11 w-11 shrink-0 rounded-xl border border-slate-700 bg-slate-950 object-contain p-0.5"
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              style={{
                                backgroundColor: `rgba(${cardRgb.r}, ${cardRgb.g}, ${cardRgb.b}, 0.2)`,
                                color: item.color_hex,
                                borderColor: `rgba(${cardRgb.r}, ${cardRgb.g}, ${cardRgb.b}, 0.45)`,
                              }}
                              className="rounded-lg border px-2 py-0.5 font-mono text-xs font-bold"
                            >
                              {item.short_code}
                            </span>
                            <h3 className="text-base font-bold text-white">
                              {item.name}
                            </h3>
                          </div>
                          <div className="mt-1.5">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                            >
                              {typeMeta.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        title={`Farb-ID: ${item.color_hex} · RGB(${cardRgb.r}, ${cardRgb.g}, ${cardRgb.b})`}
                        style={{ backgroundColor: item.color_hex }}
                        className="h-5 w-5 shrink-0 rounded-full border border-white/25 shadow"
                      />
                    </div>

                    {/* Leaders */}
                    <div className="mt-4">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <Crown className="h-3.5 w-3.5 text-amber-400" />
                        Leader ({item.leaders?.length ?? 0})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(item.leaders ?? []).map((rawLeader, idx) => {
                          const leader = normalizeLeader(rawLeader);
                          return (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950/70 px-2.5 py-0.5 text-xs font-medium text-slate-200"
                            >
                              <span>{leader.name}</span>
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                {leader.rank}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Funk & Ort */}
                    <div className="mt-4 space-y-2 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3 text-xs">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Radio className="h-4 w-4 shrink-0 text-blue-400" />
                        <span>
                          <strong className="text-slate-200">Funk:</strong>{" "}
                          {item.radio_freq}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-300">
                        <MapPin className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span>
                          <strong className="text-slate-200">Ort:</strong>{" "}
                          {item.location}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/70 pt-3 text-[11px] text-slate-400">
                    <span className="font-mono">
                      {item.color_id ? `Farb-ID: ${item.color_id} · ` : ""}
                      RGB({cardRgb.r}, {cardRgb.g}, {cardRgb.b})
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleArchive(item)}
                        title={
                          item.is_active
                            ? "Deaktivieren (ins Archiv)"
                            : "Wieder aktivieren"
                        }
                        className={`rounded-lg border p-1.5 transition ${
                          item.is_active
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                            : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                        }`}
                      >
                        {item.is_active ? (
                          <Archive className="h-3.5 w-3.5" />
                        ) : (
                          <ArchiveRestore className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        onClick={() => openEditModal(item)}
                        title="Fraktion bearbeiten"
                        className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        onClick={() => handleDelete(item)}
                        title="Fraktion löschen"
                        className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal: Fraktion hinzufügen / bearbeiten */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => !submitting && setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {editingFaction
                      ? "Fraktion bearbeiten"
                      : "Fraktion hinzufügen"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Kategorie, Stammdaten, Leader, RGB/Farb-ID & optionales Logo
                  </p>
                </div>
                <button
                  onClick={() => !submitting && setModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {modalError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {modalError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                {/* Fraktionsart */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Fraktionsart *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["BAD", "NEUTRAL", "STATE"] as FactionType[]).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setFactionType(type)}
                          className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                            factionType === type
                              ? FACTION_TYPE_META[type].badgeClass
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          {FACTION_TYPE_META[type].label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Fraktionsname *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="z. B. Los Santos Vagos"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Kürzel *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={1}
                      maxLength={24}
                      value={shortCode}
                      onChange={(e) => setShortCode(e.target.value)}
                      placeholder="z. B. LSV"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Fraktionslogo (Optional) */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fraktionslogo (Optional)
                  </label>
                  {logoUrl ? (
                    <div className="flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/10 p-2.5">
                      <img
                        src={logoUrl}
                        alt="Logo Vorschau"
                        className="h-12 w-12 rounded-lg bg-slate-950 object-contain p-0.5"
                      />
                      <button
                        type="button"
                        onClick={() => setLogoUrl(null)}
                        className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-300 transition hover:border-blue-500/60">
                      {uploadingLogo ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                          <span>Logo wird hochgeladen...</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="h-4 w-4 text-blue-400" />
                          <span>Logo hochladen (PNG, JPEG, WebP)</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingLogo}
                        onChange={(e) => {
                          handleLogoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Dynamische Leader-Liste mit + Leader */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Leader *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setLeaders((prev) => [
                          ...prev,
                          { name: "", rank: "Rang 12" },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-500/25"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Leader
                    </button>
                  </div>

                  <div className="space-y-2">
                    {leaders.map((leader, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input
                          type="text"
                          required={idx === 0}
                          value={leader.name}
                          onChange={(e) =>
                            setLeaders((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, name: e.target.value } : l
                              )
                            )
                          }
                          placeholder={`Leader ${idx + 1} (Name)`}
                          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                        />
                        <select
                          value={leader.rank}
                          onChange={(e) =>
                            setLeaders((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, rank: e.target.value } : l
                              )
                            )
                          }
                          className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-semibold text-amber-300 focus:border-blue-500 focus:outline-none"
                        >
                          <option value="Rang 10">Rang 10</option>
                          <option value="Rang 11">Rang 11</option>
                          <option value="Rang 12">Rang 12</option>
                        </select>
                        {leaders.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLeaders((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 text-slate-400 hover:text-red-400"
                            title="Entfernen"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* RGB Color Picker + Farben-ID */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <Palette className="h-3.5 w-3.5 text-blue-400" />
                      Fraktionsfarbe (RGB Color Picker & Farben-ID)
                    </label>
                    <span className="font-mono text-xs text-slate-400">
                      rgb({rgb.r}, {rgb.g}, {rgb.b})
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      className="h-10 w-14 cursor-pointer rounded-lg border border-slate-700 bg-transparent p-0.5"
                    />

                    <div className="grid flex-1 grid-cols-3 gap-2">
                      <div>
                        <span className="mb-0.5 block text-[10px] text-red-400">
                          R
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={rgb.r}
                          onChange={(e) =>
                            setColorHex(
                              rgbToHex(Number(e.target.value), rgb.g, rgb.b)
                            )
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <span className="mb-0.5 block text-[10px] text-emerald-400">
                          G
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={rgb.g}
                          onChange={(e) =>
                            setColorHex(
                              rgbToHex(rgb.r, Number(e.target.value), rgb.b)
                            )
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <span className="mb-0.5 block text-[10px] text-blue-400">
                          B
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={rgb.b}
                          onChange={(e) =>
                            setColorHex(
                              rgbToHex(rgb.r, rgb.g, Number(e.target.value))
                            )
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Farben-ID (Zahl, Optional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={colorId}
                      onChange={(e) => setColorId(e.target.value)}
                      placeholder="z. B. 42"
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Fraktionsfunk *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={1}
                      maxLength={64}
                      value={radioFreq}
                      onChange={(e) => setRadioFreq(e.target.value)}
                      placeholder="z. B. 104.5 MHz"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Fraktionsort *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={1}
                      maxLength={180}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="z. B. Rancho / Jameston St"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    {submitting
                      ? "Speichere..."
                      : editingFaction
                        ? "Änderungen speichern"
                        : "Fraktion speichern"}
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
