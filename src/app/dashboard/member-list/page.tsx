"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Users,
  Flag,
  ClipboardPaste,
  Save,
  Copy,
  Check,
  Trash2,
  X,
  Loader2,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Clock,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { FactionMemberListItem, FactionType } from "@/types/app";

type TypeFilter = "ALL" | FactionType;

const FACTION_TYPE_META: Record<
  FactionType,
  { label: string; badgeClass: string }
> = {
  BAD: {
    label: "Bad",
    badgeClass: "border-red-500/35 bg-red-500/15 text-red-300",
  },
  NEUTRAL: {
    label: "Neutral",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
  },
  STATE: {
    label: "Staat",
    badgeClass: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
};

function parseLinesToMembers(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 1000);
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return text;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);

  return (
    <>
      {before}
      <mark className="rounded bg-blue-500/30 px-0.5 text-blue-100">
        {match}
      </mark>
      {after}
    </>
  );
}

export default function MemberListPage() {
  const { socket } = useRealtime();

  const [factions, setFactions] = useState<FactionMemberListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedFactionId, setSelectedFactionId] = useState<string | null>(
    null
  );
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Left-panel filters
  const [factionSearch, setFactionSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [showArchived, setShowArchived] = useState(false);

  // Right-panel member search & bulk editor
  const [memberSearch, setMemberSearch] = useState("");
  const [draftText, setDraftText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const fetchMemberLists = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/member-lists", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Fehler beim Laden der Member-Listen");
      }
      const list: FactionMemberListItem[] = data.factions ?? [];
      setFactions(list);
      setSelectedFactionId((prev) => {
        if (prev && list.some((f) => f.id === prev)) return prev;
        const firstActive = list.find((f) => f.is_active) ?? list[0];
        return firstActive?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unbekannter Fehler");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMemberLists();
  }, [fetchMemberLists]);

  useEffect(() => {
    if (!socket) return;

    const onMemberListUpdated = (updated: FactionMemberListItem) => {
      setFactions((prev) =>
        prev.map((f) => (f.id === updated.id ? updated : f))
      );
    };

    const onFactionChanged = () => {
      fetchMemberLists();
    };

    socket.on("member-list:updated", onMemberListUpdated);
    socket.on("faction:created", onFactionChanged);
    socket.on("faction:updated", onFactionChanged);
    socket.on("faction:deleted", onFactionChanged);

    return () => {
      socket.off("member-list:updated", onMemberListUpdated);
      socket.off("faction:created", onFactionChanged);
      socket.off("faction:updated", onFactionChanged);
      socket.off("faction:deleted", onFactionChanged);
    };
  }, [socket, fetchMemberLists]);

  const selectedFaction = useMemo(
    () => factions.find((f) => f.id === selectedFactionId) ?? null,
    [factions, selectedFactionId]
  );

  // Sync draftText when switching factions
  useEffect(() => {
    if (selectedFaction) {
      setDraftText(selectedFaction.members.join("\n"));
      setMemberSearch("");
      setSaveMessage(null);
      setConfirmClear(false);
    } else {
      setDraftText("");
    }
  }, [selectedFaction?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredFactions = useMemo(() => {
    const q = factionSearch.trim().toLowerCase();
    return factions.filter((f) => {
      if (!showArchived && !f.is_active) return false;
      if (typeFilter !== "ALL" && f.faction_type !== typeFilter) return false;
      if (!q) return true;
      const matchesFaction =
        f.name.toLowerCase().includes(q) ||
        f.short_code.toLowerCase().includes(q);
      const matchesMember = f.members.some((m) =>
        m.toLowerCase().includes(q)
      );
      return matchesFaction || matchesMember;
    });
  }, [factions, factionSearch, typeFilter, showArchived]);

  const draftMembers = useMemo(
    () => parseLinesToMembers(draftText),
    [draftText]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedFaction) return false;
    const saved = selectedFaction.members;
    if (saved.length !== draftMembers.length) return true;
    return saved.some((m, i) => m !== draftMembers[i]);
  }, [selectedFaction, draftMembers]);

  const filteredMembers = useMemo(() => {
    if (!selectedFaction) return [];
    const q = memberSearch.trim().toLowerCase();
    return selectedFaction.members
      .map((member, index) => ({ member, index }))
      .filter(({ member }) => !q || member.toLowerCase().includes(q));
  }, [selectedFaction, memberSearch]);

  const totalMembersCount = useMemo(
    () =>
      factions
        .filter((f) => f.is_active)
        .reduce((sum, f) => sum + f.members.length, 0),
    [factions]
  );

  const saveMembersForFaction = useCallback(
    async (factionId: string, members: string[]) => {
      setSaving(true);
      setError(null);
      setSaveMessage(null);
      try {
        const res = await fetch(`/api/member-lists/${factionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ members }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Member-Liste konnte nicht gespeichert werden"
          );
        }
        const updated: FactionMemberListItem = data.faction;
        setFactions((prev) =>
          prev.map((f) => (f.id === updated.id ? updated : f))
        );
        setDraftText(updated.members.join("\n"));
        setSaveMessage(
          `${updated.members.length} Member gespeichert`
        );
        setTimeout(() => setSaveMessage(null), 3000);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Fehler beim Speichern");
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const handleSaveDraft = () => {
    if (!selectedFaction) return;
    saveMembersForFaction(selectedFaction.id, draftMembers);
  };

  const handleRemoveSingleMember = (indexToRemove: number) => {
    if (!selectedFaction) return;
    const next = selectedFaction.members.filter(
      (_, idx) => idx !== indexToRemove
    );
    saveMembersForFaction(selectedFaction.id, next);
  };

  const handleClearList = () => {
    if (!selectedFaction) return;
    setConfirmClear(false);
    setDraftText("");
    saveMembersForFaction(selectedFaction.id, []);
  };

  const handleDeduplicateDraft = () => {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const line of draftMembers) {
      const key = line.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(line);
      }
    }
    setDraftText(unique.join("\n"));
  };

  const handleResetDraft = () => {
    if (!selectedFaction) return;
    setDraftText(selectedFaction.members.join("\n"));
  };

  const handleCopyAll = async () => {
    if (!selectedFaction || selectedFaction.members.length === 0) return;
    try {
      await navigator.clipboard.writeText(selectedFaction.members.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSelectFaction = (id: string) => {
    setSelectedFactionId(id);
    setMobileShowDetail(true);
  };

  if (loading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
          <p className="text-sm text-slate-400">
            Fraktionen &amp; Member-Listen werden geladen...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="fv-card flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/15 text-blue-300">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Member Liste</h1>
            <p className="text-xs text-slate-400">
              Fraktion öffnen, Member suchen oder komplette Listen direkt per{" "}
              <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
                Strg+V
              </kbd>{" "}
              einfügen
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-300">
            <span className="text-slate-500">Aktive Fraktionen: </span>
            <span className="font-semibold text-white">
              {factions.filter((f) => f.is_active).length}
            </span>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-slate-300">
            <span className="text-slate-500">Eingetragene Member: </span>
            <span className="font-semibold text-blue-300">
              {totalMembersCount}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-300/70 hover:text-red-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Faction Selector */}
        <div
          className={`lg:col-span-4 ${
            mobileShowDetail ? "hidden lg:block" : "block"
          }`}
        >
          <div className="fv-card flex flex-col rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Fraktionen auswählen
              </h2>
              <span className="rounded-lg bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                {filteredFactions.length}
              </span>
            </div>

            {/* Search across factions & members */}
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={factionSearch}
                onChange={(e) => setFactionSearch(e.target.value)}
                placeholder="Fraktion oder Member suchen..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2 pr-8 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-blue-500/60 focus:outline-none"
              />
              {factionSearch && (
                <button
                  type="button"
                  onClick={() => setFactionSearch("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Type Filter Pills */}
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "ALL", label: "Alle" },
                  { key: "BAD", label: "Bad" },
                  { key: "NEUTRAL", label: "Neutral" },
                  { key: "STATE", label: "Staat" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    typeFilter === tab.key
                      ? "border-blue-500/40 bg-blue-500/20 text-blue-200"
                      : "border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`ml-auto rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  showArchived
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                    : "border-slate-800 bg-slate-950/50 text-slate-500 hover:text-slate-300"
                }`}
              >
                Archiv
              </button>
            </div>

            {/* Faction List */}
            <div className="max-h-[620px] space-y-1.5 overflow-y-auto pr-1">
              {filteredFactions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center text-xs text-slate-500">
                  Keine passenden Fraktionen gefunden.
                </div>
              ) : (
                filteredFactions.map((faction) => {
                  const isSelected = faction.id === selectedFactionId;
                  const typeMeta =
                    FACTION_TYPE_META[faction.faction_type] ??
                    FACTION_TYPE_META.BAD;
                  const q = factionSearch.trim().toLowerCase();
                  const memberMatches = q
                    ? faction.members.filter((m) =>
                        m.toLowerCase().includes(q)
                      ).length
                    : 0;

                  return (
                    <button
                      key={faction.id}
                      type="button"
                      onClick={() => handleSelectFaction(faction.id)}
                      className={`group flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                        isSelected
                          ? "border-blue-500/40 bg-blue-500/15 shadow-sm"
                          : "border-slate-800/70 bg-slate-950/50 hover:border-slate-700 hover:bg-slate-900/80"
                      }`}
                    >
                      <span
                        className="h-8 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: faction.color_hex || "#3b82f6" }}
                      />
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                        {faction.logo_url ? (
                          <img
                            src={faction.logo_url}
                            alt={faction.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Flag
                            className="h-4 w-4"
                            style={{ color: faction.color_hex || "#60a5fa" }}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-white">
                            {faction.name}
                          </span>
                          {!faction.is_active && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-400">
                              Archiv
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                          <span className="font-mono text-slate-300">
                            {faction.short_code}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0 text-[10px] ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.label}
                          </span>
                          {memberMatches > 0 && (
                            <span className="rounded bg-blue-500/20 px-1.5 py-0 text-[10px] font-semibold text-blue-300">
                              {memberMatches} Treffer
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                            faction.members.length > 0
                              ? "bg-slate-800/90 text-slate-200"
                              : "bg-slate-900/80 text-slate-500"
                          }`}
                        >
                          {faction.members.length}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Opened Faction Member List + Bulk Paste */}
        <div
          className={`lg:col-span-8 ${
            mobileShowDetail ? "block" : "hidden lg:block"
          }`}
        >
          {!selectedFaction ? (
            <div className="fv-card flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/70 p-8 text-center backdrop-blur-xl">
              <Users className="mb-3 h-10 w-10 text-slate-600" />
              <p className="text-sm font-medium text-slate-300">
                Keine Fraktion ausgewählt
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Wähle links eine Fraktion aus, um ihre Member-Liste zu öffnen
                und zu bearbeiten.
              </p>
            </div>
          ) : (
            <motion.div
              key={selectedFaction.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="fv-card rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 backdrop-blur-xl"
            >
              {/* Faction Detail Header */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 text-slate-300 hover:bg-slate-800 lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950"
                    style={{
                      boxShadow: `0 0 18px -6px ${selectedFaction.color_hex || "#3b82f6"}`,
                    }}
                  >
                    {selectedFaction.logo_url ? (
                      <img
                        src={selectedFaction.logo_url}
                        alt={selectedFaction.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Flag
                        className="h-5 w-5"
                        style={{
                          color: selectedFaction.color_hex || "#60a5fa",
                        }}
                      />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-white">
                        {selectedFaction.name}
                      </h2>
                      <span className="rounded-md border border-slate-700 bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                        {selectedFaction.short_code}
                      </span>
                      <span className="rounded-md border border-blue-500/30 bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-300">
                        {selectedFaction.members.length} Member
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      {selectedFaction.updated_at ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-500" />
                          Zuletzt aktualisiert:{" "}
                          {new Date(selectedFaction.updated_at).toLocaleString(
                            "de-DE"
                          )}
                          {selectedFaction.updated_by && (
                            <>
                              {" "}
                              von{" "}
                              <strong className="text-slate-300">
                                {selectedFaction.updated_by.display_name}
                              </strong>
                            </>
                          )}
                        </span>
                      ) : (
                        <span>Noch keine Member-Liste gespeichert</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAll}
                    disabled={selectedFaction.members.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Kopiert
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Kopieren
                      </>
                    )}
                  </button>

                  {selectedFaction.members.length > 0 &&
                    (confirmClear ? (
                      <div className="flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/10 px-2.5 py-1.5">
                        <span className="text-[11px] text-red-200">
                          Alle löschen?
                        </span>
                        <button
                          type="button"
                          onClick={handleClearList}
                          disabled={saving}
                          className="rounded-lg bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-500"
                        >
                          Ja
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-700"
                        >
                          Nein
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 transition hover:border-red-500/40 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Leeren
                      </button>
                    ))}
                </div>
              </div>

              {/* Split Content: Searchable Member List + Bulk Textarea */}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {/* Left: Search & Current Members */}
                <div className="flex flex-col rounded-xl border border-slate-800/80 bg-slate-950/50 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                      Gespeicherte Member ({filteredMembers.length}
                      {memberSearch.trim()
                        ? ` / ${selectedFaction.members.length}`
                        : ""}
                      )
                    </h3>
                  </div>

                  {/* Member Search Bar */}
                  <div className="relative mb-3">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Member suchen..."
                      className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2 pr-8 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-blue-500/60 focus:outline-none"
                    />
                    {memberSearch && (
                      <button
                        type="button"
                        onClick={() => setMemberSearch("")}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Member Rows */}
                  <div className="max-h-[440px] flex-1 space-y-1.5 overflow-y-auto pr-1">
                    {selectedFaction.members.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 py-12 text-center">
                        <ClipboardPaste className="mb-2 h-7 w-7 text-slate-600" />
                        <p className="text-xs font-medium text-slate-400">
                          Noch keine Member eingetragen
                        </p>
                        <p className="mt-1 max-w-[230px] text-[11px] text-slate-500">
                          Füge rechts deine gesamte Liste auf einmal per Strg+V
                          ein und speichere sie.
                        </p>
                      </div>
                    ) : filteredMembers.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 py-10 text-center text-xs text-slate-500">
                        Kein Member passt zu &bdquo;{memberSearch}&ldquo;.
                      </div>
                    ) : (
                      filteredMembers.map(({ member, index }) => (
                        <div
                          key={`${index}-${member}`}
                          className="group flex items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-slate-900/60 px-3 py-2 text-sm text-slate-200 transition hover:border-slate-700"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="w-7 shrink-0 font-mono text-[11px] text-slate-500">
                              #{index + 1}
                            </span>
                            <span className="truncate">
                              {highlightMatch(member, memberSearch)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSingleMember(index)}
                            disabled={saving}
                            title="Member entfernen"
                            className="shrink-0 rounded-md p-1 text-slate-500 opacity-0 transition group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Right: Bulk Textarea (Ctrl+V) */}
                <div className="flex flex-col rounded-xl border border-slate-800/80 bg-slate-950/50 p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-400 uppercase">
                      <ClipboardPaste className="h-3.5 w-3.5 text-blue-400" />
                      Massen-Eingabe (Textfeld)
                    </h3>
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                      {draftMembers.length} Zeilen erkannt
                    </span>
                  </div>

                  <p className="mb-3 text-[11px] leading-relaxed text-slate-400">
                    Füge deine komplette Member-Liste direkt mit{" "}
                    <strong className="text-slate-200">Strg+V</strong> ein
                    (ein Member pro Zeile). Du kannst auch direkt mehrere
                    Zeilen bearbeiten oder löschen.
                  </p>

                  <textarea
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                        e.preventDefault();
                        handleSaveDraft();
                      }
                    }}
                    rows={15}
                    placeholder={
                      "Member hier Zeile für Zeile einfügen (Strg+V)...\nMax Mustermann\nErika Musterfrau | Rang 10\nJohn Doe"
                    }
                    className="min-h-[340px] w-full flex-1 resize-y rounded-xl border border-slate-800 bg-slate-900/90 p-3 font-mono text-xs leading-6 text-slate-100 placeholder-slate-600 focus:border-blue-500/60 focus:outline-none"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeduplicateDraft}
                        disabled={draftMembers.length < 2}
                        title="Doppelte Einträge im Textfeld entfernen"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Sparkles className="h-3 w-3 text-amber-400" />
                        Duplikate entfernen
                      </button>

                      {hasUnsavedChanges && (
                        <button
                          type="button"
                          onClick={handleResetDraft}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Zurücksetzen
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {saveMessage && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                          {saveMessage}
                        </span>
                      )}
                      {hasUnsavedChanges && !saveMessage && (
                        <span className="text-[11px] font-medium text-amber-300">
                          Ungespeicherte Änderungen
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={saving || !hasUnsavedChanges}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {saving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Member-Liste speichern
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
