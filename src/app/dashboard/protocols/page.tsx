"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  ClipboardList,
  Users,
  Bold,
  Italic,
  List,
  Image as ImageIcon,
  Link2,
  ExternalLink,
  Pencil,
  Trash2,
  X,
  Loader2,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type {
  ProtocolItem,
  ProtocolTopicEntry,
  TopicUserRef,
} from "@/types/app";

const DRAFT_STORAGE_KEY = "fv_protocol_draft_v1";

interface ProtocolDraft {
  editingId: string | null;
  title: string;
  attendees: string[];
  topics: ProtocolTopicEntry[];
}

function createId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function createEmptyTopic(): ProtocolTopicEntry {
  return {
    id: createId(),
    title: "",
    description: "",
    assigned_to_id: null,
    assigned_to_name: null,
    image_urls: [],
    links: [],
  };
}

function FormattedProtocolText({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split("\n");

  const renderInline = (line: string, lineKey: number) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
        return (
          <strong key={`${lineKey}-${idx}`} className="font-bold text-white">
            {token.slice(2, -2)}
          </strong>
        );
      }
      if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
        return (
          <em key={`${lineKey}-${idx}`} className="italic text-slate-200">
            {token.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={`${lineKey}-${idx}`}>{token}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-1 text-sm leading-relaxed text-slate-300">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith("- ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
              <span>{renderInline(trimmed.slice(2), idx)}</span>
            </div>
          );
        }
        return (
          <p key={idx} className={trimmed === "" ? "h-2" : undefined}>
            {renderInline(line, idx)}
          </p>
        );
      })}
    </div>
  );
}

