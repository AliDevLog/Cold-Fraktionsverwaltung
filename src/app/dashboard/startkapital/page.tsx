"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Car,
  Check,
  Copy,
  Dices,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import {
  DEFAULT_VEHICLE_POOLS,
  STARTKAPITAL_CATEGORIES,
  STARTKAPITAL_CATEGORY_META,
} from "@/lib/startkapital";
import type {
  FactionStartkapitalEntry,
  StartkapitalCategory,
  StartkapitalConfigData,
  StartkapitalExtraVehicle,
  StartkapitalVehiclePools,
  TopicUserRef,
} from "@/types/app";

type StatusFilter = "ALL" | "OPEN" | "DONE" | "MINE";
type CategoryFilter = "ALL" | StartkapitalCategory;

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function StartkapitalPage() {
  const { user, socket } = useRealtime();
  const [config, setConfig] = useState<StartkapitalConfigData | null>(null);
  const [entries, setEntries] = useState<FactionStartkapitalEntry[]>([]);
  const [members, setMembers] = useState<TopicUserRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");

  // Copy feedback
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [justCopiedKey, setJustCopiedKey] = useState<string | null>(null);
  const [sessionCopiedKeys, setSessionCopiedKeys] = useState<Set<string>>(
    () => new Set()
  );

  // Row-level loading / inline editing
  const [busyFactions, setBusyFactions] = useState<Set<string>>(
    () => new Set()
  );
  const [reshufflingAll, setReshufflingAll] = useState(false);
  const [editingCodeFactionId, setEditingCodeFactionId] = useState<
    string | null
  >(null);
  const [codeDraft, setCodeDraft] = useState("");

  // Top-right quick-add extra vehicle
  const [quickModel, setQuickModel] = useState("");
  const [quickCount, setQuickCount] = useState("4");
  const [quickSaving, setQuickSaving] = useState(false);

  // Management Modal (Extras + RP Count + Category Pools)
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<"PACKAGE" | "POOLS">("PACKAGE");
  const [draftRpCount, setDraftRpCount] = useState(14);
  const [draftIncludeSlash, setDraftIncludeSlash] = useState(true);
  const [draftExtras, setDraftExtras] = useState<StartkapitalExtraVehicle[]>(
    []
  );
  const [draftPools, setDraftPools] = useState<StartkapitalVehiclePools>(
    DEFAULT_VEHICLE_POOLS
  );
  const [draftReshuffleOpen, setDraftReshuffleOpen] = useState(false);
  const [newPoolModel, setNewPoolModel] = useState<
    Record<StartkapitalCategory, string>
  >({
    GANG: "",
    MAFIA: "",
    MC: "",
    REDNECK: "",
    TUNER: "",
  });
  const [savingManage, setSavingManage] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/startkapital", { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Startkapital konnte nicht geladen werden.");
        setLoading(false);
        return;
      }
      const data = await res.json();
      setConfig(data.config);
      setEntries(data.entries ?? []);
      setMembers(data.members ?? []);
      setError(null);
    } catch {
      setError("Netzwerkfehler beim Laden von Startkapital.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;

    const onConfigUpdated = (nextConfig: StartkapitalConfigData) => {
      setConfig(nextConfig);
    };

    const onEntryUpdated = (updated: FactionStartkapitalEntry) => {
      setEntries((prev) => {
        const exists = prev.some((e) => e.faction_id === updated.faction_id);
        if (exists) {
          return prev.map((e) =>
            e.faction_id === updated.faction_id ? updated : e
          );
        }
        return [...prev, updated].sort((a, b) =>
          a.faction.name.localeCompare(b.faction.name)
        );
      });
    };

    const onBulkUpdated = (nextEntries: FactionStartkapitalEntry[]) => {
      setEntries(nextEntries);
    };

    const onFactionChanged = () => {
      loadData();
    };

    socket.on("startkapital:config-updated", onConfigUpdated);
    socket.on("startkapital:entry-updated", onEntryUpdated);
    socket.on("startkapital:bulk-updated", onBulkUpdated);
    socket.on("faction:created", onFactionChanged);
    socket.on("faction:updated", onFactionChanged);
    socket.on("faction:deleted", onFactionChanged);

    return () => {
      socket.off("startkapital:config-updated", onConfigUpdated);
      socket.off("startkapital:entry-updated", onEntryUpdated);
      socket.off("startkapital:bulk-updated", onBulkUpdated);
      socket.off("faction:created", onFactionChanged);
      socket.off("faction:updated", onFactionChanged);
      socket.off("faction:deleted", onFactionChanged);
    };
  }, [socket, loadData]);

  const showToast = useCallback((message: string, key?: string) => {
    setCopyToast(message);
    if (key) {
      setJustCopiedKey(key);
      setSessionCopiedKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });
      setTimeout(() => {
        setJustCopiedKey((curr) => (curr === key ? null : curr));
      }, 1600);
    }
    setTimeout(() => {
      setCopyToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  const getCommandPrefix = useCallback(
    (entry: FactionStartkapitalEntry) => {
      const code = (entry.command_code || entry.faction.short_code)
        .trim()
        .toLowerCase();
      const slash = config?.include_slash ?? true ? "/" : "";
      return `${slash}setfacveh ${code}`;
    },
    [config?.include_slash]
  );

  const handleCopyVehicleName = async (
    entry: FactionStartkapitalEntry,
    model: string,
    slotKey: string
  ) => {
    const cleanModel = model.trim().toLowerCase();
    const ok = await copyTextToClipboard(cleanModel);
    if (ok) {
      showToast(cleanModel, `${entry.faction_id}:${slotKey}:${cleanModel}`);
    } else {
      setError("Zwischenablage nicht verfügbar. Fahrzeugname: " + cleanModel);
    }
  };

  const handleCopyCommandPrefix = async (entry: FactionStartkapitalEntry) => {
    const prefix = getCommandPrefix(entry);
    const ok = await copyTextToClipboard(prefix);
    if (ok) {
      showToast(prefix, `${entry.faction_id}:PREFIX`);
    }
  };

  const handleCopyAllForFaction = async (entry: FactionStartkapitalEntry) => {
    const activeExtras = (config?.extra_vehicles ?? []).filter(
      (v) => v.enabled
    );
    const lines = [
      ...activeExtras.map((v) => v.model.trim().toLowerCase()),
      ...entry.rp_vehicles.map((v) => v.model.trim().toLowerCase()),
    ];
    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) {
      showToast(
        `${lines.length} Fahrzeugnamen für ${entry.faction.name} kopiert`,
        `${entry.faction_id}:ALL`
      );
    }
  };

  const patchFactionEntry = async (
    factionId: string,
    payload: Record<string, unknown>
  ) => {
    setBusyFactions((prev) => new Set(prev).add(factionId));
    setError(null);
    try {
      const res = await fetch(`/api/startkapital/${factionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Aktualisierung fehlgeschlagen.");
        return;
      }
      setEntries((prev) =>
        prev.map((e) => (e.faction_id === factionId ? data.entry : e))
      );
    } catch {
      setError("Netzwerkfehler beim Speichern.");
    } finally {
      setBusyFactions((prev) => {
        const next = new Set(prev);
        next.delete(factionId);
        return next;
      });
    }
  };

  const handleReshuffleAllOpen = async () => {
    setReshufflingAll(true);
    setError(null);
    try {
      const res = await fetch("/api/startkapital", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ only_open: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Neu mischen fehlgeschlagen.");
        return;
      }
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
    } catch {
      setError("Netzwerkfehler beim Neu mischen.");
    } finally {
      setReshufflingAll(false);
    }
  };

  const handleQuickAddExtra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    const cleanModel = quickModel.trim().toLowerCase().replace(/\s+/g, "");
    const count = parseInt(quickCount, 10);
    if (!cleanModel || !/^[a-z0-9_-]+$/.test(cleanModel)) {
      setError(
        "Bitte einen gültigen Fahrzeug-Spawnnamen eingeben (nur a-z, 0-9, _, -)."
      );
      return;
    }
    if (!Number.isFinite(count) || count < 1 || count > 50) {
      setError("Anzahl muss zwischen 1 und 50 liegen.");
      return;
    }

    setQuickSaving(true);
    setError(null);
    try {
      const existingIdx = config.extra_vehicles.findIndex(
        (v) => v.model === cleanModel
      );
      const nextExtras =
        existingIdx >= 0
          ? config.extra_vehicles.map((v, idx) =>
              idx === existingIdx ? { ...v, count, enabled: true } : v
            )
          : [
              ...config.extra_vehicles,
              {
                id: `${cleanModel}-${Date.now()}`,
                model: cleanModel,
                label: cleanModel,
                count,
                enabled: true,
              },
            ];

      const res = await fetch("/api/startkapital", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rp_vehicle_count: config.rp_vehicle_count,
          extra_vehicles: nextExtras,
          include_slash: config.include_slash,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Extra-Fahrzeug konnte nicht gespeichert werden.");
        return;
      }
      setConfig(data.config);
      setQuickModel("");
      setQuickCount("4");
    } catch {
      setError("Netzwerkfehler beim Hinzufügen.");
    } finally {
      setQuickSaving(false);
    }
  };

  const handleQuickRemoveExtra = async (extraId: string) => {
    if (!config) return;
    setQuickSaving(true);
    try {
      const nextExtras = config.extra_vehicles.filter((v) => v.id !== extraId);
      const res = await fetch("/api/startkapital", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rp_vehicle_count: config.rp_vehicle_count,
          extra_vehicles: nextExtras,
          include_slash: config.include_slash,
        }),
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setConfig(data.config);
      }
    } finally {
      setQuickSaving(false);
    }
  };

  const openManageModal = () => {
    if (!config) return;
    setDraftRpCount(config.rp_vehicle_count);
    setDraftIncludeSlash(config.include_slash);
    setDraftExtras(config.extra_vehicles.map((v) => ({ ...v })));
    setDraftPools({
      GANG: [...config.vehicle_pools.GANG],
      MAFIA: [...config.vehicle_pools.MAFIA],
      MC: [...config.vehicle_pools.MC],
      REDNECK: [...config.vehicle_pools.REDNECK],
      TUNER: [...config.vehicle_pools.TUNER],
    });
    setDraftReshuffleOpen(false);
    setManageError(null);
    setManageTab("PACKAGE");
    setManageOpen(true);
  };

  const handleSaveManage = async () => {
    setManageError(null);

    const sanitizedExtras: StartkapitalExtraVehicle[] = [];
    for (const item of draftExtras) {
      const cleanModel = item.model.trim().toLowerCase();
      if (!cleanModel || !/^[a-z0-9_-]+$/.test(cleanModel)) {
        setManageError(
          `Ungültiger Fahrzeugname: "${item.model || "(leer)"}". Nur Buchstaben, Zahlen, _ und - erlaubt.`
        );
        return;
      }
      const count = Math.max(1, Math.min(50, Math.floor(Number(item.count) || 1)));
      sanitizedExtras.push({
        id: item.id || `${cleanModel}-${sanitizedExtras.length}`,
        model: cleanModel,
        label: item.label?.trim() || cleanModel,
        count,
        enabled: item.enabled,
      });
    }

    for (const cat of STARTKAPITAL_CATEGORIES) {
      if (draftPools[cat].length === 0) {
        setManageError(
          `Der Fahrzeug-Pool für ${STARTKAPITAL_CATEGORY_META[cat].label} darf nicht leer sein.`
        );
        return;
      }
    }

    setSavingManage(true);
    try {
      const res = await fetch("/api/startkapital", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rp_vehicle_count: Math.max(0, Math.min(50, Math.floor(draftRpCount))),
          extra_vehicles: sanitizedExtras,
          vehicle_pools: draftPools,
          include_slash: draftIncludeSlash,
          reshuffle_open: draftReshuffleOpen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setManageError(data.error || "Speichern fehlgeschlagen.");
        return;
      }
      setConfig(data.config);
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
      }
      setManageOpen(false);
    } catch {
      setManageError("Netzwerkfehler beim Speichern.");
    } finally {
      setSavingManage(false);
    }
  };

  const addModelToPool = (cat: StartkapitalCategory) => {
    const clean = newPoolModel[cat].trim().toLowerCase().replace(/\s+/g, "");
    if (!clean || !/^[a-z0-9_-]+$/.test(clean)) return;
    if (!draftPools[cat].includes(clean)) {
      setDraftPools((prev) => ({
        ...prev,
        [cat]: [...prev[cat], clean],
      }));
    }
    setNewPoolModel((prev) => ({ ...prev, [cat]: "" }));
  };

  const stats = useMemo(() => {
    const total = entries.length;
    const completed = entries.filter((e) => e.is_completed).length;
    const mine = entries.filter(
      (e) => user && e.assigned_to_id === user.id
    ).length;
    return {
      total,
      completed,
      open: total - completed,
      mine,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [entries, user]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter === "OPEN" && entry.is_completed) return false;
      if (statusFilter === "DONE" && !entry.is_completed) return false;
      if (statusFilter === "MINE" && (!user || entry.assigned_to_id !== user.id))
        return false;
      if (categoryFilter !== "ALL" && entry.category !== categoryFilter)
        return false;
      if (!q) return true;
      return (
        entry.faction.name.toLowerCase().includes(q) ||
        entry.faction.short_code.toLowerCase().includes(q) ||
        (entry.command_code ?? "").toLowerCase().includes(q) ||
        (entry.assigned_to?.display_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, search, statusFilter, categoryFilter, user]);

  const enabledExtras = useMemo(
    () => (config?.extra_vehicles ?? []).filter((v) => v.enabled),
    [config?.extra_vehicles]
  );

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
          <p className="text-sm text-slate-400">
            Startkapital wird geladen...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-14">
      {/* Top Header + Top-Right Package Manager */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Overview & Progress */}
        <div className="fv-card flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-slate-900/65 p-5 backdrop-blur-sm xl:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30">
                <Car className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-white">
                    Startkapital — Bad-Fraktionen
                  </h2>
                  <span className="rounded-full border border-red-500/35 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
                    Nur Bad-Fraks
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Klick auf ein Fahrzeug kopiert nur den{" "}
                  <strong className="text-slate-200">Fahrzeugnamen</strong>{" "}
                  — links steht{" "}
                  <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-blue-300">
                    {config?.include_slash ?? true ? "/" : ""}setfacveh kürzel
                  </code>
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">
                  Fortschritt:{" "}
                  <strong className="text-white">
                    {stats.completed} / {stats.total}
                  </strong>{" "}
                  Fraktionen erledigt ({stats.percent}%)
                </span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-amber-300">{stats.open} offen</span>
                  <span className="text-blue-300">
                    {stats.mine} mir zugeteilt
                  </span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleReshuffleAllOpen}
              disabled={reshufflingAll || stats.open === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/35 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Dices
                className={`h-3.5 w-3.5 ${reshufflingAll ? "animate-spin" : ""}`}
              />
              Alle offenen RP-Fahrzeuge neu mischen
            </button>
            {sessionCopiedKeys.size > 0 && (
              <button
                type="button"
                onClick={() => setSessionCopiedKeys(new Set())}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Klick-Markierungen zurücksetzen ({sessionCopiedKeys.size})
              </button>
            )}
          </div>
        </div>

        {/* Top-Right: Manage Base & Extra Vehicles */}
        <div className="fv-card rounded-2xl border border-slate-800/80 bg-slate-900/65 p-5 backdrop-blur-sm xl:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="h-4 w-4 text-amber-400" />
                Startkapital-Paket &amp; Extras verwalten
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Basis- &amp; Zusatzfahrzeuge für jede Bad-Fraktion (z. B. 4×
                revolter hinzufügen)
              </p>
            </div>
            <button
              type="button"
              onClick={openManageModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/35 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Bearbeiten &amp; Pools
            </button>
          </div>

          {/* Current Package Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200">
              <Dices className="h-3 w-3" />
              {config?.rp_vehicle_count ?? 14}× RP-Fahrzeuge (Zufall)
            </span>
            {enabledExtras.map((extra) => (
              <span
                key={extra.id}
                className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1 text-xs font-medium text-slate-200"
              >
                <span className="font-bold text-blue-300">{extra.count}×</span>
                <span>{extra.label || extra.model}</span>
                {extra.label &&
                  extra.label.toLowerCase() !== extra.model.toLowerCase() && (
                    <span className="font-mono text-[10px] text-slate-500">
                      ({extra.model})
                    </span>
                  )}
                <button
                  type="button"
                  title="Extra-Fahrzeug entfernen"
                  onClick={() => handleQuickRemoveExtra(extra.id)}
                  disabled={quickSaving}
                  className="ml-0.5 rounded p-0.5 text-slate-500 transition hover:bg-red-500/20 hover:text-red-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          {/* Quick-Add Extra Form */}
          <form
            onSubmit={handleQuickAddExtra}
            className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3"
          >
            <input
              type="number"
              min={1}
              max={50}
              value={quickCount}
              onChange={(e) => setQuickCount(e.target.value)}
              aria-label="Anzahl"
              className="w-16 rounded-xl border border-slate-700/80 bg-slate-950/80 px-2.5 py-1.5 text-center text-xs font-semibold text-white focus:border-blue-500 focus:outline-none"
            />
            <span className="text-xs font-bold text-slate-500">×</span>
            <input
              type="text"
              value={quickModel}
              onChange={(e) => setQuickModel(e.target.value)}
              placeholder="Extra Fahrzeugname (z.B. revolter)"
              className="min-w-[180px] flex-1 rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={quickSaving || !quickModel.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {quickSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Extra hinzufügen
            </button>
          </form>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded p-1 hover:bg-red-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/55 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nach Fraktion, Kürzel oder Teammitglied suchen..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pr-4 pl-10 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "ALL", label: `Alle (${stats.total})` },
              { key: "OPEN", label: `Offen (${stats.open})` },
              { key: "DONE", label: `Erledigt (${stats.completed})` },
              { key: "MINE", label: `Meine (${stats.mine})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.key
                  ? "border-blue-500/40 bg-blue-500/20 text-blue-200"
                  : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as CategoryFilter)
            }
            className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">Alle Kategorien</option>
            {STARTKAPITAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {STARTKAPITAL_CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Factions Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
        {filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Car className="h-10 w-10 text-slate-600" />
            <p className="mt-3 text-sm font-semibold text-slate-300">
              {entries.length === 0
                ? "Keine aktiven Bad-Fraktionen gefunden."
                : "Keine Fraktion passt zum aktuellen Filter."}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {entries.length === 0
                ? 'Lege unter "Fraktionen" zuerst aktive Bad-Fraktionen an.'
                : "Passe Suche oder Filter an."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/80 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                <tr>
                  <th className="w-[230px] px-4 py-3.5">
                    Fraktion &amp; Kürzel
                  </th>
                  <th className="px-4 py-3.5">
                    Fahrzeuge{" "}
                    <span className="font-normal text-slate-500 normal-case">
                      (Klick = Fahrzeugname kopieren)
                    </span>
                  </th>
                  <th className="w-[220px] px-4 py-3.5">Zuteilung (Team)</th>
                  <th className="w-[120px] px-4 py-3.5 text-right">Erledigt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredEntries.map((entry) => {
                  const isBusy = busyFactions.has(entry.faction_id);
                  const catMeta = STARTKAPITAL_CATEGORY_META[entry.category];
                  const effectiveCode = (
                    entry.command_code || entry.faction.short_code
                  )
                    .trim()
                    .toLowerCase();
                  const rpTotal = entry.rp_vehicles.reduce(
                    (sum, v) => sum + v.count,
                    0
                  );

                  return (
                    <tr
                      key={entry.faction_id}
                      className={`transition-colors ${
                        entry.is_completed
                          ? "bg-emerald-950/15 opacity-70 hover:bg-emerald-950/25"
                          : "hover:bg-slate-800/35"
                      }`}
                    >
                      {/* Col 1: Faction + Command Code + Category */}
                      <td className="px-4 py-4 align-top">
                        <div className="flex items-start gap-2.5">
                          <span
                            className="mt-1 h-8 w-1 shrink-0 rounded-full"
                            style={{ backgroundColor: entry.faction.color_hex }}
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-center gap-2">
                              {entry.faction.logo_url && (
                                <img
                                  src={entry.faction.logo_url}
                                  alt={entry.faction.name}
                                  className="h-6 w-6 shrink-0 rounded-md object-cover ring-1 ring-slate-700"
                                />
                              )}
                              <span
                                className={`truncate text-sm font-bold ${
                                  entry.is_completed
                                    ? "text-emerald-200/80 line-through decoration-emerald-400/80 decoration-2"
                                    : "text-white"
                                }`}
                              >
                                {entry.faction.name}
                              </span>
                            </div>

                            {/* Command Short Code */}
                            {editingCodeFactionId === entry.faction_id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={codeDraft}
                                  onChange={(e) => setCodeDraft(e.target.value)}
                                  placeholder={entry.faction.short_code.toLowerCase()}
                                  className="w-24 rounded-lg border border-blue-500/50 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-white focus:outline-none"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      patchFactionEntry(entry.faction_id, {
                                        command_code: codeDraft.trim() || null,
                                      });
                                      setEditingCodeFactionId(null);
                                    } else if (e.key === "Escape") {
                                      setEditingCodeFactionId(null);
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    patchFactionEntry(entry.faction_id, {
                                      command_code: codeDraft.trim() || null,
                                    });
                                    setEditingCodeFactionId(null);
                                  }}
                                  className="rounded bg-emerald-500/20 p-1 text-emerald-300 hover:bg-emerald-500/30"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCodeFactionId(null)}
                                  className="rounded bg-slate-800 p-1 text-slate-400 hover:text-white"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title="Befehl-Präfix kopieren"
                                  onClick={() => handleCopyCommandPrefix(entry)}
                                  className={`rounded-md border border-slate-700/80 bg-slate-950/90 px-2 py-0.5 font-mono text-[11px] text-blue-300 transition hover:border-blue-500/50 hover:bg-blue-500/15 ${
                                    entry.is_completed
                                      ? "line-through decoration-slate-400/80"
                                      : ""
                                  }`}
                                >
                                  {config?.include_slash ?? true ? "/" : ""}
                                  setfacveh {effectiveCode}
                                </button>
                                <button
                                  type="button"
                                  title="Kürzel für Befehl anpassen"
                                  onClick={() => {
                                    setEditingCodeFactionId(entry.faction_id);
                                    setCodeDraft(
                                      entry.command_code ??
                                        entry.faction.short_code.toLowerCase()
                                    );
                                  }}
                                  className="rounded p-1 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              </div>
                            )}

                            {/* Category Selector (Gang / Mafia / MC / etc.) */}
                            <div className="flex items-center gap-1.5">
                              <select
                                value={entry.category}
                                disabled={isBusy}
                                onChange={(e) =>
                                  patchFactionEntry(entry.faction_id, {
                                    category: e.target.value,
                                  })
                                }
                                title="Fahrzeug-Typ wählen (wechselt die RP-Fahrzeuge passend zur Fraktionsart)"
                                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none ${catMeta.badgeClass} bg-slate-950/90`}
                              >
                                {STARTKAPITAL_CATEGORIES.map((cat) => (
                                  <option
                                    key={cat}
                                    value={cat}
                                    className="bg-slate-900 text-slate-100"
                                  >
                                    {STARTKAPITAL_CATEGORY_META[cat].label}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                disabled={isBusy}
                                title="RP-Fahrzeuge für diese Fraktion neu mischen"
                                onClick={() =>
                                  patchFactionEntry(entry.faction_id, {
                                    reshuffle: true,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/40 hover:bg-indigo-500/15 hover:text-indigo-200 disabled:opacity-50"
                              >
                                <Dices
                                  className={`h-3 w-3 ${isBusy ? "animate-spin" : ""}`}
                                />
                                Mischen
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Col 2: Click-to-Copy Vehicles */}
                      <td className="px-4 py-4 align-top">
                        <div className="space-y-2.5">
                          {/* Fixed & Extra Vehicles */}
                          {enabledExtras.length > 0 && (
                            <div>
                              <div className="mb-1 flex items-center justify-between">
                                <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                  Basis &amp; Extras
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyAllForFaction(entry)}
                                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-slate-400 transition hover:bg-slate-800 hover:text-blue-300"
                                >
                                  <Copy className="h-2.5 w-2.5" />
                                  Alle Fahrzeugnamen kopieren
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {enabledExtras.map((extra) => {
                                  const key = `${entry.faction_id}:extra-${extra.id}:${extra.model}`;
                                  const isJustCopied = justCopiedKey === key;
                                  const wasCopied = sessionCopiedKeys.has(key);
                                  return (
                                    <button
                                      key={extra.id}
                                      type="button"
                                      title={`Klicken zum Kopieren: ${extra.model}`}
                                      onClick={() =>
                                        handleCopyVehicleName(
                                          entry,
                                          extra.model,
                                          `extra-${extra.id}`
                                        )
                                      }
                                      className={`group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                                        entry.is_completed
                                          ? "line-through decoration-slate-400/80"
                                          : ""
                                      } ${
                                        isJustCopied
                                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-sm shadow-emerald-500/20"
                                          : wasCopied
                                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                                            : "border-slate-700/80 bg-slate-950/80 text-slate-200 hover:border-blue-500/50 hover:bg-blue-500/15 hover:text-white"
                                      }`}
                                    >
                                      <span className="font-bold text-blue-300 select-none">
                                        {extra.count}×
                                      </span>
                                      <span className="font-mono">
                                        {extra.model}
                                      </span>
                                      {extra.label &&
                                        extra.label.toLowerCase() !==
                                          extra.model.toLowerCase() && (
                                          <span className="text-[11px] text-slate-400 select-none">
                                            ({extra.label})
                                          </span>
                                        )}
                                      {isJustCopied ? (
                                        <Check className="h-3 w-3 text-emerald-300" />
                                      ) : wasCopied ? (
                                        <Check className="h-3 w-3 text-emerald-400/80" />
                                      ) : (
                                        <Copy className="h-3 w-3 text-slate-500 opacity-0 transition group-hover:opacity-100" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Randomized Category RP Vehicles */}
                          <div>
                            <div className="mb-1 flex items-center gap-2">
                              <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                {catMeta.label} RP-Fahrzeuge ({rpTotal}×)
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {entry.rp_vehicles.map((veh, idx) => {
                                const key = `${entry.faction_id}:rp-${idx}:${veh.model}`;
                                const isJustCopied = justCopiedKey === key;
                                const wasCopied = sessionCopiedKeys.has(key);
                                return (
                                  <button
                                    key={`${veh.model}-${idx}`}
                                    type="button"
                                    title={`Klicken zum Kopieren: ${veh.model}`}
                                    onClick={() =>
                                      handleCopyVehicleName(
                                        entry,
                                        veh.model,
                                        `rp-${idx}`
                                      )
                                    }
                                    className={`group inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                                      entry.is_completed
                                        ? "line-through decoration-slate-400/80"
                                        : ""
                                    } ${
                                      isJustCopied
                                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-sm shadow-emerald-500/20"
                                        : wasCopied
                                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60"
                                          : "border-indigo-500/25 bg-indigo-950/35 text-indigo-100 hover:border-indigo-400/60 hover:bg-indigo-500/20"
                                    }`}
                                  >
                                    <span className="font-bold text-indigo-300 select-none">
                                      {veh.count}×
                                    </span>
                                    <span className="font-mono">
                                      {veh.model}
                                    </span>
                                    {isJustCopied ? (
                                      <Check className="h-3 w-3 text-emerald-300" />
                                    ) : wasCopied ? (
                                      <Check className="h-3 w-3 text-emerald-400/80" />
                                    ) : (
                                      <Copy className="h-3 w-3 text-indigo-300/60 opacity-0 transition group-hover:opacity-100" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Col 3: Team Assignment (Right) */}
                      <td className="px-4 py-4 align-top">
                        <div className="space-y-2">
                          <select
                            value={entry.assigned_to_id ?? ""}
                            disabled={isBusy}
                            onChange={(e) =>
                              patchFactionEntry(entry.faction_id, {
                                assigned_to_id: e.target.value || null,
                              })
                            }
                            aria-label={`Zuteilung für ${entry.faction.name}`}
                            className={`w-full rounded-xl border border-slate-700/80 bg-slate-950/85 px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-blue-500 focus:outline-none disabled:opacity-50 ${
                              entry.is_completed
                                ? "line-through decoration-slate-400/80"
                                : ""
                            }`}
                          >
                            <option value="">— Nicht zugeteilt —</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.display_name}
                              </option>
                            ))}
                          </select>

                          {entry.assigned_to ? (
                            <div className="flex items-center gap-2 text-[11px] text-slate-400">
                              <img
                                src={
                                  entry.assigned_to.avatar_url ||
                                  "/default-avatar.svg"
                                }
                                alt={entry.assigned_to.display_name}
                                className="h-4 w-4 rounded-full object-cover"
                              />
                              <span
                                className={`truncate font-medium text-slate-300 ${
                                  entry.is_completed
                                    ? "line-through decoration-slate-400/80"
                                    : ""
                                }`}
                              >
                                {entry.assigned_to.display_name}
                              </span>
                            </div>
                          ) : (
                            user && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  patchFactionEntry(entry.faction_id, {
                                    assigned_to_id: user.id,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-800/60 px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-blue-500/40 hover:bg-blue-500/15 hover:text-blue-200"
                              >
                                <UserCheck className="h-3 w-3" />
                                Mir zuteilen
                              </button>
                            )
                          )}
                        </div>
                      </td>

                      {/* Col 4: Done Checkbox (Far Right) */}
                      <td className="px-4 py-4 text-right align-top">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              patchFactionEntry(entry.faction_id, {
                                is_completed: !entry.is_completed,
                              })
                            }
                            aria-pressed={entry.is_completed}
                            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
                              entry.is_completed
                                ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-200 shadow-sm shadow-emerald-500/10 hover:bg-emerald-500/30"
                                : "border-slate-700/80 bg-slate-950/80 text-slate-300 hover:border-emerald-500/40 hover:text-white"
                            }`}
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                entry.is_completed
                                  ? "border-emerald-400 bg-emerald-500 text-slate-950"
                                  : "border-slate-600 bg-slate-900"
                              }`}
                            >
                              {entry.is_completed && (
                                <Check className="h-3 w-3 stroke-[3]" />
                              )}
                            </span>
                            {entry.is_completed ? "Erledigt" : "Abhaken"}
                          </button>

                          {entry.is_completed && entry.completed_by && (
                            <span className="text-[10px] text-emerald-400/80">
                              von {entry.completed_by.display_name}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Floating Copy Toast */}
      <AnimatePresence>
        {copyToast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-2xl border border-emerald-500/40 bg-slate-950/95 px-4 py-3 text-xs font-medium text-emerald-200 shadow-2xl shadow-emerald-950/50 backdrop-blur-md"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
              <Check className="h-3.5 w-3.5" />
            </span>
            <div>
              <span className="block text-[10px] font-bold tracking-wider text-emerald-400 uppercase">
                In Zwischenablage kopiert
              </span>
              <code className="font-mono text-xs text-white">{copyToast}</code>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Management Modal */}
      <AnimatePresence>
        {manageOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setManageOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Startkapital-Vorlage &amp; Fahrzeugpools verwalten
                  </h3>
                  <p className="text-xs text-slate-400">
                    Basis-/Extra-Fahrzeuge, RP-Anzahl und Zufalls-Pools pro
                    Fraktionsart anpassen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Modal Tabs */}
              <div className="flex gap-2 border-b border-slate-800 bg-slate-950/50 px-5 py-2.5">
                <button
                  type="button"
                  onClick={() => setManageTab("PACKAGE")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    manageTab === "PACKAGE"
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                >
                  Basis- &amp; Extra-Fahrzeuge
                </button>
                <button
                  type="button"
                  onClick={() => setManageTab("POOLS")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    manageTab === "POOLS"
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                >
                  Zufalls-Pools (Gang / Mafia / MC)
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {manageError && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                    {manageError}
                  </div>
                )}

                {manageTab === "PACKAGE" ? (
                  <>
                    {/* RP Count & Slash Option */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                        <label className="block text-xs font-semibold text-slate-200">
                          Anzahl RP-Fahrzeuge (Zufall)
                        </label>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Wird pro Fraktion zufällig aus ihrem Kategorie-Pool
                          gemischt
                        </p>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={draftRpCount}
                          onChange={(e) =>
                            setDraftRpCount(parseInt(e.target.value, 10) || 0)
                          }
                          className="mt-2.5 w-28 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-white focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                        <label className="block text-xs font-semibold text-slate-200">
                          Befehl-Format beim Kopieren
                        </label>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Standard: <code>/setfacveh kürzel fahrzeug</code>
                        </p>
                        <label className="mt-3 inline-flex cursor-pointer items-center gap-2.5 text-xs text-slate-200">
                          <input
                            type="checkbox"
                            checked={draftIncludeSlash}
                            onChange={(e) =>
                              setDraftIncludeSlash(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-blue-500"
                          />
                          Mit führendem &quot;/&quot; kopieren
                        </label>
                      </div>
                    </div>

                    {/* Editable Extra Vehicles List */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                          Feste &amp; Extra-Fahrzeuge
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftExtras((prev) => [
                              ...prev,
                              {
                                id: `extra-${Date.now()}`,
                                model: "",
                                label: "",
                                count: 1,
                                enabled: true,
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-blue-500/35 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-200 hover:bg-blue-500/25"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Zeile hinzufügen
                        </button>
                      </div>

                      <div className="space-y-2">
                        {draftExtras.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                          >
                            <div className="col-span-2">
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={item.count}
                                onChange={(e) =>
                                  setDraftExtras((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? {
                                            ...x,
                                            count:
                                              parseInt(e.target.value, 10) || 1,
                                          }
                                        : x
                                    )
                                  )
                                }
                                placeholder="Anz."
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-center text-xs font-bold text-white focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                            <div className="col-span-4">
                              <input
                                type="text"
                                value={item.model}
                                onChange={(e) =>
                                  setDraftExtras((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? { ...x, model: e.target.value }
                                        : x
                                    )
                                  )
                                }
                                placeholder="Spawnname (z.B. revolter)"
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                            <div className="col-span-4">
                              <input
                                type="text"
                                value={item.label ?? ""}
                                onChange={(e) =>
                                  setDraftExtras((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? { ...x, label: e.target.value }
                                        : x
                                    )
                                  )
                                }
                                placeholder="Anzeigename (optional)"
                                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                            <div className="col-span-2 flex items-center justify-end gap-1.5">
                              <input
                                type="checkbox"
                                checked={item.enabled}
                                title="Aktiviert"
                                onChange={(e) =>
                                  setDraftExtras((prev) =>
                                    prev.map((x, i) =>
                                      i === idx
                                        ? { ...x, enabled: e.target.checked }
                                        : x
                                    )
                                  )
                                }
                                className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftExtras((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/20 hover:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-200">
                      <input
                        type="checkbox"
                        checked={draftReshuffleOpen}
                        onChange={(e) =>
                          setDraftReshuffleOpen(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                      />
                      Offene (noch nicht abgehakte) Fraktionen beim Speichern
                      direkt neu mischen
                    </label>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-400">
                        Jede Fraktionsart zieht ihre zufälligen RP-Fahrzeuge
                        ausschließlich aus ihrem eigenen Pool (Foto-Vorlage).
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftPools({
                            GANG: [...DEFAULT_VEHICLE_POOLS.GANG],
                            MAFIA: [...DEFAULT_VEHICLE_POOLS.MAFIA],
                            MC: [...DEFAULT_VEHICLE_POOLS.MC],
                            REDNECK: [...DEFAULT_VEHICLE_POOLS.REDNECK],
                            TUNER: [...DEFAULT_VEHICLE_POOLS.TUNER],
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Foto-Standard
                      </button>
                    </div>

                    {STARTKAPITAL_CATEGORIES.map((cat) => {
                      const meta = STARTKAPITAL_CATEGORY_META[cat];
                      return (
                        <div
                          key={cat}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span
                                className={`inline-block rounded-lg border px-2 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                              <span className="ml-2 text-xs text-slate-400">
                                {meta.description}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {draftPools[cat].map((model) => (
                              <span
                                key={model}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-200"
                              >
                                {model}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftPools((prev) => ({
                                      ...prev,
                                      [cat]: prev[cat].filter(
                                        (m) => m !== model
                                      ),
                                    }))
                                  }
                                  className="rounded p-0.5 text-slate-500 hover:bg-red-500/20 hover:text-red-300"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            <input
                              type="text"
                              value={newPoolModel[cat]}
                              onChange={(e) =>
                                setNewPoolModel((prev) => ({
                                  ...prev,
                                  [cat]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addModelToPool(cat);
                                }
                              }}
                              placeholder={`Fahrzeug zu ${meta.label} hinzufügen...`}
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => addModelToPool(cat)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Hinzufügen
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setManageOpen(false)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  disabled={savingManage}
                  onClick={handleSaveManage}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                >
                  {savingManage && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Einstellungen speichern
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
