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
  Receipt,
  Clock,
  Copy,
  Check,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type {
  FactionEntryItem,
  FactionItem,
  FactionLeaderEntry,
  FactionType,
} from "@/types/app";

const ENTRY_CATEGORY_PRESETS = [
  "Frauen Slots",
  "Fraktionslager",
  "Leaderfahrzeug",
  "Sonstiges",
  "Eigene Kategorie",
] as const;

interface DraftEntryRow {
  category: string;
  customCategory: string;
  description: string;
  amount: string;
}

function formatMoney(val: number): string {
  return (
    new Intl.NumberFormat("de-DE", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val || 0) + " $"
  );
}

function normalizeLeader(entry: FactionLeaderEntry | string): FactionLeaderEntry {
  if (typeof entry === "string") {
    return { name: entry, rank: "Rang 12" };
  }
  return { name: entry.name ?? "", rank: entry.rank || "Rang 12" };
}

type TabFilter = "ALL" | FactionType | "ARCHIVE" | "ENTRIES";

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
  const [entries, setEntries] = useState<FactionEntryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabFilter>("ALL");
  const [entriesFactionFilter, setEntriesFactionFilter] = useState("ALL");
  const [entriesCategoryFilter, setEntriesCategoryFilter] = useState("ALL");
  const [error, setError] = useState<string | null>(null);

  // Entry Modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryFactionId, setEntryFactionId] = useState("");
  const [entryRows, setEntryRows] = useState<DraftEntryRow[]>([
    {
      category: "Frauen Slots",
      customCategory: "",
      description: "",
      amount: "",
    },
  ]);
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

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
    const [fRes, eRes] = await Promise.all([
      fetch("/api/factions", { cache: "no-store" }),
      fetch("/api/factions/entries", { cache: "no-store" }),
    ]);
    if (fRes.ok) {
      const data = await fRes.json();
      setFactions(data.factions);
    }
    if (eRes.ok) {
      const eData = await eRes.json();
      setEntries(eData.entries);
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
      setEntries((prev) => prev.filter((e) => e.faction_id !== id));
    };

    const onEntryCreated = (entry: FactionEntryItem) => {
      setEntries((prev) => {
        if (prev.some((e) => e.id === entry.id)) return prev;
        return [entry, ...prev];
      });
    };

    const onEntryDeleted = ({ id }: { id: string }) => {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    };

    socket.on("faction:created", onCreated);
    socket.on("faction:updated", onUpdated);
    socket.on("faction:deleted", onDeleted);
    socket.on("faction_entry:created", onEntryCreated);
    socket.on("faction_entry:deleted", onEntryDeleted);

    return () => {
      socket.off("faction:created", onCreated);
      socket.off("faction:updated", onUpdated);
      socket.off("faction:deleted", onDeleted);
      socket.off("faction_entry:created", onEntryCreated);
      socket.off("faction_entry:deleted", onEntryDeleted);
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

  const openEntryModal = (preselectedFactionId?: string) => {
    const defaultFactionId =
      preselectedFactionId ||
      (entriesFactionFilter !== "ALL" ? entriesFactionFilter : "") ||
      factions.find((f) => f.is_active)?.id ||
      factions[0]?.id ||
      "";
    setEntryFactionId(defaultFactionId);
    setEntryRows([
      {
        category: "Frauen Slots",
        customCategory: "",
        description: "",
        amount: "",
      },
    ]);
    setEntryError(null);
    setEntryModalOpen(true);
  };

  const handleSaveEntries = async (e: React.FormEvent) => {
    e.preventDefault();
    setEntryError(null);

    if (!entryFactionId) {
      setEntryError("Bitte eine Fraktion auswählen.");
      return;
    }

    const prepared = [];
    for (const row of entryRows) {
      const cat =
        row.category === "Eigene Kategorie"
          ? row.customCategory.trim()
          : row.category.trim();
      if (!cat) {
        setEntryError("Bitte bei jedem Eintrag eine Kategorie angeben.");
        return;
      }
      const parsedAmount = row.amount.trim()
        ? Number(row.amount.replace(/\./g, "").replace(",", "."))
        : 0;
      if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
        setEntryError("Bitte eine gültige Summe (ab 0) eingeben.");
        return;
      }
      prepared.push({
        category: cat,
        description: row.description.trim() || null,
        amount: parsedAmount,
      });
    }

    setEntrySubmitting(true);
    try {
      const res = await fetch("/api/factions/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_id: entryFactionId,
          entries: prepared,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEntryError(data.error || "Einträge konnten nicht gespeichert werden.");
        return;
      }
      setEntryModalOpen(false);
    } catch {
      setEntryError("Netzwerkfehler.");
    } finally {
      setEntrySubmitting(false);
    }
  };

  const handleDeleteEntry = async (entry: FactionEntryItem) => {
    if (
      !window.confirm(
        `Eintrag „${entry.category}“ (${formatMoney(entry.amount)}) für „${entry.faction.name}“ wirklich löschen?`
      )
    )
      return;
    const res = await fetch(`/api/factions/entries/${entry.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Eintrag konnte nicht gelöscht werden.");
    }
  };

  const entryCountByFaction = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.faction_id, (map.get(e.faction_id) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const distinctEntryCategories = useMemo(() => {
    const set = new Set<string>([
      "Frauen Slots",
      "Fraktionslager",
      "Leaderfahrzeug",
      "Sonstiges",
    ]);
    for (const e of entries) set.add(e.category);
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (entriesFactionFilter !== "ALL" && e.faction_id !== entriesFactionFilter)
        return false;
      if (
        entriesCategoryFilter !== "ALL" &&
        e.category !== entriesCategoryFilter
      )
        return false;
      if (!q) return true;
      return (
        e.faction.name.toLowerCase().includes(q) ||
        e.faction.short_code.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.description ?? "").toLowerCase().includes(q) ||
        e.created_by.display_name.toLowerCase().includes(q)
      );
    });
  }, [entries, entriesFactionFilter, entriesCategoryFilter, search]);

  const filteredEntriesSum = useMemo(
    () => filteredEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
    [filteredEntries]
  );

  const [copiedShortCodes, setCopiedShortCodes] = useState(false);

  const handleCopyShortCodes = async () => {
    const activeFactions = factions.filter((f) => f.is_active);
    const stateFactions = activeFactions.filter(
      (f) => f.faction_type === "STATE"
    );
    const badFactions = activeFactions.filter((f) => f.faction_type === "BAD");
    const neutralFactions = activeFactions.filter(
      (f) => f.faction_type === "NEUTRAL"
    );

    const sections: string[] = [];

    if (stateFactions.length > 0) {
      sections.push(
        [
          "**Staats-Fraktionen**",
          "",
          ...stateFactions.map(
            (f) => `Name: **${f.name}** - Kürzel: **${f.short_code}**`
          ),
        ].join("\n")
      );
    }

    if (badFactions.length > 0) {
      sections.push(
        [
          "**Bad-Fraktionen**",
          "",
          ...badFactions.map(
            (f) => `Name: **${f.name}** - Kürzel: **${f.short_code}**`
          ),
        ].join("\n")
      );
    }

    if (neutralFactions.length > 0) {
      sections.push(
        [
          "**Neutrale Fraktionen**",
          "",
          ...neutralFactions.map(
            (f) => `Name: **${f.name}** - Kürzel: **${f.short_code}**`
          ),
        ].join("\n")
      );
    }

    const text = [...sections, "@everyone"].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedShortCodes(true);
    setTimeout(() => setCopiedShortCodes(false), 2500);
  };

  const tabs: Array<{ key: TabFilter; label: string; count: number }> = [
    { key: "ALL", label: "Alle Fraktionen", count: counts.ALL },
    { key: "BAD", label: "Bad Fraktion", count: counts.BAD },
    { key: "NEUTRAL", label: "Neutrale Fraktion", count: counts.NEUTRAL },
    { key: "STATE", label: "Staatsfraktion", count: counts.STATE },
    { key: "ARCHIVE", label: "Archiv", count: counts.ARCHIVE },
    { key: "ENTRIES", label: "Einträge", count: entries.length },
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyShortCodes}
            disabled={counts.ALL === 0}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
              copiedShortCodes
                ? "border-emerald-500/40 bg-emerald-600/20 text-emerald-300"
                : "border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800"
            }`}
          >
            {copiedShortCodes ? (
              <>
                <Check className="h-4 w-4" />
                Kürzel kopiert!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Kürzel kopieren
              </>
            )}
          </button>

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
              {tab.key === "ENTRIES" && <Receipt className="h-3.5 w-3.5" />}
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

      {/* Content */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Fraktionen...
        </div>
      ) : activeTab === "ENTRIES" ? (
        <div className="space-y-4">
          {/* Entries Filter & Action Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={entriesFactionFilter}
                onChange={(e) => setEntriesFactionFilter(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">Alle Fraktionen</option>
                {factions.map((f) => (
                  <option key={f.id} value={f.id}>
                    [{f.short_code}] {f.name}
                  </option>
                ))}
              </select>

              <select
                value={entriesCategoryFilter}
                onChange={(e) => setEntriesCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="ALL">Alle Kategorien</option>
                {distinctEntryCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2 text-xs">
                <span className="text-slate-400">
                  Einträge:{" "}
                  <strong className="text-white">
                    {filteredEntries.length}
                  </strong>
                </span>
                <span className="text-slate-700">•</span>
                <span className="text-slate-400">
                  Gesamtsumme:{" "}
                  <strong className="text-emerald-400">
                    {formatMoney(filteredEntriesSum)}
                  </strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={factions.length === 0}
              onClick={() => openEntryModal()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Eintrag hinzufügen
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
              <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-600" />
              Noch keine Einträge für diese Auswahl vorhanden.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Fraktion</th>
                    <th className="px-4 py-3">Kategorie</th>
                    <th className="px-4 py-3">Beschreibung / Details</th>
                    <th className="px-4 py-3 text-right">Summe</th>
                    <th className="px-4 py-3">Protokolliert von</th>
                    <th className="px-4 py-3">Datum</th>
                    <th className="px-4 py-3 text-right">Aktion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="transition hover:bg-slate-800/35"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            style={{ backgroundColor: entry.faction.color_hex }}
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                          />
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-200">
                            {entry.faction.short_code}
                          </span>
                          <span className="font-medium text-white">
                            {entry.faction.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full border border-blue-500/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
                          {entry.category}
                        </span>
                      </td>
                      <td className="max-w-[260px] px-4 py-3 text-slate-300">
                        {entry.description || (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-400">
                        {formatMoney(entry.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <img
                            src={
                              entry.created_by.avatar_url ||
                              "/default-avatar.svg"
                            }
                            alt={entry.created_by.display_name}
                            className="h-5 w-5 rounded-full object-cover"
                          />
                          <span className="text-slate-200">
                            {entry.created_by.display_name}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-500" />
                          {new Date(entry.created_at).toLocaleString("de-DE", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry)}
                          title="Eintrag löschen"
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
                        type="button"
                        onClick={() => {
                          setEntriesFactionFilter(item.id);
                          setActiveTab("ENTRIES");
                        }}
                        title="Einträge dieser Fraktion ansehen"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
                      >
                        <Receipt className="h-3 w-3 text-blue-400" />
                        <span>{entryCountByFaction.get(item.id) ?? 0}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEntryModal(item.id)}
                        title="Neuen Eintrag hinzufügen (Frauen Slots, Lager, Leaderfahrzeug...)"
                        className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>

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
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleLogoUpload(e.dataTransfer.files?.[0]);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-300 transition hover:border-blue-500/60 hover:bg-slate-900"
                    >
                      {uploadingLogo ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                          <span>Logo wird hochgeladen...</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="h-4 w-4 text-blue-400" />
                          <span>
                            Logo hierher ziehen oder hochladen (PNG, JPEG, WebP)
                          </span>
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

      {/* Faction Entries Modal */}
      <AnimatePresence>
        {entryModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      Fraktions-Einträge hinzufügen
                    </h3>
                    <p className="text-xs text-slate-400">
                      Einkäufe & Beiträge (Frauen Slots, Fraktionslager,
                      Leaderfahrzeug etc.) werden automatisch mit Summe &
                      Ersteller protokolliert
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {entryError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
                  {entryError}
                </div>
              )}

              <form onSubmit={handleSaveEntries} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fraktion *
                  </label>
                  <select
                    value={entryFactionId}
                    onChange={(e) => setEntryFactionId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Fraktion wählen...</option>
                    {factions.map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.short_code}] {f.name}
                        {!f.is_active ? " (Archiv)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Einträge ({entryRows.length})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEntryRows((prev) => [
                          ...prev,
                          {
                            category: "Frauen Slots",
                            customCategory: "",
                            description: "",
                            amount: "",
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Weiteren Eintrag hinzufügen
                    </button>
                  </div>

                  {entryRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Eintrag #{idx + 1}
                        </span>
                        {entryRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEntryRows((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-lg p-1 text-slate-500 hover:bg-red-500/15 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">
                            Kategorie *
                          </label>
                          <select
                            value={row.category}
                            onChange={(e) =>
                              setEntryRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, category: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                          >
                            {ENTRY_CATEGORY_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">
                            Summe ($)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.amount}
                            onChange={(e) =>
                              setEntryRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, amount: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder="z. B. 500000"
                            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {row.category === "Eigene Kategorie" && (
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">
                            Eigene Kategorie-Bezeichnung *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={row.customCategory}
                            onChange={(e) =>
                              setEntryRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, customCategory: e.target.value }
                                    : r
                                )
                              )
                            }
                            placeholder="z. B. Helikopter-Landeplatz, Waffenkammer..."
                            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-1 block text-[11px] text-slate-400">
                          Beschreibung / Notiz (optional)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={row.description}
                          onChange={(e) =>
                            setEntryRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, description: e.target.value }
                                  : r
                              )
                            )
                          }
                          placeholder="z. B. 2x Frauen-Slot freigeschaltet / Lager Stufe 2"
                          className="min-h-[60px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={entrySubmitting}
                    onClick={() => setEntryModalOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={entrySubmitting}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {entrySubmitting
                      ? "Speichere..."
                      : entryRows.length > 1
                        ? `${entryRows.length} Einträge protokollieren`
                        : "Eintrag protokollieren"}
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