export default function ProtocolsPage() {
  const { socket } = useRealtime();
  const [protocols, setProtocols] = useState<ProtocolItem[]>([]);
  const [members, setMembers] = useState<TopicUserRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Modal & Draft state
  const [modalOpen, setModalOpen] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [draft, setDraft] = useState<ProtocolDraft>({
    editingId: null,
    title: "",
    attendees: [],
    topics: [createEmptyTopic()],
  });
  const [customAttendee, setCustomAttendee] = useState("");
  const [linkInputs, setLinkInputs] = useState<
    Record<string, { label: string; url: string }>
  >({});
  const [uploadingTopicId, setUploadingTopicId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Load saved draft from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ProtocolDraft;
        if (
          parsed &&
          (parsed.title ||
            parsed.attendees?.length > 0 ||
            parsed.topics?.some((t) => t.title || t.description))
        ) {
          setDraft({
            editingId: parsed.editingId ?? null,
            title: parsed.title ?? "",
            attendees: Array.isArray(parsed.attendees) ? parsed.attendees : [],
            topics:
              Array.isArray(parsed.topics) && parsed.topics.length > 0
                ? parsed.topics
                : [createEmptyTopic()],
          });
          setHasSavedDraft(true);
        }
      }
    } catch {
      // Ignore malformed draft
    }
  }, []);

  // Auto-save draft to localStorage whenever draft changes
  useEffect(() => {
    const hasContent =
      draft.title.trim().length > 0 ||
      draft.attendees.length > 0 ||
      draft.topics.some(
        (t) =>
          t.title.trim().length > 0 ||
          t.description.trim().length > 0 ||
          t.image_urls.length > 0 ||
          t.links.length > 0
      );

    try {
      if (hasContent) {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
        setHasSavedDraft(true);
      } else {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        setHasSavedDraft(false);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  const loadProtocols = useCallback(async () => {
    const res = await fetch("/api/protocols", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProtocols(data.protocols);
      setMembers(data.members);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProtocols();
  }, [loadProtocols]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: ProtocolItem) => {
      setProtocols((prev) => {
        if (prev.some((p) => p.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: ProtocolItem) => {
      setProtocols((prev) => prev.map((p) => (p.id === item.id ? item : p)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setProtocols((prev) => prev.filter((p) => p.id !== id));
    };

    socket.on("protocol:created", onCreated);
    socket.on("protocol:updated", onUpdated);
    socket.on("protocol:deleted", onDeleted);

    return () => {
      socket.off("protocol:created", onCreated);
      socket.off("protocol:updated", onUpdated);
      socket.off("protocol:deleted", onDeleted);
    };
  }, [socket]);

  const clearDraft = () => {
    setDraft({
      editingId: null,
      title: "",
      attendees: [],
      topics: [createEmptyTopic()],
    });
    setModalError(null);
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
    setHasSavedDraft(false);
  };

  const openEditModal = (protocol: ProtocolItem) => {
    setDraft({
      editingId: protocol.id,
      title: protocol.title,
      attendees: Array.isArray(protocol.attendees) ? protocol.attendees : [],
      topics:
        Array.isArray(protocol.topics) && protocol.topics.length > 0
          ? protocol.topics
          : [createEmptyTopic()],
    });
    setModalError(null);
    setModalOpen(true);
  };

  const toggleAttendee = (name: string) => {
    setDraft((prev) => ({
      ...prev,
      attendees: prev.attendees.includes(name)
        ? prev.attendees.filter((a) => a !== name)
        : [...prev.attendees, name],
    }));
  };

  const addCustomAttendee = () => {
    const trimmed = customAttendee.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      attendees: prev.attendees.includes(trimmed)
        ? prev.attendees
        : [...prev.attendees, trimmed],
    }));
    setCustomAttendee("");
  };

  const updateTopic = (
    topicId: string,
    patch: Partial<ProtocolTopicEntry>
  ) => {
    setDraft((prev) => ({
      ...prev,
      topics: prev.topics.map((t) =>
        t.id === topicId ? { ...t, ...patch } : t
      ),
    }));
  };

  const formatTopicDescription = (
    topicId: string,
    textarea: HTMLTextAreaElement | null,
    mode: "bold" | "italic" | "list"
  ) => {
    const topic = draft.topics.find((t) => t.id === topicId);
    if (!topic) return;

    if (!textarea) {
      const addition =
        mode === "bold"
          ? "**Text**"
          : mode === "italic"
            ? "*Text*"
            : "\n- Punkt";
      updateTopic(topicId, { description: topic.description + addition });
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = topic.description.slice(start, end) || "Text";

    let insert = "";
    if (mode === "bold") insert = `**${selected}**`;
    else if (mode === "italic") insert = `*${selected}*`;
    else insert = `${start > 0 && topic.description[start - 1] !== "\n" ? "\n" : ""}- ${selected}`;

    const next =
      topic.description.slice(0, start) +
      insert +
      topic.description.slice(end);
    updateTopic(topicId, { description: next });

    setTimeout(() => {
      textarea.focus();
    }, 0);
  };

  const handleTopicImageUpload = async (
    topicId: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setModalError(null);
    setUploadingTopicId(topicId);

    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/protocols/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          setModalError(data.error || "Bild-Upload fehlgeschlagen.");
        } else {
          setDraft((prev) => ({
            ...prev,
            topics: prev.topics.map((t) =>
              t.id === topicId
                ? { ...t, image_urls: [...t.image_urls, data.url].slice(0, 8) }
                : t
            ),
          }));
        }
      }
    } catch {
      setModalError("Netzwerkfehler beim Bild-Upload.");
    } finally {
      setUploadingTopicId(null);
    }
  };

  const handleAddTopicLink = (topicId: string) => {
    const entry = linkInputs[topicId];
    if (!entry) return;
    const label = entry.label.trim();
    const url = entry.url.trim();
    if (!label || !url) return;

    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setModalError("Link muss mit http:// oder https:// beginnen.");
        return;
      }
    } catch {
      setModalError("Bitte eine gültige URL (inkl. https://) eingeben.");
      return;
    }

    setModalError(null);
    setDraft((prev) => ({
      ...prev,
      topics: prev.topics.map((t) =>
        t.id === topicId ? { ...t, links: [...t.links, { label, url }] } : t
      ),
    }));
    setLinkInputs((prev) => ({ ...prev, [topicId]: { label: "", url: "" } }));
  };

  const handleSaveProtocol = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (draft.topics.some((t) => !t.title.trim())) {
      setModalError("Bitte gib jedem Thema einen Titel.");
      return;
    }

    setSubmitting(true);

    try {
      const url = draft.editingId
        ? `/api/protocols/${draft.editingId}`
        : "/api/protocols";
      const method = draft.editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          attendees: draft.attendees,
          topics: draft.topics,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(
          data.error || "Protokoll konnte nicht gespeichert werden."
        );
        setSubmitting(false);
        return;
      }

      setModalOpen(false);
      clearDraft();
    } catch {
      setModalError("Netzwerkfehler beim Speichern.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProtocol = async (protocol: ProtocolItem) => {
    if (
      !window.confirm(`Protokoll „${protocol.title}“ wirklich löschen?`)
    ) {
      return;
    }
    setError(null);
    const res = await fetch(`/api/protocols/${protocol.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const filtered = protocols.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.attendees.some((a) => a.toLowerCase().includes(search.toLowerCase())) ||
      p.topics.some(
        (t) =>
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase())
      )
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Protokolle ({protocols.length})
          </h2>
          <p className="text-xs text-slate-400">
            Gesprächsprotokolle mit Anwesenheit, mehreren Themen & automatischer
            Entwurfsspeicherung
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          {hasSavedDraft ? "Entwurf fortsetzen" : "Protokoll erstellen"}
        </button>
      </div>

      {/* Saved Draft Banner */}
      {hasSavedDraft && !modalOpen && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-5 py-3.5 text-sm text-amber-200">
          <div>
            <p className="font-semibold">
              Ungespeicherter Protokoll-Entwurf vorhanden
            </p>
            <p className="text-xs text-amber-300/80">
              Dein Text wurde automatisch gesichert – du kannst jederzeit genau
              dort weiterschreiben.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Verwerfen
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Weiter schreiben
            </button>
          </div>
        </div>
      )}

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
          placeholder="Protokolle nach Titel, Anwesenheit oder Themen durchsuchen..."
          className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Protocols List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Protokolle...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-12 text-center text-sm text-slate-400">
          <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-600" />
          Noch keine Protokolle vorhanden.
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((protocol) => (
            <motion.div
              key={protocol.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/65 p-6 backdrop-blur-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {protocol.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Erstellt von{" "}
                    <strong className="font-medium text-slate-300">
                      {protocol.created_by?.display_name ?? "Unbekannt"}
                    </strong>{" "}
                    am{" "}
                    {new Date(protocol.created_at).toLocaleString("de-DE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEditModal(protocol)}
                    title="Protokoll bearbeiten"
                    className="rounded-lg border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteProtocol(protocol)}
                    title="Protokoll löschen"
                    className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Anwesenheit */}
              {protocol.attendees && protocol.attendees.length > 0 && (
                <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Users className="h-3.5 w-3.5 text-blue-400" />
                    Anwesenheit ({protocol.attendees.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {protocol.attendees.map((name, idx) => (
                      <span
                        key={idx}
                        className="rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-200"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Themen */}
              <div className="mt-4 space-y-3">
                {(protocol.topics ?? []).map((topic, idx) => (
                  <div
                    key={topic.id || idx}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-white">
                        {idx + 1}. {topic.title}
                      </h4>
                      {topic.assigned_to_name && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                          <UserCheck className="h-3 w-3" />
                          Zugewiesen an {topic.assigned_to_name}
                        </span>
                      )}
                    </div>

                    {topic.description && (
                      <div className="mt-2">
                        <FormattedProtocolText text={topic.description} />
                      </div>
                    )}

                    {topic.image_urls && topic.image_urls.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {topic.image_urls.map((url, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setLightboxUrl(url)}
                            className="group overflow-hidden rounded-xl border border-slate-700 bg-slate-900"
                          >
                            <img
                              src={url}
                              alt={`Bild ${i + 1}`}
                              className="h-20 w-28 object-cover transition group-hover:scale-105"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    {topic.links && topic.links.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {topic.links.map((lnk, i) => (
                          <a
                            key={i}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-blue-300 hover:bg-slate-800"
                          >
                            <Link2 className="h-3 w-3" />
                            {lnk.label}
                            <ExternalLink className="h-3 w-3 opacity-70" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal: Protokoll erstellen / bearbeiten */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => !submitting && setModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {draft.editingId
                      ? "Protokoll bearbeiten"
                      : "Neues Protokoll erstellen"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Entwurf wird automatisch lokal zwischengespeichert
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {hasSavedDraft && (
                    <button
                      type="button"
                      onClick={clearDraft}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Entwurf leeren
                    </button>
                  )}
                  <button
                    onClick={() => !submitting && setModalOpen(false)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {modalError && (
                <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
                  {modalError}
                </div>
              )}

              <form onSubmit={handleSaveProtocol} className="space-y-6">
                {/* Ganz oben: Protokoll-Titel + Anwesenheit */}
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Protokoll-Titel *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={180}
                      value={draft.title}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="z. B. Teambesprechung 09.12.2026"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                      <Users className="h-3.5 w-3.5 text-blue-400" />
                      Anwesenheit (Wer war im Gespräch dabei?)
                    </label>

                    <div className="flex flex-wrap gap-2">
                      {members.map((m) => {
                        const active = draft.attendees.includes(m.display_name);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => toggleAttendee(m.display_name)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              active
                                ? "border-blue-500 bg-blue-500/20 text-blue-200"
                                : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
                            }`}
                          >
                            {m.display_name}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        value={customAttendee}
                        onChange={(e) => setCustomAttendee(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomAttendee();
                          }
                        }}
                        placeholder="Weitere Person hinzufügen..."
                        className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={addCustomAttendee}
                        className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        + Hinzufügen
                      </button>
                    </div>

                    {draft.attendees.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {draft.attendees.map((name) => (
                          <span
                            key={name}
                            className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 text-[11px] text-blue-200"
                          >
                            {name}
                            <button
                              type="button"
                              onClick={() => toggleAttendee(name)}
                              className="hover:text-red-300"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Themen-Blöcke */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-white">
                      Themen ({draft.topics.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          topics: [...prev.topics, createEmptyTopic()],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/25"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Weiteres Thema
                    </button>
                  </div>

                  {draft.topics.map((topic, index) => {
                    const linkEntry = linkInputs[topic.id] ?? {
                      label: "",
                      url: "",
                    };
                    return (
                      <div
                        key={topic.id}
                        className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">
                            Thema {index + 1}
                          </span>
                          {draft.topics.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  topics: prev.topics.filter(
                                    (t) => t.id !== topic.id
                                  ),
                                }))
                              }
                              className="text-xs text-red-400 hover:text-red-300"
                            >
                              Thema entfernen
                            </button>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            required
                            value={topic.title}
                            onChange={(e) =>
                              updateTopic(topic.id, { title: e.target.value })
                            }
                            placeholder="Thema-Titel *"
                            className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                          />

                          <select
                            value={topic.assigned_to_id ?? ""}
                            onChange={(e) => {
                              const id = e.target.value || null;
                              const member = members.find((m) => m.id === id);
                              updateTopic(topic.id, {
                                assigned_to_id: id,
                                assigned_to_name: member?.display_name ?? null,
                              });
                            }}
                            className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                          >
                            <option value="">Person zuweisen (Optional)</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.display_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Beschreibung mit Formatierungs-Toolbar */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-xs text-slate-400">
                              Beschreibung (Formatierung: **Fett**, *Kursiv*, - Liste)
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  formatTopicDescription(
                                    topic.id,
                                    document.getElementById(
                                      `topic-desc-${topic.id}`
                                    ) as HTMLTextAreaElement | null,
                                    "bold"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
                              >
                                <Bold className="h-3 w-3" />
                                Fett
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  formatTopicDescription(
                                    topic.id,
                                    document.getElementById(
                                      `topic-desc-${topic.id}`
                                    ) as HTMLTextAreaElement | null,
                                    "italic"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] italic text-slate-200 hover:bg-slate-700"
                              >
                                <Italic className="h-3 w-3" />
                                Kursiv
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  formatTopicDescription(
                                    topic.id,
                                    document.getElementById(
                                      `topic-desc-${topic.id}`
                                    ) as HTMLTextAreaElement | null,
                                    "list"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                              >
                                <List className="h-3 w-3" />
                                Liste
                              </button>
                            </div>
                          </div>
                          <textarea
                            id={`topic-desc-${topic.id}`}
                            rows={3}
                            value={topic.description}
                            onChange={(e) =>
                              updateTopic(topic.id, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Notizen, Ergebnisse, Aufgaben..."
                            className="min-h-[96px] w-full resize-y rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                          />
                        </div>

                        {/* Fotos hochladen */}
                        <div className="flex flex-wrap items-center gap-3">
                          <label
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleTopicImageUpload(
                                topic.id,
                                e.dataTransfer.files
                              );
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-blue-500/50"
                          >
                            {uploadingTopicId === topic.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
                                <span>Lädt...</span>
                              </>
                            ) : (
                              <>
                                <ImageIcon className="h-3.5 w-3.5 text-blue-400" />
                                <span>Fotos hochladen / reinziehen</span>
                              </>
                            )}
                            <input
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              disabled={uploadingTopicId === topic.id}
                              onChange={(e) => {
                                handleTopicImageUpload(
                                  topic.id,
                                  e.target.files
                                );
                                e.target.value = "";
                              }}
                            />
                          </label>

                          {topic.image_urls.map((url, i) => (
                            <div
                              key={i}
                              className="relative overflow-hidden rounded-lg border border-slate-700"
                            >
                              <img
                                src={url}
                                alt={`Vorschau ${i + 1}`}
                                className="h-12 w-16 object-cover"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateTopic(topic.id, {
                                    image_urls: topic.image_urls.filter(
                                      (_, idx) => idx !== i
                                    ),
                                  })
                                }
                                className="absolute top-0.5 right-0.5 rounded-full bg-black/75 p-0.5 text-white hover:bg-red-600"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Links hinzufügen */}
                        <div className="space-y-2">
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              type="text"
                              value={linkEntry.label}
                              onChange={(e) =>
                                setLinkInputs((prev) => ({
                                  ...prev,
                                  [topic.id]: {
                                    ...linkEntry,
                                    label: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Link-Titel"
                              className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                            />
                            <input
                              type="url"
                              value={linkEntry.url}
                              onChange={(e) =>
                                setLinkInputs((prev) => ({
                                  ...prev,
                                  [topic.id]: {
                                    ...linkEntry,
                                    url: e.target.value,
                                  },
                                }))
                              }
                              placeholder="https://..."
                              className="flex-[1.5] rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddTopicLink(topic.id)}
                              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                            >
                              + Link
                            </button>
                          </div>

                          {topic.links.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {topic.links.map((lnk, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-blue-300"
                                >
                                  <Link2 className="h-3 w-3" />
                                  {lnk.label}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateTopic(topic.id, {
                                        links: topic.links.filter(
                                          (_, idx) => idx !== i
                                        ),
                                      })
                                    }
                                    className="ml-1 text-slate-400 hover:text-red-400"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        topics: [...prev.topics, createEmptyTopic()],
                      }))
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 py-2.5 text-xs font-semibold text-blue-300 transition hover:border-blue-500/60 hover:bg-blue-500/5"
                  >
                    <Plus className="h-4 w-4" />
                    Weiteres Thema
                  </button>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Zwischenspeichern & Schließen
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    {submitting ? "Speichere..." : "Protokoll speichern"}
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
