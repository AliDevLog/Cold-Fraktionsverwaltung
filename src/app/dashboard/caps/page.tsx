"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Gauge,
  Search,
  Check,
  Info,
  Pencil,
  X,
  BarChart3,
  TrendingUp,
  Users,
  Shield,
  Download,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type {
  CapCategory,
  CapCategoryConfigItem,
  CapsTabKey,
  CreditFactionRef,
  FactionCapEntry,
  FactionItem,
  FactionMatrixCapEntry,
} from "@/types/app";

const DEFAULT_BAD_CAPS: Record<CapCategory, number> = {
  HEIST: 15,
  CONVOY: 12,
  FIB: 15,
};

const FALLBACK_CONFIGS: Record<CapsTabKey, CapCategoryConfigItem> = {
  HEIST: {
    key: "HEIST",
    tab_label: "Juwelier / Staatsbank / Camper / HL",
    title: "Juwelier, Staatsbank, Camper, Human Labs",
    description: "Faktor-Berechnung für Überfälle & Heists",
    state_label: "LSPD/FIB",
  },
  CONVOY: {
    key: "CONVOY",
    tab_label: "Mini Waffenkonvoi",
    title: "Mini Waffenkonvoi",
    description: "Faktor-Berechnung für Mini Waffenkonvois",
    state_label: "LSPD/FIB",
  },
  FIB: {
    key: "FIB",
    tab_label: "Camper, Human Labs (FIB)",
    title: "Camper, Human Labs (FIB)",
    description: "Faktor-Berechnung speziell für FIB-Einsätze",
    state_label: "FIB",
  },
  MATRIX: {
    key: "MATRIX",
    tab_label: "Badfraktion vs Badfraktion Camper",
    title: "Badfraktion vs Badfraktion Camper — Fraktions Caps",
    description: "Jedes Cap wird ohne Frau berechnet",
    state_label: "Cap",
  },
};

