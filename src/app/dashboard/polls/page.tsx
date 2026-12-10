"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Check,
  X,
  Clock,
  Trash2,
  Vote,
  ThumbsUp,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { PollChoice, PollItem } from "@/types/app";

function PollsContent() {
  const { user, socket } = useRealtime();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");

  const [polls, setPolls] = useState<PollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [expireDate, setExpireDate] = useState("");
  const [expireTime, setExpireTime] = useState("20:00");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const loadPolls = useCallback(async () => {
    const res = await fetch("/api/polls", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setPolls(data.polls);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPolls();
  }, [loadPolls]);

  useEffect(() => {
    if (!highlightId || loading) return;
    const el = document.getElementById(`poll-${highlightId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightId, loading, polls.length]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: PollItem) => {
      setPolls((prev) => {
        if (prev.some((p) => p.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: PollItem) => {
      setPolls((prev) => prev.map((p) => (p.id === item.id ? item : p)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setPolls((prev) => prev.filter((p) => p.id !== id));
    };

    socket.on("poll:created", onCreated);
    socket.on("poll:updated", onUpdated);
    socket.on("poll:deleted", onDeleted);

    return () => {
      socket.off("poll:created", onCreated);
      socket.off("poll:updated", onUpdated);
      socket.off("poll:deleted", onDeleted);
    };
  }, [socket]);

  const resetModal = () => {
    setTitle("");
    setDescription("");
    setExpireDate("");
    setExpireTime("20:00");
    setModalError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    try {
      let expiresAt: string | null = null;
      if (expireDate) {
        const dt = new Date(`${expireDate}T${expireTime || "20:00"}:00`);
        if (Number.isNaN(dt.getTime())) {
          setModalError("Bitte gültiges Fälligkeitsdatum angeben.");
          setSubmitting(false);
          return;
        }
        expiresAt = dt.toISOString();
      }

      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          expires_at: expiresAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(
          data.error || "Abstimmung konnte nicht erstellt werden."
        );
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

  const handleVote = async (pollId: string, choice: PollChoice) => {
    setError(null);
    const res = await fetch(`/api/polls/${pollId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choice }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Abstimmung fehlgeschlagen.");
    }
  };

  const handleDelete = async (poll: PollItem) => {
    if (!window.confirm(`Abstimmung „${poll.title}“ wirklich löschen?`)) return;
    setError(null);
    const res = await fetch(`/api/polls/${poll.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Abstimmungen ({polls.length})
          </h2>
          <p className="text-xs text-slate-400">
            Themen zur Abstimmung stellen · Live-Auszählung mit Haken oder X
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
          Abstimmung erstellen
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Abstimmungen...
        </div>
      ) : polls.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <Vote className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Noch keine Abstimmungen vorhanden.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {polls.map((poll) => {
            const yesVotes = poll.votes.filter((v) => v.choice === "YES");
            const noVotes = poll.votes.filter((v) => v.choice === "NO");
            const total = yesVotes.length + noVotes.length;
            const yesPct = total > 0 ? Math.round((yesVotes.length / total) * 100) : 0;
            const noPct = total > 0 ? 100 - yesPct : 0;
            const myVote = poll.votes.find((v) => v.user_id === user?.id)?.choice;

            const isExpired =
              poll.expires_at !== null &&
              new Date(poll.expires_at).getTime() <= nowMs;

            const canDelete =
              user && (poll.created_by_id === user.id || user.role_level === 3);

            return (
              <motion.div
                id={`poll-${poll.id}`}
                key={poll.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-sm transition ${
                  highlightId === poll.id
                    ? "border-blue-400 bg-slate-900/80 ring-2 ring-blue-400 shadow-2xl shadow-blue-500/20"
                    : isExpired
                      ? "border-slate-800/70 bg-slate-900/40"
                      : "border-slate-800/80 bg-slate-900/65"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {poll.title}
                      </h3>
                      {poll.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          {poll.description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {poll.expires_at && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isExpired
                              ? "border-red-500/30 bg-red-500/15 text-red-300"
                              : "border-amber-500/30 bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {isExpired
                            ? "Beendet"
                            : `Bis ${new Date(poll.expires_at).toLocaleString(
                                "de-DE",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}`}
                        </span>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => handleDelete(poll)}
                          title="Abstimmung löschen"
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 transition hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Voting Buttons: Haken vs X */}
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleVote(poll.id, "YES")}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        myVote === "YES"
                          ? "border-emerald-500 bg-emerald-500/20 text-emerald-200 shadow-lg shadow-emerald-500/15"
                          : "border-slate-700/80 bg-slate-950/60 text-slate-200 hover:border-emerald-500/50 hover:bg-emerald-500/10"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <ThumbsUp className="h-4 w-4 text-emerald-400" />
                        <Check className="h-4 w-4 text-emerald-400" />
                      </span>
                      <span className="font-bold text-emerald-300">
                        {yesVotes.length}x Haken
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleVote(poll.id, "NO")}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        myVote === "NO"
                          ? "border-red-500 bg-red-500/20 text-red-200 shadow-lg shadow-red-500/15"
                          : "border-slate-700/80 bg-slate-950/60 text-slate-200 hover:border-red-500/50 hover:bg-red-500/10"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <X className="h-4 w-4 text-red-400" />
                        <span>Nein</span>
                      </span>
                      <span className="font-bold text-red-300">
                        {noVotes.length}x X
                      </span>
                    </button>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      {total > 0 && (
                        <>
                          <div
                            style={{ width: `${yesPct}%` }}
                            className="bg-emerald-500 transition-all duration-300"
                          />
                          <div
                            style={{ width: `${noPct}%` }}
                            className="bg-red-500 transition-all duration-300"
                          />
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                      <span>{yesPct}% Haken</span>
                      <span>{total} Stimme(n) gesamt</span>
                      <span>{noPct}% X</span>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px] text-slate-500">
                  <span>
                    Erstellt von {poll.created_by?.display_name ?? "Unbekannt"}
                  </span>
                  <span>
                    {new Date(poll.created_at).toLocaleString("de-DE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal: Abstimmung erstellen */}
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
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Abstimmung erstellen
                  </h3>
                  <p className="text-xs text-slate-400">
                    Thema & optionales Ablaufdatum festlegen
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

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Thema *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="z. B. Neue Bündnisregel einführen?"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Beschreibung (Optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Weitere Details zur Abstimmung..."
                    className="min-h-[90px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <label className="mb-1.5 block text-xs font-medium text-amber-300">
                    Fällig bis (Optional · wird auch global im Kalender eingetragen)
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="date"
                      value={expireDate}
                      onChange={(e) => setExpireDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="time"
                      value={expireTime}
                      disabled={!expireDate}
                      onChange={(e) => setExpireTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-40"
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
                    {submitting ? "Erstelle..." : "Abstimmung starten"}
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

export default function PollsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Abstimmungen...
        </div>
      }
    >
      <PollsContent />
    </Suspense>
  );
}
