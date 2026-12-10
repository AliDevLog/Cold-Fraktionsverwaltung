"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  UserX,
  Clock,
  ShieldAlert,
  Link2,
  ExternalLink,
  Image as ImageIcon,
  Pencil,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { LeaderBanItem } from "@/types/app";

export default function LeaderBansPage() {
  const { socket } = useRealtime();
  const [bans, setBans] = useState<LeaderBanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "expired">(
    "all"
  );
  const [error, setError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBan, setEditingBan] = useState<LeaderBanItem | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [discordTag, setDiscordTag] = useState("");
  const [faction, setFaction] = useState("");
  const [isPermanent, setIsPermanent] = useState(false);
  const [expireDate, setExpireDate] = useState("");
  const [expireTime, setExpireTime] = useState("18:00");
  const [reason, setReason] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadBans = useCallback(async () => {
    const res = await fetch("/api/leader-bans", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setBans(data.bans);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadBans();
  }, [loadBans]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: LeaderBanItem) => {
      setBans((prev) => {
        if (prev.some((b) => b.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: LeaderBanItem) => {
      setBans((prev) => prev.map((b) => (b.id === item.id ? item : b)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setBans((prev) => prev.filter((b) => b.id !== id));
    };

    socket.on("leader_ban:created", onCreated);
    socket.on("leader_ban:updated", onUpdated);
    socket.on("leader_ban:deleted", onDeleted);

    return () => {
      socket.off("leader_ban:created", onCreated);
      socket.off("leader_ban:updated", onUpdated);
      socket.off("leader_ban:deleted", onDeleted);
    };
  }, [socket]);

  const resetModal = () => {
    setEditingBan(null);
    setPlayerName("");
    setDiscordTag("");
    setFaction("");
    setIsPermanent(false);
    setExpireDate("");
    setExpireTime("18:00");
    setReason("");
    setLinkUrl("");
    setImageUrl(null);
    setModalError(null);
  };

  const openEditModal = (item: LeaderBanItem) => {
    setEditingBan(item);
    setPlayerName(item.player_name);
    setDiscordTag(item.discord_tag);
    setFaction(item.faction);
    if (item.expires_at) {
      const dt = new Date(item.expires_at);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      const hh = String(dt.getHours()).padStart(2, "0");
      const mm = String(dt.getMinutes()).padStart(2, "0");
      setIsPermanent(false);
      setExpireDate(`${y}-${m}-${d}`);
      setExpireTime(`${hh}:${mm}`);
    } else {
      setIsPermanent(true);
      setExpireDate("");
      setExpireTime("18:00");
    }
    setReason(item.reason);
    setLinkUrl(item.link_url ?? "");
    setImageUrl(item.image_url);
    setModalError(null);
    setModalOpen(true);
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setModalError("Das Bild darf maximal 8 MB groß sein.");
      return;
    }

    setModalError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/leader-bans/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Bild-Upload fehlgeschlagen.");
      } else {
        setImageUrl(data.url);
      }
    } catch {
      setModalError("Netzwerkfehler beim Bild-Upload.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    try {
      let expiresAt: string | null = null;
      let durationLabel = "Permanent";

      if (!isPermanent) {
        if (!expireDate) {
          setModalError("Bitte ein Ablaufdatum angeben oder Permanent wählen.");
          setSubmitting(false);
          return;
        }
        const dt = new Date(`${expireDate}T${expireTime || "18:00"}:00`);
        if (Number.isNaN(dt.getTime())) {
          setModalError("Bitte gültiges Datum und Uhrzeit angeben.");
          setSubmitting(false);
          return;
        }
        expiresAt = dt.toISOString();
        durationLabel = `Bis ${dt.toLocaleString("de-DE", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })}`;
      }

      const url = editingBan
        ? `/api/leader-bans/${editingBan.id}`
        : "/api/leader-bans";
      const method = editingBan ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: playerName,
          discord_tag: discordTag,
          faction,
          duration: durationLabel,
          expires_at: expiresAt,
          reason,
          link_url: linkUrl || null,
          image_url: imageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Eintrag konnte nicht gespeichert werden.");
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

  const handleDelete = async (item: LeaderBanItem) => {
    if (
      !window.confirm(
        `Leadersperre für „${item.player_name}“ wirklich löschen?`
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/leader-bans/${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const isBanExpired = (item: LeaderBanItem) =>
    item.expires_at !== null && new Date(item.expires_at).getTime() <= nowMs;

  const filtered = bans.filter((b) => {
    const matchesSearch =
      b.player_name.toLowerCase().includes(search.toLowerCase()) ||
      b.discord_tag.toLowerCase().includes(search.toLowerCase()) ||
      b.faction.toLowerCase().includes(search.toLowerCase()) ||
      b.reason.toLowerCase().includes(search.toLowerCase());
    const expired = isBanExpired(b);
    const matchesStatus =
      statusFilter === "all"
        ? true
        : statusFilter === "expired"
          ? expired
          : !expired;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Leadersperren ({bans.length})
          </h2>
          <p className="text-xs text-slate-400">
            Übersicht aller verhängten Leadersperren inkl. Fraktion, Dauer,
            Grund & Nachweisen
          </p>
        </div>

        <button
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 transition hover:bg-red-500"
        >
          <Plus className="h-4 w-4" />
          Leadersperre eintragen
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nach Name, Discord, Fraktion oder Grund suchen..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "active" | "expired")
          }
          className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">Alle Status</option>
          <option value="active">Aktive Sperren</option>
          <option value="expired">Aufgehoben</option>
        </select>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Leadersperren...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <UserX className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Keine Leadersperren eingetragen.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const expired = isBanExpired(item);
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-sm transition ${
                  expired
                    ? "border-emerald-500/45 bg-emerald-950/25 shadow-lg shadow-emerald-500/5"
                    : "border-red-500/35 bg-slate-900/65"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {item.player_name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Discord:{" "}
                        <span className="font-mono text-slate-200">
                          {item.discord_tag}
                        </span>
                      </p>
                    </div>

                    {expired ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Sperre aufgehoben
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                        <Clock className="h-3 w-3" />
                        {item.duration}
                      </span>
                    )}
                  </div>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/60 px-2.5 py-1 text-xs font-medium text-amber-300">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Fraktion: {item.faction}
                </div>

                <div className="mt-3 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Grund
                  </p>
                  <p className="text-xs leading-relaxed text-slate-200">
                    {item.reason}
                  </p>
                </div>

                {(item.link_url || item.image_url) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    {item.link_url && (
                      <a
                        href={item.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-slate-800"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Link öffnen
                        <ExternalLink className="h-3 w-3 opacity-70" />
                      </a>
                    )}

                    {item.image_url && (
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(item.image_url)}
                        className="group overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
                        title="Bild vergrößern"
                      >
                        <img
                          src={item.image_url}
                          alt={`Nachweis ${item.player_name}`}
                          className="h-16 w-24 object-cover transition group-hover:scale-105"
                        />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px] text-slate-400">
                <span>
                  Von {item.created_by?.display_name ?? "Unbekannt"} ·{" "}
                  {new Date(item.created_at).toLocaleDateString("de-DE")}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(item)}
                    title="Bearbeiten"
                    className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    title="Löschen"
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal: Leadersperre eintragen / bearbeiten */}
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
                    {editingBan
                      ? "Leadersperre bearbeiten"
                      : "Leadersperre eintragen"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Alle relevanten Daten zur Sperre erfassen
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
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="z. B. Max Mustermann"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Discord *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={discordTag}
                      onChange={(e) => setDiscordTag(e.target.value)}
                      placeholder="z. B. max#0001 / ID"
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Fraktion *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={faction}
                    onChange={(e) => setFaction(e.target.value)}
                    placeholder="z. B. Los Santos Vagos"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Dauer (Ablaufdatum) *
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={isPermanent}
                        onChange={(e) => setIsPermanent(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-900 accent-red-500"
                      />
                      Permanent
                    </label>
                  </div>
                  {!isPermanent && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="date"
                        required={!isPermanent}
                        value={expireDate}
                        onChange={(e) => setExpireDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                      />
                      <input
                        type="time"
                        required={!isPermanent}
                        value={expireTime}
                        onChange={(e) => setExpireTime(e.target.value)}
                        className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Grund *
                  </label>
                  <textarea
                    required
                    rows={3}
                    minLength={2}
                    maxLength={3000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Grund für die Leadersperre..."
                    className="min-h-[90px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Foto hochladen (Optional)
                  </label>
                  {imageUrl ? (
                    <div className="flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/10 p-2.5">
                      <img
                        src={imageUrl}
                        alt="Vorschau"
                        className="h-14 w-20 rounded-lg object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setImageUrl(null)}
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
                        handleImageUpload(e.dataTransfer.files?.[0]);
                      }}
                      className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-3 text-xs text-slate-300 transition hover:border-blue-500/60 hover:bg-slate-900"
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                          <span>Lädt hoch...</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="h-4 w-4 text-blue-400" />
                          <span>
                            Foto hierher ziehen oder auswählen (JPEG, PNG, WebP)
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploading}
                        onChange={(e) => {
                          handleImageUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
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
                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
                  >
                    {submitting
                      ? "Speichere..."
                      : editingBan
                        ? "Änderungen speichern"
                        : "Sperre eintragen"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bild-Lightbox Popup */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="absolute top-3 right-3 z-10 rounded-full bg-black/70 p-2 text-white hover:bg-black"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={lightboxUrl}
                alt="Vergrößerte Ansicht"
                className="max-h-[88vh] w-auto object-contain"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
