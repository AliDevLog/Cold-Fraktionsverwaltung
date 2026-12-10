"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  ExternalLink,
  Calendar,
  Ticket,
  FileText,
  Trash2,
  Pencil,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Upload,
  Image as ImageIcon,
  Users,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { ConceptItem, ConceptStatus } from "@/types/app";

function sortConceptsList(list: ConceptItem[]): ConceptItem[] {
  return [...list].sort((a, b) => {
    if (a.scheduled_at && !b.scheduled_at) return -1;
    if (!a.scheduled_at && b.scheduled_at) return 1;
    if (a.scheduled_at && b.scheduled_at) {
      return (
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      );
    }
    return (
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  });
}

const STATUS_META: Record<
  ConceptStatus,
  {
    label: string;
    cardClass: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  ACCEPTED: {
    label: "Angenommen",
    cardClass:
      "border-emerald-500/45 bg-emerald-950/25 shadow-lg shadow-emerald-500/5",
    badgeClass:
      "border-emerald-500/40 bg-emerald-500/20 text-emerald-300",
    icon: CheckCircle2,
  },
  REJECTED: {
    label: "Abgelehnt",
    cardClass: "border-red-500/45 bg-red-950/25 shadow-lg shadow-red-500/5",
    badgeClass: "border-red-500/40 bg-red-500/20 text-red-300",
    icon: XCircle,
  },
  WAITLIST: {
    label: "Warteschlange",
    cardClass:
      "border-amber-500/35 bg-amber-950/15 shadow-lg shadow-amber-500/5",
    badgeClass: "border-amber-500/35 bg-amber-500/15 text-amber-300",
    icon: Clock,
  },
  INTERVIEW: {
    label: "Gespräch",
    cardClass:
      "border-sky-500/40 bg-sky-950/20 shadow-lg shadow-sky-500/5",
    badgeClass: "border-sky-500/40 bg-sky-500/20 text-sky-300",
    icon: MessageSquare,
  },
};

function FileUploadField({
  label,
  fileUrl,
  fileName,
  onUploaded,
  onClear,
  onError,
}: {
  label: string;
  fileUrl: string | null;
  fileName: string | null;
  onUploaded: (url: string, name: string) => void;
  onClear: () => void;
  onError: (msg: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onError("Die Datei darf maximal 10 MB groß sein.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/concepts/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data.error || "Upload fehlgeschlagen.");
      } else {
        onUploaded(data.url, data.originalName || file.name);
      }
    } catch {
      onError("Netzwerkfehler beim Datei-Upload.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-300">
        {label}
      </label>
      {fileUrl ? (
        <div className="flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2.5 text-xs text-blue-200">
          <div className="flex items-center gap-2 truncate">
            {fileUrl.endsWith(".pdf") || fileUrl.endsWith(".html") ? (
              <FileText className="h-4 w-4 shrink-0 text-blue-400" />
            ) : (
              <ImageIcon className="h-4 w-4 shrink-0 text-blue-400" />
            )}
            <span className="truncate">{fileName || "Datei hochgeladen"}</span>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="ml-2 rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Datei entfernen"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <label
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!dragging) setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-3 text-xs transition ${
            dragging
              ? "border-blue-400 bg-blue-500/15 text-blue-200"
              : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-blue-500/60 hover:bg-slate-900"
          }`}
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
              <span>Wird hochgeladen...</span>
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 text-blue-400" />
              <span>
                PDF, HTML oder Foto hierher ziehen oder klicken (max. 10 MB)
              </span>
            </>
          )}
          <input
            type="file"
            accept=".pdf,application/pdf,.html,.htm,text/html,image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

function ConceptsContent() {
  const { socket } = useRealtime();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const searchParam = searchParams.get("search");
  const shouldOpen = searchParams.get("open") === "1";
  const [concepts, setConcepts] = useState<ConceptItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParam ?? "");
  const [handledAutoOpen, setHandledAutoOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  // Modal state (Create & Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConcept, setEditingConcept] = useState<ConceptItem | null>(
    null
  );
  const [modalTab, setModalTab] = useState<"details" | "members">("details");
  const [factionName, setFactionName] = useState("");
  const [conceptUrl, setConceptUrl] = useState("");
  const [conceptFileUrl, setConceptFileUrl] = useState<string | null>(null);
  const [conceptFileName, setConceptFileName] = useState<string | null>(null);
  const [ticketUrl, setTicketUrl] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("18:00");
  const [memberListUrl, setMemberListUrl] = useState("");
  const [memberListFileUrl, setMemberListFileUrl] = useState<string | null>(
    null
  );
  const [memberListFileName, setMemberListFileName] = useState<string | null>(
    null
  );
  const [status, setStatus] = useState<ConceptStatus>("WAITLIST");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const loadConcepts = useCallback(async () => {
    const res = await fetch("/api/concepts", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setConcepts(data.concepts);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadConcepts();
  }, [loadConcepts]);

  useEffect(() => {
    if (loading || handledAutoOpen) return;
    const target = highlightId
      ? concepts.find((c) => c.id === highlightId)
      : searchParam
        ? concepts.find(
            (c) =>
              c.faction_name.toLowerCase() === searchParam.toLowerCase()
          )
        : undefined;

    if (!target) return;

    const el = document.getElementById(`concept-${target.id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (shouldOpen) {
      setHandledAutoOpen(true);
      openEditModal(target);
    }
  }, [
    highlightId,
    searchParam,
    shouldOpen,
    loading,
    concepts,
    handledAutoOpen,
  ]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: ConceptItem) => {
      setConcepts((prev) => {
        if (prev.some((c) => c.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: ConceptItem) => {
      setConcepts((prev) => prev.map((c) => (c.id === item.id ? item : c)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setConcepts((prev) => prev.filter((c) => c.id !== id));
    };

    socket.on("concept:created", onCreated);
    socket.on("concept:updated", onUpdated);
    socket.on("concept:deleted", onDeleted);

    return () => {
      socket.off("concept:created", onCreated);
      socket.off("concept:updated", onUpdated);
      socket.off("concept:deleted", onDeleted);
    };
  }, [socket]);

  const resetModal = () => {
    setEditingConcept(null);
    setModalTab("details");
    setFactionName("");
    setConceptUrl("");
    setConceptFileUrl(null);
    setConceptFileName(null);
    setTicketUrl("");
    setScheduleDate("");
    setScheduleTime("18:00");
    setMemberListUrl("");
    setMemberListFileUrl(null);
    setMemberListFileName(null);
    setStatus("WAITLIST");
    setModalError(null);
  };

  const openEditModal = (item: ConceptItem) => {
    setEditingConcept(item);
    setModalTab("details");
    setFactionName(item.faction_name);
    setConceptUrl(item.concept_url ?? "");
    setConceptFileUrl(item.concept_file_url);
    setConceptFileName(
      item.concept_file_url ? "Gespeicherte Konzept-Datei" : null
    );
    setTicketUrl(item.ticket_url);
    if (item.scheduled_at) {
      const dt = new Date(item.scheduled_at);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      const hh = String(dt.getHours()).padStart(2, "0");
      const mm = String(dt.getMinutes()).padStart(2, "0");
      setScheduleDate(`${y}-${m}-${d}`);
      setScheduleTime(`${hh}:${mm}`);
    } else {
      setScheduleDate("");
      setScheduleTime("18:00");
    }
    setMemberListUrl(item.member_list_url ?? "");
    setMemberListFileUrl(item.member_list_file_url);
    setMemberListFileName(
      item.member_list_file_url ? "Gespeicherte Member-Liste" : null
    );
    setStatus(item.status);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    try {
      let scheduledAt: string | null = null;
      if (scheduleDate) {
        const dt = new Date(`${scheduleDate}T${scheduleTime || "18:00"}:00`);
        if (Number.isNaN(dt.getTime())) {
          setModalError("Bitte gültiges Datum und Uhrzeit angeben.");
          setSubmitting(false);
          return;
        }
        scheduledAt = dt.toISOString();
      }

      const url = editingConcept
        ? `/api/concepts/${editingConcept.id}`
        : "/api/concepts";
      const method = editingConcept ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faction_name: factionName,
          concept_url: conceptUrl || null,
          concept_file_url: conceptFileUrl,
          ticket_url: ticketUrl,
          scheduled_at: scheduledAt,
          member_list_url: memberListUrl || null,
          member_list_file_url: memberListFileUrl,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Konzept konnte nicht gespeichert werden.");
        setSubmitting(false);
        return;
      }

      setModalOpen(false);
      resetModal();
    } catch {
      setModalError("Netzwerkfehler beim Speichern.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: ConceptStatus) => {
    setError(null);
    const res = await fetch(`/api/concepts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Status konnte nicht geändert werden.");
    }
  };

  const handleDelete = async (item: ConceptItem) => {
    if (
      !window.confirm(
        `Möchtest du das Konzept „${item.faction_name}“ wirklich löschen?`
      )
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/concepts/${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const filtered = sortConceptsList(
    concepts.filter((c) => {
      const matchesSearch = c.faction_name
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "all" || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
  );

  return (
    <div className="space-y-6">
      {/* Header with Top-Right Add Button */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Konzepte ({concepts.length})
          </h2>
          <p className="text-xs text-slate-400">
            Fraktionskonzepte verwalten, Dateien/Links hinterlegen & Status in
            Echtzeit aktualisieren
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
          Konzept hinzufügen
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
            placeholder="Nach Fraktionsname oder Zeitraum suchen..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">Alle Status</option>
          <option value="ACCEPTED">Angenommen</option>
          <option value="INTERVIEW">Gespräch</option>
          <option value="WAITLIST">Warteschlange</option>
          <option value="REJECTED">Abgelehnt</option>
        </select>
      </div>

      {/* Concepts List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Konzepte...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <FileText className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Noch keine Konzepte eingetragen.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const meta = STATUS_META[item.status] ?? STATUS_META.WAITLIST;
            const StatusIcon = meta.icon;
            const isHighlighted = highlightId === item.id;

            return (
              <motion.div
                id={`concept-${item.id}`}
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-sm transition ${meta.cardClass} ${
                  isHighlighted
                    ? "ring-2 ring-blue-400 shadow-2xl shadow-blue-500/25"
                    : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-bold text-white">
                      {item.faction_name}
                    </h3>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs">
                    {item.scheduled_at && (
                      <div className="flex items-center gap-2 text-amber-300">
                        <Clock className="h-4 w-4 shrink-0 text-amber-400" />
                        <span>
                          <strong>Kalender-Termin:</strong>{" "}
                          {new Date(item.scheduled_at).toLocaleString("de-DE", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          Uhr (Global)
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {item.concept_url && (
                        <a
                          href={item.concept_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-medium text-blue-300 transition hover:bg-slate-800"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Konzept-Link
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                      )}

                      {item.concept_file_url && (
                        <a
                          href={item.concept_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-medium text-sky-300 transition hover:bg-slate-800"
                        >
                          {item.concept_file_url.endsWith(".pdf") ||
                          item.concept_file_url.endsWith(".html") ? (
                            <FileText className="h-3.5 w-3.5" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5" />
                          )}
                          Konzept-Datei
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                      )}

                      <a
                        href={item.ticket_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-medium text-indigo-300 transition hover:bg-slate-800"
                      >
                        <Ticket className="h-3.5 w-3.5" />
                        Ticket öffnen
                        <ExternalLink className="h-3 w-3 opacity-70" />
                      </a>

                      {item.member_list_url && (
                        <a
                          href={item.member_list_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-medium text-teal-300 transition hover:bg-slate-800"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Member-Liste (Link)
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                      )}

                      {item.member_list_file_url && (
                        <a
                          href={item.member_list_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 font-medium text-teal-300 transition hover:bg-slate-800"
                        >
                          {item.member_list_file_url.endsWith(".pdf") ||
                          item.member_list_file_url.endsWith(".html") ? (
                            <FileText className="h-3.5 w-3.5" />
                          ) : (
                            <ImageIcon className="h-3.5 w-3.5" />
                          )}
                          Member-Liste (Datei)
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer: Status switch & Delete */}
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                  <select
                    aria-label={`Status für ${item.faction_name}`}
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(
                        item.id,
                        e.target.value as ConceptStatus
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="ACCEPTED">Angenommen</option>
                    <option value="INTERVIEW">Gespräch</option>
                    <option value="WAITLIST">Warteschlange</option>
                    <option value="REJECTED">Abgelehnt</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <span className="mr-1 text-[11px] text-slate-400">
                      von {item.created_by?.display_name ?? "Unbekannt"}
                    </span>
                    <button
                      title="Konzept bearbeiten"
                      onClick={() => openEditModal(item)}
                      className="rounded-lg border border-slate-700/80 bg-slate-800/70 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      title="Konzept löschen"
                      onClick={() => handleDelete(item)}
                      className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 transition hover:bg-red-500/20"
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

      {/* Popup Modal: Konzept hinzufügen */}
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
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {editingConcept
                      ? "Konzept bearbeiten"
                      : "Konzept hinzufügen"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Fraktionskonzept & optionale Member-Liste hinterlegen
                  </p>
                </div>
                <button
                  onClick={() => !submitting && setModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Modal Tabs */}
              <div className="flex border-b border-slate-800 bg-slate-950/40 px-6">
                <button
                  type="button"
                  onClick={() => setModalTab("details")}
                  className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                    modalTab === "details"
                      ? "border-blue-500 text-blue-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Konzept-Details
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("members")}
                  className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                    modalTab === "members"
                      ? "border-blue-500 text-blue-400"
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Member-Liste (Optional)
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6">
                {modalError && (
                  <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                    {modalError}
                  </div>
                )}

                {modalTab === "details" ? (
                  <div className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Fraktionsname *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={120}
                        value={factionName}
                        onChange={(e) => setFactionName(e.target.value)}
                        placeholder="z. B. Los Santos Cartel"
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Konzept Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={conceptUrl}
                        onChange={(e) => setConceptUrl(e.target.value)}
                        placeholder="https://docs.google.com/..."
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <FileUploadField
                      label="Oder Konzept als PDF / Foto hochladen (Optional)"
                      fileUrl={conceptFileUrl}
                      fileName={conceptFileName}
                      onUploaded={(url, name) => {
                        setConceptFileUrl(url);
                        setConceptFileName(name);
                      }}
                      onClear={() => {
                        setConceptFileUrl(null);
                        setConceptFileName(null);
                      }}
                      onError={(msg) => setModalError(msg)}
                    />

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Ticket Verlinkung *
                      </label>
                      <input
                        type="url"
                        required
                        value={ticketUrl}
                        onChange={(e) => setTicketUrl(e.target.value)}
                        placeholder="https://discord.com/channels/..."
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <label className="mb-1.5 block text-xs font-medium text-amber-300">
                        Kalender-Termin (Optional · wird automatisch global eingetragen)
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="date"
                          value={scheduleDate}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                        />
                        <input
                          type="time"
                          value={scheduleTime}
                          disabled={!scheduleDate}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none disabled:opacity-40"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-medium text-slate-300">
                        Status auswählen
                      </label>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <button
                          type="button"
                          onClick={() => setStatus("ACCEPTED")}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            status === "ACCEPTED"
                              ? "border-emerald-500 bg-emerald-500/20 text-emerald-300 shadow-lg shadow-emerald-500/15"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Angenommen
                        </button>

                        <button
                          type="button"
                          onClick={() => setStatus("INTERVIEW")}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            status === "INTERVIEW"
                              ? "border-sky-500 bg-sky-500/20 text-sky-300 shadow-lg shadow-sky-500/15"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <MessageSquare className="h-4 w-4" />
                          Gespräch
                        </button>

                        <button
                          type="button"
                          onClick={() => setStatus("WAITLIST")}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            status === "WAITLIST"
                              ? "border-amber-500 bg-amber-500/20 text-amber-300 shadow-lg shadow-amber-500/15"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <Clock className="h-4 w-4" />
                          Warteschlange
                        </button>

                        <button
                          type="button"
                          onClick={() => setStatus("REJECTED")}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            status === "REJECTED"
                              ? "border-red-500 bg-red-500/20 text-red-300 shadow-lg shadow-red-500/15"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                          }`}
                        >
                          <XCircle className="h-4 w-4" />
                          Abgelehnt
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-400">
                      Hinterlege optional eine Member-Liste als Link oder lade
                      eine PDF bzw. ein Foto hoch.
                    </p>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-300">
                        Member-Liste Link (Optional)
                      </label>
                      <input
                        type="url"
                        value={memberListUrl}
                        onChange={(e) => setMemberListUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/..."
                        className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                    </div>

                    <FileUploadField
                      label="Oder Member-Liste als PDF / Foto hochladen (Optional)"
                      fileUrl={memberListFileUrl}
                      fileName={memberListFileName}
                      onUploaded={(url, name) => {
                        setMemberListFileUrl(url);
                        setMemberListFileName(name);
                      }}
                      onClear={() => {
                        setMemberListFileUrl(null);
                        setMemberListFileName(null);
                      }}
                      onError={(msg) => setModalError(msg)}
                    />
                  </div>
                )}

                <div className="mt-6 flex justify-end gap-2 border-t border-slate-800 pt-4">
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
                    className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-60 ${
                      status === "ACCEPTED"
                        ? "bg-emerald-600 hover:bg-emerald-500"
                        : status === "REJECTED"
                          ? "bg-red-600 hover:bg-red-500"
                          : "bg-blue-600 hover:bg-blue-500"
                    }`}
                  >
                    {submitting
                      ? "Speichere..."
                      : editingConcept
                        ? "Änderungen speichern"
                        : "Konzept speichern"}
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

export default function ConceptsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Konzepte...
        </div>
      }
    >
      <ConceptsContent />
    </Suspense>
  );
}
