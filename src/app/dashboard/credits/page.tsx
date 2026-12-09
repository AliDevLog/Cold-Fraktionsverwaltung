"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  SlidersHorizontal,
  Landmark,
  Search,
  DollarSign,
  Trash2,
  X,
  Info,
  CheckCircle2,
  Clock,
  ScrollText,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type {
  AuditLogItem,
  CreditFactionRef,
  CreditItem,
  CreditPreset,
  CreditSettingsData,
  FactionItem,
} from "@/types/app";

function formatMoney(amount: number): string {
  return (
    "$" +
    amount.toLocaleString("de-DE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export default function CreditsPage() {
  const { socket } = useRealtime();
  const [credits, setCredits] = useState<CreditItem[]>([]);
  const [badFactions, setBadFactions] = useState<CreditFactionRef[]>([]);
  const [settings, setSettings] = useState<CreditSettingsData>({
    id: "default",
    first_payment_weeks: 4,
    recurring_payment_weeks: 2,
    min_rate_percent: 25,
    extra_credit_interest_step: 5,
    presets: [
      { amount: 5000000, interestRate: 40 },
      { amount: 3000000, interestRate: 33.33 },
      { amount: 1000000, interestRate: 25 },
    ],
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "logs">("overview");
  const [creditLogs, setCreditLogs] = useState<AuditLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [logActionFilter, setLogActionFilter] = useState("all");
  const [logFactionFilter, setLogFactionFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Create Credit Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedFactionId, setSelectedFactionId] = useState("");
  const [principalInput, setPrincipalInput] = useState("5000000");
  const [interestInput, setInterestInput] = useState("40");
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Settings Modal ("Raten / Kredit verwalten")
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editFirstWeeks, setEditFirstWeeks] = useState("4");
  const [editRecurringWeeks, setEditRecurringWeeks] = useState("2");
  const [editMinPercent, setEditMinPercent] = useState("25");
  const [editExtraStep, setEditExtraStep] = useState("5");
  const [editPresets, setEditPresets] = useState<CreditPreset[]>([]);
  const [submittingSettings, setSubmittingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Payment Modal
  const [payTarget, setPayTarget] = useState<CreditItem | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const loadCredits = useCallback(async () => {
    const res = await fetch("/api/credits", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCredits(data.credits);
      setBadFactions(data.badFactions);
      if (data.settings) setSettings(data.settings);
    }
    setLoading(false);
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch("/api/credits/logs", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCreditLogs(data.logs);
      }
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCredits();
    loadLogs();
  }, [loadCredits, loadLogs]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: CreditItem) => {
      setCredits((prev) => {
        if (prev.some((c) => c.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: CreditItem) => {
      setCredits((prev) => prev.map((c) => (c.id === item.id ? item : c)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setCredits((prev) => prev.filter((c) => c.id !== id));
    };

    const onAuditNew = (log: AuditLogItem) => {
      if (
        log.action === "CREDIT_PAYMENT" ||
        log.action === "CREDIT_CREATED" ||
        log.action === "CREDIT_DELETED"
      ) {
        setCreditLogs((prev) => {
          if (prev.some((l) => l.id === log.id)) return prev;
          return [log, ...prev].slice(0, 150);
        });
      }
    };

    const onSettingsUpdated = (nextSettings: CreditSettingsData) => {
      setSettings(nextSettings);
    };

    // Live-Übernahme, wenn eine Fraktion umbenannt/geändert/deaktiviert wird!
    const onFactionUpdated = (updatedFaction: FactionItem) => {
      setCredits((prev) =>
        prev.map((c) =>
          c.faction_id === updatedFaction.id
            ? {
                ...c,
                faction: {
                  id: updatedFaction.id,
                  name: updatedFaction.name,
                  short_code: updatedFaction.short_code,
                  color_hex: updatedFaction.color_hex,
                  faction_type: updatedFaction.faction_type,
                  is_active: updatedFaction.is_active,
                },
              }
            : c
        )
      );

      setBadFactions((prev) => {
        const filtered = prev.filter((f) => f.id !== updatedFaction.id);
        if (updatedFaction.faction_type === "BAD" && updatedFaction.is_active) {
          return [
            ...filtered,
            {
              id: updatedFaction.id,
              name: updatedFaction.name,
              short_code: updatedFaction.short_code,
              color_hex: updatedFaction.color_hex,
              faction_type: updatedFaction.faction_type,
              is_active: updatedFaction.is_active,
            },
          ].sort((a, b) => a.name.localeCompare(b.name));
        }
        return filtered;
      });
    };

    const onFactionDeleted = ({ id }: { id: string }) => {
      setCredits((prev) => prev.filter((c) => c.faction_id !== id));
      setBadFactions((prev) => prev.filter((f) => f.id !== id));
    };

    socket.on("credit:created", onCreated);
    socket.on("credit:updated", onUpdated);
    socket.on("credit:deleted", onDeleted);
    socket.on("credit:settings_updated", onSettingsUpdated);
    socket.on("faction:updated", onFactionUpdated);
    socket.on("faction:deleted", onFactionDeleted);
    socket.on("audit:new", onAuditNew);

    return () => {
      socket.off("credit:created", onCreated);
      socket.off("credit:updated", onUpdated);
      socket.off("credit:deleted", onDeleted);
      socket.off("credit:settings_updated", onSettingsUpdated);
      socket.off("faction:updated", onFactionUpdated);
      socket.off("faction:deleted", onFactionDeleted);
      socket.off("audit:new", onAuditNew);
    };
  }, [socket]);

  const openCreateModal = () => {
    setSelectedFactionId(badFactions[0]?.id ?? "");
    const firstPreset = settings.presets[0] ?? {
      amount: 5000000,
      interestRate: 40,
    };
    setPrincipalInput(String(firstPreset.amount));
    setInterestInput(String(firstPreset.interestRate));
    setCreateError(null);
    setCreateOpen(true);
  };

  const openSettingsModal = () => {
    setEditFirstWeeks(String(settings.first_payment_weeks));
    setEditRecurringWeeks(String(settings.recurring_payment_weeks));
    setEditMinPercent(String(settings.min_rate_percent));
    setEditExtraStep(String(settings.extra_credit_interest_step));
    setEditPresets(settings.presets.map((p) => ({ ...p })));
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const openPaymentModal = (credit: CreditItem) => {
    const remaining = Math.max(0, credit.total_debt - credit.paid_amount);
    const minRate = Math.min(
      remaining,
      Math.round((credit.total_debt * settings.min_rate_percent) / 100)
    );
    setPayTarget(credit);
    setPayAmount(String(minRate));
    setPayError(null);
  };

  const handleCreateCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const principal = Number(principalInput);
    const interestRate = Number(interestInput);
    if (!selectedFactionId) {
      setCreateError("Bitte eine Bad-Fraktion auswählen.");
      return;
    }
    if (!Number.isFinite(principal) || principal <= 0) {
      setCreateError("Bitte eine gültige Kreditsumme eingeben.");
      return;
    }
    if (!Number.isFinite(interestRate) || interestRate < 0) {
      setCreateError("Bitte einen gültigen Zinssatz eingeben.");
      return;
    }

    setSubmittingCreate(true);
    try {
      const res = await fetch("/api/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_id: selectedFactionId,
          principal,
          interest_rate: interestRate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Kredit konnte nicht erstellt werden.");
        setSubmittingCreate(false);
        return;
      }
      setCreateOpen(false);
    } catch {
      setCreateError("Netzwerkfehler.");
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSubmittingSettings(true);

    try {
      const res = await fetch("/api/credits/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_payment_weeks: Number(editFirstWeeks),
          recurring_payment_weeks: Number(editRecurringWeeks),
          min_rate_percent: Number(editMinPercent),
          extra_credit_interest_step: Number(editExtraStep),
          presets: editPresets.map((p) => ({
            amount: Number(p.amount),
            interestRate: Number(p.interestRate),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsError(
          data.error || "Einstellungen konnten nicht gespeichert werden."
        );
        setSubmittingSettings(false);
        return;
      }
      setSettings(data.settings);
      setSettingsOpen(false);
    } catch {
      setSettingsError("Netzwerkfehler.");
    } finally {
      setSubmittingSettings(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPayError(null);

    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPayError("Bitte einen gültigen Betrag eingeben.");
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await fetch(`/api/credits/${payTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_amount: amount }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || "Zahlung fehlgeschlagen.");
        setSubmittingPay(false);
        return;
      }
      setPayTarget(null);
    } catch {
      setPayError("Netzwerkfehler.");
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleDeleteCredit = async (item: CreditItem) => {
    if (
      !window.confirm(
        `Kredit von „${item.faction?.name ?? "Fraktion"}“ wirklich löschen?`
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/credits/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const filteredCredits = credits.filter(
    (c) =>
      c.faction?.name.toLowerCase().includes(search.toLowerCase()) ||
      c.faction?.short_code.toLowerCase().includes(search.toLowerCase())
  );

  const filteredLogs = creditLogs.filter((log) => {
    const details = (log.details ?? {}) as Record<string, unknown>;
    const factionName = String(details.faction_name ?? "");
    const actorName = log.actor?.display_name ?? "";
    const matchesAction =
      logActionFilter === "all" || log.action === logActionFilter;
    const matchesFaction =
      logFactionFilter === "all" ||
      factionName.toLowerCase() === logFactionFilter.toLowerCase();
    const matchesSearch =
      factionName.toLowerCase().includes(logSearch.toLowerCase()) ||
      actorName.toLowerCase().includes(logSearch.toLowerCase());
    return matchesAction && matchesFaction && matchesSearch;
  });

  const selectedFactionHasOpenCredit = credits.some(
    (c) => c.faction_id === selectedFactionId && c.status === "OPEN"
  );

  const previewPrincipal = Number(principalInput) || 0;
  const previewInterestRate = Number(interestInput) || 0;
  const previewInterestAmount = Math.round(
    (previewPrincipal * previewInterestRate) / 100
  );
  const previewTotalDebt = previewPrincipal + previewInterestAmount;

  return (
    <div className="space-y-6">
      {/* Header mit beiden Buttons nebeneinander */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Kredite ({badFactions.length} Bad-Fraktionen)
          </h2>
          <p className="text-xs text-slate-400">
            Exklusiv für Bad-Fraktionen · 1. Rate nach{" "}
            {settings.first_payment_weeks} Wochen, danach alle{" "}
            {settings.recurring_payment_weeks} Wochen
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={openSettingsModal}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <SlidersHorizontal className="h-4 w-4 text-amber-400" />
            Raten / Kredit verwalten
          </button>

          <button
            onClick={openCreateModal}
            disabled={badFactions.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Kredit erstellen
          </button>
        </div>
      </div>

      {/* Reiter: Kredite-Übersicht vs. Zahlungs-Logs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            activeTab === "overview"
              ? "border-blue-500/40 bg-blue-600/20 text-blue-300"
              : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
          }`}
        >
          <Landmark className="h-3.5 w-3.5" />
          Kredite-Übersicht
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
            activeTab === "logs"
              ? "border-blue-500/40 bg-blue-600/20 text-blue-300"
              : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
          }`}
        >
          <ScrollText className="h-3.5 w-3.5" />
          Zahlungs-Logs ({creditLogs.length})
        </button>
      </div>

      {activeTab === "logs" ? (
        <div className="space-y-4">
          {/* Search & Filter Bar for Logs */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Nach Fraktion oder Mitarbeiter suchen..."
                className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <select
              value={logFactionFilter}
              onChange={(e) => setLogFactionFilter(e.target.value)}
              className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Alle Fraktionen</option>
              {badFactions.map((f) => (
                <option key={f.id} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>

            <select
              value={logActionFilter}
              onChange={(e) => setLogActionFilter(e.target.value)}
              className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Alle Aktionen</option>
              <option value="CREDIT_PAYMENT">Rate gezahlt</option>
              <option value="CREDIT_CREATED">Kredit erstellt</option>
              <option value="CREDIT_DELETED">Kredit gelöscht</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3.5">Zeitpunkt</th>
                    <th className="px-4 py-3.5">Fraktion</th>
                    <th className="px-4 py-3.5">Aktion</th>
                    <th className="px-4 py-3.5">Betrag</th>
                    <th className="px-4 py-3.5">Restschuld danach</th>
                    <th className="px-4 py-3.5">Gebucht von</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {logsLoading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-400"
                      >
                        Lade Zahlungs-Logs...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-slate-400"
                      >
                        Keine passenden Logs gefunden.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const d = (log.details ?? {}) as Record<string, unknown>;
                      const factionName = String(d.faction_name ?? "–");
                      const paymentAmt =
                        typeof d.payment_amount === "number"
                          ? d.payment_amount
                          : typeof d.principal === "number"
                            ? d.principal
                            : null;
                      const remaining =
                        typeof d.remaining === "number"
                          ? d.remaining
                          : typeof d.total_debt === "number"
                            ? d.total_debt
                            : null;

                      const badge =
                        log.action === "CREDIT_PAYMENT"
                          ? {
                              label: "Rate gezahlt",
                              cls: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
                            }
                          : log.action === "CREDIT_CREATED"
                            ? {
                                label: "Kredit erstellt",
                                cls: "border-blue-500/35 bg-blue-500/15 text-blue-300",
                              }
                            : {
                                label: "Kredit gelöscht",
                                cls: "border-red-500/35 bg-red-500/15 text-red-300",
                              };

                      return (
                        <tr
                          key={log.id}
                          className="transition hover:bg-slate-800/30"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-400">
                            {new Date(log.created_at).toLocaleString("de-DE")}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-white">
                            {factionName}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-mono text-emerald-300">
                            {paymentAmt !== null ? formatMoney(paymentAmt) : "–"}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-slate-300">
                            {remaining !== null ? formatMoney(remaining) : "–"}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-300">
                            {log.actor?.display_name ?? "Unbekannt"}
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
      ) : (
        <>

      {/* Konditionen & Information (wie Vorlage) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <h3 className="mb-3 text-sm font-semibold text-white">
            Zinsen & Kredit-Pakete
          </h3>
          <div className="divide-y divide-slate-800/70">
            {settings.presets.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <span className="font-mono font-semibold text-amber-300">
                  {p.interestRate.toLocaleString("de-DE", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  % Zinsen
                </span>
                <span className="font-mono font-bold text-white">
                  {formatMoney(p.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Info className="h-4 w-4 text-blue-400" />
            Information & Ratenplan
          </h3>
          <div className="space-y-2 text-xs leading-relaxed text-slate-300">
            <p>
              Ein Kredit erstmal, alles andere wird im RP verhandelt.
              Mindestens{" "}
              <strong className="text-amber-300">
                {settings.extra_credit_interest_step}% mehr Zinsen
              </strong>{" "}
              bei weiteren Krediten.
            </p>
            <p>
              <strong className="text-white">
                {settings.min_rate_percent}% des Gesamtkredites
              </strong>{" "}
              müssen nach der 1. Zahlung (in{" "}
              <strong className="text-blue-300">
                {settings.first_payment_weeks} Wochen
              </strong>
              ) alle{" "}
              <strong className="text-blue-300">
                {settings.recurring_payment_weeks} Wochen
              </strong>{" "}
              zurückgezahlt werden.
            </p>
            <div className="mt-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
              <strong className="text-slate-200">
                Starterpack Fraktionen:
              </strong>{" "}
              1 Leaderschafter, 3 Burritos, 13-14 RP Karren, 1 journey2, 100k
              Startgeld
            </div>
          </div>
        </div>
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
          placeholder="Nach Bad-Fraktion oder Kürzel suchen..."
          className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Credits Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/70 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3.5">Fraktion</th>
                <th className="px-4 py-3.5">Kreditsumme</th>
                <th className="px-4 py-3.5">Zinssatz</th>
                <th className="px-4 py-3.5">Zinsen (Betrag)</th>
                <th className="px-4 py-3.5">Gesamtschuld</th>
                <th className="px-4 py-3.5">Bereits gezahlt</th>
                <th className="px-4 py-3.5">Restschuld</th>
                <th className="px-4 py-3.5">Nächste Rate</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    Lade Kredite...
                  </td>
                </tr>
              ) : filteredCredits.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-slate-400"
                  >
                    <Landmark className="mx-auto mb-2 h-7 w-7 text-slate-600" />
                    Noch keine Kredite eingetragen.
                  </td>
                </tr>
              ) : (
                filteredCredits.map((c) => {
                  const remaining = Math.max(0, c.total_debt - c.paid_amount);
                  const isPaid = c.status === "PAID" || remaining <= 0;
                  const isOverdue =
                    !isPaid && new Date(c.next_due_at).getTime() <= nowMs;

                  return (
                    <tr
                      key={c.id}
                      className={`transition hover:bg-slate-800/30 ${
                        isOverdue ? "bg-red-950/20" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 font-semibold text-white">
                        <div className="flex items-center gap-2">
                          <span
                            style={{
                              backgroundColor: c.faction?.color_hex ?? "#ef4444",
                            }}
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                          />
                          <span>{c.faction?.name ?? "Unbekannt"}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-200">
                        {formatMoney(c.principal)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-amber-300">
                        {c.interest_rate.toLocaleString("de-DE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                        %
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">
                        {formatMoney(c.interest_amount)}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-white">
                        {formatMoney(c.total_debt)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-emerald-300">
                        {formatMoney(c.paid_amount)}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-bold text-rose-300">
                        {formatMoney(remaining)}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {isPaid ? (
                          <span className="text-slate-500">–</span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isOverdue
                                ? "animate-pulse font-bold text-red-400"
                                : "text-slate-300"
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            {new Date(c.next_due_at).toLocaleDateString(
                              "de-DE"
                            )}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Abbezahlt
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                            Offen
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!isPaid && (
                            <button
                              onClick={() => openPaymentModal(c)}
                              title="Rate / Zahlung buchen"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <DollarSign className="h-3.5 w-3.5" />
                              Rate
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteCredit(c)}
                            title="Kredit löschen"
                            className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* Modal: Kredit erstellen */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => !submittingCreate && setCreateOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Kredit erstellen
                  </h3>
                  <p className="text-xs text-slate-400">
                    Nur für aktive Bad-Fraktionen verfügbar
                  </p>
                </div>
                <button
                  onClick={() => !submittingCreate && setCreateOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {createError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateCredit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Bad-Fraktion *
                  </label>
                  <select
                    required
                    value={selectedFactionId}
                    onChange={(e) => setSelectedFactionId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    {badFactions.map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.short_code}] {f.name}
                      </option>
                    ))}
                  </select>
                  {selectedFactionHasOpenCredit && (
                    <p className="mt-1.5 text-xs text-amber-300">
                      Hinweis: Diese Fraktion hat bereits einen offenen Kredit
                      (mindestens +{settings.extra_credit_interest_step}% mehr
                      Zinsen bei weiteren Krediten).
                    </p>
                  )}
                </div>

                {/* Schnell-Auswahl Pakete */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Kredit-Paket wählen
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {settings.presets.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPrincipalInput(String(p.amount));
                          setInterestInput(String(p.interestRate));
                        }}
                        className={`rounded-xl border p-2.5 text-center transition ${
                          Number(principalInput) === p.amount &&
                          Number(interestInput) === p.interestRate
                            ? "border-blue-500 bg-blue-500/20 text-white"
                            : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div className="font-mono text-xs font-bold">
                          ${(p.amount / 1_000_000).toLocaleString("de-DE")} Mio
                        </div>
                        <div className="text-[11px] text-amber-300">
                          {p.interestRate}% Zinsen
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Kreditsumme ($) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="1"
                      value={principalInput}
                      onChange={(e) => setPrincipalInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Zinssatz (%) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      step="0.01"
                      value={interestInput}
                      onChange={(e) => setInterestInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Calculation Preview */}
                <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Zinsen (Betrag):</span>
                    <span className="font-mono text-amber-300">
                      {formatMoney(previewInterestAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-white">
                    <span>Gesamtschuld:</span>
                    <span className="font-mono">
                      {formatMoney(previewTotalDebt)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-1.5 text-[11px] text-blue-300">
                    <span>1. Rate fällig in:</span>
                    <span>
                      {settings.first_payment_weeks} Wochen (danach alle{" "}
                      {settings.recurring_payment_weeks} Wochen)
                    </span>
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={submittingCreate}
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCreate}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    {submittingCreate ? "Erstelle..." : "Kredit eintragen"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Raten / Kredit verwalten */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => !submittingSettings && setSettingsOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Raten & Kredit-Konditionen verwalten
                  </h3>
                  <p className="text-xs text-slate-400">
                    Zinsen, Kredit-Pakete, 1. Zahlung & Folgezahlungen anpassen
                  </p>
                </div>
                <button
                  onClick={() => !submittingSettings && setSettingsOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {settingsError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {settingsError}
                </div>
              )}

              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      1. Zahlung (Wochen)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={52}
                      value={editFirstWeeks}
                      onChange={(e) => setEditFirstWeeks(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Folgezahlungen (alle X Wochen)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={52}
                      value={editRecurringWeeks}
                      onChange={(e) => setEditRecurringWeeks(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Mindest-Rate (%)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={100}
                      step="0.5"
                      value={editMinPercent}
                      onChange={(e) => setEditMinPercent(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Aufschlag Folgekredit (%)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={100}
                      step="0.5"
                      value={editExtraStep}
                      onChange={(e) => setEditExtraStep(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Kredit-Pakete */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Kredit-Pakete (Zinsen & Summe)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditPresets((prev) => [
                          ...prev,
                          { amount: 1000000, interestRate: 25 },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2 py-1 text-xs font-semibold text-blue-300 hover:bg-blue-500/25"
                    >
                      <Plus className="h-3 w-3" />
                      Paket
                    </button>
                  </div>

                  <div className="space-y-2">
                    {editPresets.map((p, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="number"
                          required
                          min={0}
                          step="0.01"
                          value={p.interestRate}
                          onChange={(e) =>
                            setEditPresets((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? {
                                      ...x,
                                      interestRate: Number(e.target.value),
                                    }
                                  : x
                              )
                            )
                          }
                          placeholder="Zinsen %"
                          className="w-28 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-amber-300 focus:border-blue-500 focus:outline-none"
                        />
                        <input
                          type="number"
                          required
                          min={1}
                          step="1"
                          value={p.amount}
                          onChange={(e) =>
                            setEditPresets((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, amount: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          placeholder="Summe $"
                          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                        />
                        {editPresets.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditPresets((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-400 hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={submittingSettings}
                    onClick={() => setSettingsOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submittingSettings}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
                  >
                    {submittingSettings ? "Speichere..." : "Einstellungen speichern"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Rate / Zahlung verbuchen */}
      <AnimatePresence>
        {payTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => !submittingPay && setPayTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Rate / Zahlung buchen
                  </h3>
                  <p className="text-xs text-slate-400">
                    {payTarget.faction?.name} · Restschuld:{" "}
                    {formatMoney(
                      Math.max(0, payTarget.total_debt - payTarget.paid_amount)
                    )}
                  </p>
                </div>
                <button
                  onClick={() => !submittingPay && setPayTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {payError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {payError}
                </div>
              )}

              <form onSubmit={handleRecordPayment} className="space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const remaining = Math.max(
                        0,
                        payTarget.total_debt - payTarget.paid_amount
                      );
                      const minRate = Math.min(
                        remaining,
                        Math.round(
                          (payTarget.total_debt * settings.min_rate_percent) /
                            100
                        )
                      );
                      setPayAmount(String(minRate));
                    }}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    {settings.min_rate_percent}% Mindest-Rate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPayAmount(
                        String(
                          Math.max(
                            0,
                            payTarget.total_debt - payTarget.paid_amount
                          )
                        )
                      )
                    }
                    className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    Komplett abbezahlen
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Zahlungsbetrag ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="1"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={submittingPay}
                    onClick={() => setPayTarget(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPay}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                  >
                    {submittingPay ? "Buche..." : "Zahlung buchen"}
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