export default function CapsPage() {
  const { socket } = useRealtime();
  const [activeTab, setActiveTab] = useState<CapsTabKey>("HEIST");
  const [badFactions, setBadFactions] = useState<CreditFactionRef[]>([]);
  const [caps, setCaps] = useState<FactionCapEntry[]>([]);
  const [matrixCaps, setMatrixCaps] = useState<FactionMatrixCapEntry[]>([]);
  const [categoryConfigs, setCategoryConfigs] = useState<
    Record<CapsTabKey, CapCategoryConfigItem>
  >(FALLBACK_CONFIGS);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Local draft inputs
  const [factorDrafts, setFactorDrafts] = useState<Record<string, string>>({});
  const [badCapDrafts, setBadCapDrafts] = useState<Record<string, string>>({});
  const [matrixDrafts, setMatrixDrafts] = useState<Record<string, string>>({});

  // Category Edit Modal
  const [editCatOpen, setEditCatOpen] = useState(false);
  const [catTabLabel, setCatTabLabel] = useState("");
  const [catTitle, setCatTitle] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catStateLabel, setCatStateLabel] = useState("");
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  const loadCaps = useCallback(async () => {
    const res = await fetch("/api/caps", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setBadFactions(data.badFactions);
      setCaps(data.caps);
      setMatrixCaps(data.matrixCaps);
      if (Array.isArray(data.categoryConfigs)) {
        const next = { ...FALLBACK_CONFIGS };
        for (const cfg of data.categoryConfigs as CapCategoryConfigItem[]) {
          next[cfg.key] = cfg;
        }
        setCategoryConfigs(next);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCaps();
  }, [loadCaps]);

  useEffect(() => {
    if (!socket) return;

    const onCapUpdated = (cap: FactionCapEntry) => {
      setCaps((prev) => {
        const exists = prev.some(
          (c) => c.category === cap.category && c.faction_id === cap.faction_id
        );
        if (exists) {
          return prev.map((c) =>
            c.category === cap.category && c.faction_id === cap.faction_id
              ? cap
              : c
          );
        }
        return [...prev, cap];
      });
    };

    const onMatrixUpdated = (entry: FactionMatrixCapEntry) => {
      setMatrixCaps((prev) => {
        const exists = prev.some(
          (m) =>
            m.row_faction_id === entry.row_faction_id &&
            m.col_faction_id === entry.col_faction_id
        );
        if (exists) {
          return prev.map((m) =>
            m.row_faction_id === entry.row_faction_id &&
            m.col_faction_id === entry.col_faction_id
              ? entry
              : m
          );
        }
        return [...prev, entry];
      });
    };

    const onCategoryUpdated = (cfg: CapCategoryConfigItem) => {
      setCategoryConfigs((prev) => ({
        ...prev,
        [cfg.key]: cfg,
      }));
    };

    const onFactionCreatedOrUpdated = (f: FactionItem) => {
      setBadFactions((prev) => {
        const without = prev.filter((x) => x.id !== f.id);
        if (f.faction_type === "BAD" && f.is_active) {
          return [
            ...without,
            {
              id: f.id,
              name: f.name,
              short_code: f.short_code,
              color_hex: f.color_hex,
              faction_type: f.faction_type,
              is_active: f.is_active,
            },
          ].sort((a, b) => a.name.localeCompare(b.name));
        }
        return without;
      });
    };

    const onFactionDeleted = ({ id }: { id: string }) => {
      setBadFactions((prev) => prev.filter((f) => f.id !== id));
    };

    socket.on("cap:updated", onCapUpdated);
    socket.on("cap:matrix_updated", onMatrixUpdated);
    socket.on("cap:category_updated", onCategoryUpdated);
    socket.on("faction:created", onFactionCreatedOrUpdated);
    socket.on("faction:updated", onFactionCreatedOrUpdated);
    socket.on("faction:deleted", onFactionDeleted);

    return () => {
      socket.off("cap:updated", onCapUpdated);
      socket.off("cap:matrix_updated", onMatrixUpdated);
      socket.off("cap:category_updated", onCategoryUpdated);
      socket.off("faction:created", onFactionCreatedOrUpdated);
      socket.off("faction:updated", onFactionCreatedOrUpdated);
      socket.off("faction:deleted", onFactionDeleted);
    };
  }, [socket]);

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2000);
  };

  const getCapEntry = useCallback(
    (category: CapCategory, factionId: string) => {
      const found = caps.find(
        (c) => c.category === category && c.faction_id === factionId
      );
      return {
        factor: found?.factor ?? 1,
        bad_cap: found?.bad_cap ?? DEFAULT_BAD_CAPS[category],
      };
    },
    [caps]
  );

  const saveFactorRow = async (
    category: CapCategory,
    factionId: string,
    factorVal: number,
    badCapVal: number
  ) => {
    if (!Number.isFinite(factorVal) || factorVal < 0.1 || factorVal > 10) return;
    if (!Number.isFinite(badCapVal) || badCapVal < 1 || badCapVal > 200) return;

    const res = await fetch("/api/caps", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        faction_id: factionId,
        factor: factorVal,
        bad_cap: Math.round(badCapVal),
      }),
    });
    if (res.ok) {
      showSaved("Cap gespeichert");
    }
  };

  const getMatrixValue = (rowId: string, colId: string) => {
    const found = matrixCaps.find(
      (m) => m.row_faction_id === rowId && m.col_faction_id === colId
    );
    return found?.cap_value ?? 15;
  };

  const saveMatrixCell = async (
    rowId: string,
    colId: string,
    val: number
  ) => {
    if (!Number.isFinite(val) || val < 1 || val > 200) return;
    const res = await fetch("/api/caps/matrix", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        row_faction_id: rowId,
        col_faction_id: colId,
        cap_value: Math.round(val),
      }),
    });
    if (res.ok) {
      showSaved("Matrix-Cap gespeichert");
    }
  };

  const openCategoryEditor = () => {
    const cfg = categoryConfigs[activeTab];
    setCatTabLabel(cfg.tab_label);
    setCatTitle(cfg.title);
    setCatDescription(cfg.description);
    setCatStateLabel(cfg.state_label);
    setCatError(null);
    setEditCatOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    setSavingCat(true);
    try {
      const res = await fetch("/api/caps/category", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: activeTab,
          tab_label: catTabLabel,
          title: catTitle,
          description: catDescription,
          state_label: catStateLabel || "LSPD/FIB",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || "Speichern fehlgeschlagen.");
        setSavingCat(false);
        return;
      }
      setCategoryConfigs((prev) => ({
        ...prev,
        [activeTab]: data.config,
      }));
      setEditCatOpen(false);
      showSaved("Kategorie aktualisiert");
    } catch {
      setCatError("Netzwerkfehler.");
    } finally {
      setSavingCat(false);
    }
  };

  const filteredFactions = badFactions.filter(
    (f) =>
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.short_code.toLowerCase().includes(search.toLowerCase())
  );

  // Live stats & chart data for Factor Tabs
  const factorRows = useMemo(() => {
    if (activeTab === "MATRIX") return [];
    return filteredFactions.map((f) => {
      const key = `${activeTab}:${f.id}`;
      const stored = getCapEntry(activeTab, f.id);
      const factorStr = factorDrafts[key] ?? String(stored.factor);
      const badCapStr = badCapDrafts[key] ?? String(stored.bad_cap);
      const factor = parseFloat(factorStr.replace(",", ".")) || stored.factor;
      const badCap = parseInt(badCapStr, 10) || stored.bad_cap;
      const stateCap = Math.round(badCap * factor);
      return {
        faction: f,
        key,
        factorStr,
        badCapStr,
        factor,
        badCap,
        stateCap,
      };
    });
  }, [activeTab, filteredFactions, getCapEntry, factorDrafts, badCapDrafts]);

  const stats = useMemo(() => {
    if (factorRows.length === 0) {
      return { avgFactor: "1.00", boostedCount: 0, maxStateCap: 0 };
    }
    const sumFactor = factorRows.reduce((acc, r) => acc + r.factor, 0);
    const boosted = factorRows.filter((r) => r.factor > 1).length;
    const maxCap = Math.max(...factorRows.map((r) => r.stateCap), 1);
    return {
      avgFactor: (sumFactor / factorRows.length).toFixed(2),
      boostedCount: boosted,
      maxStateCap: maxCap,
    };
  }, [factorRows]);

  const currentCfg = categoryConfigs[activeTab];

  const exportTableAsPng = () => {
    const scale = 2;
    const pad = 32;
    const rowH = 38;
    const headerH = 88;
    const tableHeaderH = 40;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (activeTab !== "MATRIX") {
      const width = 820;
      const height =
        pad * 2 + headerH + tableHeaderH + factorRows.length * rowH + 24;
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);

      // Background
      ctx.fillStyle = "#090d16";
      ctx.fillRect(0, 0, width, height);

      // Title & Description
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 20px Inter, Segoe UI, sans-serif";
      ctx.fillText(currentCfg.title, pad, pad + 24);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px Inter, Segoe UI, sans-serif";
      ctx.fillText(
        `${currentCfg.description || "Fraktions-Caps"} · Stand: ${new Date().toLocaleString("de-DE")}`,
        pad,
        pad + 48
      );

      // Table Header
      const startY = pad + headerH;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(pad, startY, width - pad * 2, tableHeaderH);
      ctx.strokeStyle = "#1e293b";
      ctx.strokeRect(pad, startY, width - pad * 2, tableHeaderH);

      const cols = [
        { label: "FRAKTION", x: pad + 16 },
        { label: "FAKTOR", x: pad + 340 },
        { label: "BAD-FRAKTION", x: pad + 470 },
        { label: currentCfg.state_label.toUpperCase(), x: pad + 630 },
      ];
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 11px Inter, Segoe UI, sans-serif";
      for (const col of cols) {
        ctx.fillText(col.label, col.x, startY + 24);
      }

      // Rows
      factorRows.forEach((row, idx) => {
        const y = startY + tableHeaderH + idx * rowH;
        ctx.fillStyle = idx % 2 === 0 ? "#0d1322" : "#111827";
        ctx.fillRect(pad, y, width - pad * 2, rowH);
        ctx.strokeStyle = "#1e293b";
        ctx.beginPath();
        ctx.moveTo(pad, y + rowH);
        ctx.lineTo(width - pad, y + rowH);
        ctx.stroke();

        // Color dot
        ctx.fillStyle = row.faction.color_hex || "#3b82f6";
        ctx.beginPath();
        ctx.arc(pad + 22, y + rowH / 2, 5, 0, Math.PI * 2);
        ctx.fill();

        // Name
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "600 13px Inter, Segoe UI, sans-serif";
        ctx.fillText(
          `[${row.faction.short_code}] ${row.faction.name}`,
          pad + 36,
          y + 23
        );

        // Faktor
        ctx.fillStyle = row.factor > 1 ? "#fcd34d" : "#cbd5e1";
        ctx.font = "600 13px monospace";
        ctx.fillText(`${row.factor}x`, pad + 340, y + 23);

        // Bad-Fraktion
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(String(row.badCap), pad + 495, y + 23);

        // State Cap
        ctx.fillStyle = row.factor > 1 ? "#fcd34d" : "#60a5fa";
        ctx.font = "bold 14px monospace";
        ctx.fillText(String(row.stateCap), pad + 645, y + 23);
      });
    } else {
      const firstColW = 190;
      const cellW = 88;
      const width = Math.max(700, pad * 2 + firstColW + badFactions.length * cellW);
      const height =
        pad * 2 + headerH + tableHeaderH + badFactions.length * rowH + 24;

      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.scale(scale, scale);

      ctx.fillStyle = "#090d16";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 20px Inter, Segoe UI, sans-serif";
      ctx.fillText(currentCfg.title, pad, pad + 24);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "12px Inter, Segoe UI, sans-serif";
      ctx.fillText(
        `${currentCfg.description || "Jedes Cap wird ohne Frau berechnet"} · Stand: ${new Date().toLocaleString("de-DE")}`,
        pad,
        pad + 48
      );

      const startY = pad + headerH;
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(pad, startY, width - pad * 2, tableHeaderH);
      ctx.strokeStyle = "#1e293b";
      ctx.strokeRect(pad, startY, width - pad * 2, tableHeaderH);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 11px Inter, Segoe UI, sans-serif";
      ctx.fillText("FRAKTION", pad + 12, startY + 24);

      badFactions.forEach((col, cIdx) => {
        const cx = pad + firstColW + cIdx * cellW + cellW / 2;
        ctx.textAlign = "center";
        ctx.fillText(col.short_code || col.name.slice(0, 8), cx, startY + 24);
      });
      ctx.textAlign = "left";

      badFactions.forEach((row, rIdx) => {
        const y = startY + tableHeaderH + rIdx * rowH;
        ctx.fillStyle = rIdx % 2 === 0 ? "#0d1322" : "#111827";
        ctx.fillRect(pad, y, width - pad * 2, rowH);
        ctx.strokeStyle = "#1e293b";
        ctx.beginPath();
        ctx.moveTo(pad, y + rowH);
        ctx.lineTo(width - pad, y + rowH);
        ctx.stroke();

        ctx.fillStyle = row.color_hex || "#3b82f6";
        ctx.beginPath();
        ctx.arc(pad + 14, y + rowH / 2, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "600 12px Inter, Segoe UI, sans-serif";
        ctx.fillText(row.name.slice(0, 20), pad + 26, y + 23);

        badFactions.forEach((col, cIdx) => {
          const cx = pad + firstColW + cIdx * cellW + cellW / 2;
          ctx.textAlign = "center";
          if (row.id === col.id) {
            ctx.fillStyle = "#475569";
            ctx.font = "bold 12px monospace";
            ctx.fillText("X", cx, y + 23);
          } else {
            const mKey = `${row.id}:${col.id}`;
            const val = Number(matrixDrafts[mKey] ?? getMatrixValue(row.id, col.id));
            ctx.fillStyle = val > 15 ? "#fcd34d" : "#e2e8f0";
            ctx.font = val > 15 ? "bold 13px monospace" : "12px monospace";
            ctx.fillText(String(val), cx, y + 23);
          }
        });
        ctx.textAlign = "left";
      });
    }

    const link = document.createElement("a");
    link.download = `caps-${activeTab.toLowerCase()}-${new Date()
      .toISOString()
      .slice(0, 10)}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showSaved("Bild exportiert");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Individuelle Caps ({badFactions.length} Bad-Fraktionen)
          </h2>
          <p className="text-xs text-slate-400">
            Kategorien & Beschreibungen frei anpassbar · Alle Änderungen
            synchronisieren live
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {savedNotice && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </div>
          )}
          <button
            type="button"
            onClick={exportTableAsPng}
            disabled={badFactions.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Als Bild exportieren
          </button>
          <button
            type="button"
            onClick={openCategoryEditor}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <Pencil className="h-3.5 w-3.5 text-blue-400" />
            Kategorie umbenennen
          </button>
        </div>
      </div>

      {/* 4 Reiter oben */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        {(["HEIST", "CONVOY", "FIB", "MATRIX"] as CapsTabKey[]).map((key) => {
          const cfg = categoryConfigs[key];
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                isActive
                  ? key === "MATRIX"
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-blue-500/40 bg-blue-600/20 text-blue-300"
                  : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {cfg.tab_label}
            </button>
          );
        })}
      </div>

      {/* Active Category Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-gradient-to-r from-slate-900/90 to-slate-900/50 px-5 py-4">
        <div>
          <h3 className="text-base font-bold text-white">{currentCfg.title}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
            <Info className="h-3.5 w-3.5 text-blue-400" />
            {currentCfg.description || "Keine Beschreibung hinterlegt"}
          </p>
        </div>
        <button
          type="button"
          onClick={openCategoryEditor}
          className="rounded-lg border border-slate-700/80 bg-slate-950/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          Titel / Beschreibung ändern
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Caps...
        </div>
      ) : badFactions.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <Gauge className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Noch keine aktiven Bad-Fraktionen unter „Fraktionen“ angelegt.
        </div>
      ) : activeTab !== "MATRIX" ? (
        <>
          {/* KPI Statistik-Karten */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Bad-Fraktionen</span>
                <Users className="h-4 w-4 text-blue-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white">
                {factorRows.length}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Ø Faktor</span>
                <Gauge className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {stats.avgFactor}x
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Erhöht (Faktor &gt; 1)</span>
                <TrendingUp className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-300">
                {stats.boostedCount}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Max. {currentCfg.state_label}</span>
                <Shield className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-300">
                {stats.maxStateCap}
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Bad-Fraktion suchen..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Grafik + Tabelle */}
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Moderne Tabelle */}
            <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm xl:col-span-7">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="px-5 py-3.5">Fraktion</th>
                      <th className="px-4 py-3.5">Faktor</th>
                      <th className="px-4 py-3.5">Bad-Fraktion</th>
                      <th className="px-4 py-3.5">{currentCfg.state_label}</th>
                      <th className="px-4 py-3.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {factorRows.map((row) => (
                      <tr
                        key={row.faction.id}
                        className="transition hover:bg-slate-800/35"
                      >
                        <td className="px-5 py-3 font-semibold text-white">
                          <div className="flex items-center gap-2.5">
                            <span
                              style={{ backgroundColor: row.faction.color_hex }}
                              className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/10"
                            />
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
                              {row.faction.short_code}
                            </span>
                            <span>{row.faction.name}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.factorStr}
                            onChange={(e) =>
                              setFactorDrafts((prev) => ({
                                ...prev,
                                [row.key]: e.target.value,
                              }))
                            }
                            onBlur={() => {
                              const parsed = parseFloat(
                                row.factorStr.replace(",", ".")
                              );
                              if (Number.isFinite(parsed)) {
                                saveFactorRow(
                                  activeTab,
                                  row.faction.id,
                                  parsed,
                                  row.badCap
                                );
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-sm text-amber-300 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={row.badCapStr}
                            onChange={(e) =>
                              setBadCapDrafts((prev) => ({
                                ...prev,
                                [row.key]: e.target.value,
                              }))
                            }
                            onBlur={() => {
                              const parsed = parseInt(row.badCapStr, 10);
                              if (Number.isFinite(parsed)) {
                                saveFactorRow(
                                  activeTab,
                                  row.faction.id,
                                  row.factor,
                                  parsed
                                );
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
                          />
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex min-w-[3rem] items-center justify-center rounded-lg border px-3 py-1 font-mono text-sm font-bold ${
                              row.factor > 1
                                ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                : "border-slate-700 bg-slate-950/80 text-white"
                            }`}
                          >
                            {row.stateCap}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right">
                          {row.factor > 1 ? (
                            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                              +{Math.round((row.factor - 1) * 100)}%
                            </span>
                          ) : (
                            <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 text-[11px] text-slate-400">
                              Standard
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Balken-Grafik */}
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm xl:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-blue-400" />
                  <h4 className="text-sm font-semibold text-white">
                    Cap-Vergleich (Bad vs. {currentCfg.state_label})
                  </h4>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    Bad
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    {currentCfg.state_label}
                  </span>
                </div>
              </div>

              <div className="space-y-3.5">
                {factorRows.map((row) => {
                  const maxScale = Math.max(stats.maxStateCap, 20);
                  const badPct = Math.min(
                    100,
                    Math.round((row.badCap / maxScale) * 100)
                  );
                  const statePct = Math.min(
                    100,
                    Math.round((row.stateCap / maxScale) * 100)
                  );

                  return (
                    <div key={row.faction.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">
                          {row.faction.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {row.badCap} vs{" "}
                          <strong className="text-blue-300">
                            {row.stateCap}
                          </strong>{" "}
                          ({row.factor}x)
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/80">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${badPct}%` }}
                            transition={{ duration: 0.35 }}
                            style={{ backgroundColor: row.faction.color_hex }}
                            className="h-full rounded-full opacity-85"
                          />
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/80">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${statePct}%` }}
                            transition={{ duration: 0.35 }}
                            className={`h-full rounded-full ${
                              row.factor > 1
                                ? "bg-gradient-to-r from-blue-500 to-amber-400"
                                : "bg-blue-500"
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Matrix-Tabelle (Tab 4) */
        <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/70 text-slate-300">
                <tr>
                  <th className="sticky left-0 z-10 border-r border-slate-800 bg-slate-950 px-4 py-3.5 text-left font-semibold">
                    Fraktion
                  </th>
                  {badFactions.map((col) => (
                    <th
                      key={col.id}
                      className="min-w-[96px] border-r border-slate-800/60 px-2 py-3.5 font-semibold"
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        <span
                          style={{ backgroundColor: col.color_hex }}
                          className="h-2 w-2 shrink-0 rounded-full"
                        />
                        <span className="truncate" title={col.name}>
                          {col.name}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {badFactions.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/25">
                    <td className="sticky left-0 z-10 border-r border-slate-800 bg-slate-950/95 px-4 py-2.5 text-left font-semibold text-white">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: row.color_hex }}
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                        />
                        <span className="truncate">{row.name}</span>
                      </div>
                    </td>

                    {badFactions.map((col) => {
                      if (row.id === col.id) {
                        return (
                          <td
                            key={col.id}
                            className="border-r border-slate-800/60 bg-slate-950/50 px-2 py-2 font-mono font-bold text-slate-600"
                          >
                            X
                          </td>
                        );
                      }

                      const mKey = `${row.id}:${col.id}`;
                      const storedVal = getMatrixValue(row.id, col.id);
                      const cellStr = matrixDrafts[mKey] ?? String(storedVal);

                      return (
                        <td
                          key={col.id}
                          className="border-r border-slate-800/60 px-1.5 py-1.5"
                        >
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={cellStr}
                            onChange={(e) =>
                              setMatrixDrafts((prev) => ({
                                ...prev,
                                [mKey]: e.target.value,
                              }))
                            }
                            onBlur={() => {
                              const parsed = parseInt(cellStr, 10);
                              if (Number.isFinite(parsed)) {
                                saveMatrixCell(row.id, col.id, parsed);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                (e.target as HTMLInputElement).blur();
                              }
                            }}
                            className={`w-14 rounded-lg border px-1.5 py-1 text-center font-mono text-xs transition focus:border-blue-500 focus:outline-none ${
                              Number(cellStr) > 15
                                ? "border-amber-500/45 bg-amber-500/15 font-bold text-amber-300"
                                : "border-slate-800 bg-slate-950/70 text-slate-200"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Kategorie umbenennen & Beschreibung bearbeiten */}
      <AnimatePresence>
        {editCatOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => !savingCat && setEditCatOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Kategorie bearbeiten
                  </h3>
                  <p className="text-xs text-slate-400">
                    Änderungen werden live für alle Benutzer übernommen
                  </p>
                </div>
                <button
                  onClick={() => !savingCat && setEditCatOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {catError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {catError}
                </div>
              )}

              <form onSubmit={handleSaveCategory} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Reiter-Name (Tab oben) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={catTabLabel}
                    onChange={(e) => setCatTabLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Tabellen-Überschrift *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={catTitle}
                    onChange={(e) => setCatTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Beschreibung
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={catDescription}
                    onChange={(e) => setCatDescription(e.target.value)}
                    className="min-h-[80px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {activeTab !== "MATRIX" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Staats-Spaltenname (z. B. LSPD/FIB oder FIB)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={catStateLabel}
                      onChange={(e) => setCatStateLabel(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={savingCat}
                    onClick={() => setEditCatOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={savingCat}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    {savingCat ? "Speichere..." : "Live übernehmen"}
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
