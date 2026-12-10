"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  Check,
  Bold,
  Italic,
  Image as ImageIcon,
  Link2,
  ExternalLink,
  Trash2,
  Pencil,
  X,
  Loader2,
  UserCheck,
  CheckCircle2,
  ListChecks,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { TopicItem, TopicLinkItem, TopicUserRef } from "@/types/app";

/**
 * Sicheres Inline-Rendering für **Dickschrift** und *Kursiv* ohne HTML-Injection.
 */
function FormattedDescription({ text }: { text: string }) {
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
      {lines.map((line, idx) => (
        <p key={idx} className={line.trim() === "" ? "h-2" : undefined}>
          {renderInline(line, idx)}
        </p>
      ))}
    </div>
  );
}

export default function TopicsPage() {
  const { socket } = useRealtime();
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [members, setMembers] = useState<TopicUserRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);

  // Create / Edit Topic Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<TopicItem | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [links, setLinks] = useState<TopicLinkItem[]>([]);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const descRef = useRef<HTMLTextAreaElement | null>(null);

  const loadTopics = useCallback(async () => {
    const res = await fetch("/api/topics", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTopics(data.topics);
      setMembers(data.members);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: TopicItem) => {
      setTopics((prev) => {
        if (prev.some((t) => t.id === item.id)) return prev;
        return [item, ...prev];
      });
    };

    const onUpdated = (item: TopicItem) => {
      setTopics((prev) => prev.map((t) => (t.id === item.id ? item : t)));
    };

    const onDeleted = ({ id }: { id: string }) => {
      setTopics((prev) => prev.filter((t) => t.id !== id));
    };

    socket.on("topic:created", onCreated);
    socket.on("topic:updated", onUpdated);
    socket.on("topic:deleted", onDeleted);

    return () => {
      socket.off("topic:created", onCreated);
      socket.off("topic:updated", onUpdated);
      socket.off("topic:deleted", onDeleted);
    };
  }, [socket]);

  const applyFormat = (marker: "**" | "*") => {
    const el = descRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = description.slice(start, end) || "Text";
    const next =
      description.slice(0, start) +
      `${marker}${selected}${marker}` +
      description.slice(end);
    setDescription(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(
        start + marker.length,
        start + marker.length + selected.length
      );
    }, 0);
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setModalError(null);
    setUploadingImg(true);

    try {
      for (const file of Array.from(files)) {
        if (imageUrls.length >= 8) break;
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/topics/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          setModalError(data.error || "Bild-Upload fehlgeschlagen.");
        } else {
          setImageUrls((prev) => [...prev, data.url].slice(0, 8));
        }
      }
    } catch {
      setModalError("Netzwerkfehler beim Bild-Upload.");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleAddLink = () => {
    setModalError(null);
    const trimmedLabel = linkLabel.trim();
    const trimmedUrl = linkUrl.trim();
    if (!trimmedLabel || !trimmedUrl) return;
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setModalError("Link muss mit http:// oder https:// beginnen.");
        return;
      }
    } catch {
      setModalError("Bitte eine gültige URL (inkl. https://) eingeben.");
      return;
    }
    setLinks((prev) => [...prev, { label: trimmedLabel, url: trimmedUrl }]);
    setLinkLabel("");
    setLinkUrl("");
  };

  const resetModal = () => {
    setEditingTopic(null);
    setTitle("");
    setDescription("");
    setAssignedToId("");
    setImageUrls([]);
    setLinks([]);
    setLinkLabel("");
    setLinkUrl("");
    setModalError(null);
  };

  const openEditModal = (topic: TopicItem) => {
    setEditingTopic(topic);
    setTitle(topic.title);
    setDescription(topic.description);
    setAssignedToId(topic.assigned_to_id ?? "");
    setImageUrls(topic.image_urls ?? []);
    setLinks(topic.links ?? []);
    setLinkLabel("");
    setLinkUrl("");
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    try {
      const url = editingTopic
        ? `/api/topics/${editingTopic.id}`
        : "/api/topics";
      const method = editingTopic ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          assigned_to_id: assignedToId || null,
          image_urls: imageUrls,
          links,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Thema konnte nicht gespeichert werden.");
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

  const handleToggleComplete = async (topic: TopicItem) => {
    setError(null);
    const res = await fetch(`/api/topics/${topic.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_completed: !topic.is_completed }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Status konnte nicht geändert werden.");
    }
  };

  const handleAssignChange = async (topicId: string, nextUserId: string) => {
    setError(null);
    const res = await fetch(`/api/topics/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assigned_to_id: nextUserId || null }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Zuweisung fehlgeschlagen.");
    }
  };

  const handleDelete = async (topic: TopicItem) => {
    if (!window.confirm(`Thema „${topic.title}“ wirklich löschen?`)) return;
    setError(null);
    const res = await fetch(`/api/topics/${topic.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      const matchesSearch =
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.description.toLowerCase().includes(search.toLowerCase());
      const matchesAssignee =
        assigneeFilter === "all"
          ? true
          : assigneeFilter === "unassigned"
            ? !t.assigned_to_id
            : t.assigned_to_id === assigneeFilter;
      return matchesSearch && matchesAssignee;
    });
  }, [topics, search, assigneeFilter]);

  const openTopics = useMemo(
    () =>
      filteredTopics
        .filter((t) => !t.is_completed)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ),
    [filteredTopics]
  );

  const completedTopics = useMemo(
    () =>
      filteredTopics
        .filter((t) => t.is_completed)
        .sort(
          (a, b) =>
            new Date(b.completed_at ?? b.updated_at).getTime() -
            new Date(a.completed_at ?? a.updated_at).getTime()
        ),
    [filteredTopics]
  );

  const renderTopicCard = (topic: TopicItem) => (
    <motion.div
      key={topic.id}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border p-5 backdrop-blur-sm transition ${
        topic.is_completed
          ? "border-emerald-500/25 bg-slate-900/40 opacity-80"
          : "border-slate-800/80 bg-slate-900/70"
      }`}
    >
      <div className="flex items-start gap-4">
        {/* Abhaken Checkbox */}
        <button
          type="button"
          onClick={() => handleToggleComplete(topic)}
          title={topic.is_completed ? "Wieder öffnen" : "Thema abhaken"}
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
            topic.is_completed
              ? "border-emerald-500 bg-emerald-500/25 text-emerald-300"
              : "border-slate-600 bg-slate-950/70 text-transparent hover:border-blue-400"
          }`}
        >
          <Check className="h-4 w-4" />
        </button>

        {/* Thema + Beschreibung direkt darunter */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h3
              className={`text-base font-bold ${
                topic.is_completed
                  ? "text-slate-400 line-through"
                  : "text-white"
              }`}
            >
              {topic.title}
            </h3>

            <div className="flex items-center gap-2">
              <select
                aria-label="Zuweisen"
                value={topic.assigned_to_id ?? ""}
                onChange={(e) => handleAssignChange(topic.id, e.target.value)}
                className="rounded-lg border border-slate-700/80 bg-slate-950/80 px-2.5 py-1 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Nicht zugewiesen</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => openEditModal(topic)}
                title="Thema bearbeiten"
                className="rounded-lg border border-slate-700/80 bg-slate-800/60 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() => handleDelete(topic)}
                title="Thema löschen"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Beschreibung direkt unter dem Thema */}
          <div className="mt-2.5">
            <FormattedDescription text={topic.description} />
          </div>

          {/* Bilder */}
          {topic.image_urls && topic.image_urls.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {topic.image_urls.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLightboxUrl(url)}
                  className="group relative overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <img
                    src={url}
                    alt={`Anhang ${idx + 1}`}
                    className="h-24 w-32 object-cover transition group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Links */}
          {topic.links && topic.links.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {topic.links.map((lnk, idx) => (
                <a
                  key={idx}
                  href={lnk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-blue-300 transition hover:bg-slate-800"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {lnk.label}
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              ))}
            </div>
          )}

          {/* Meta Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px] text-slate-400">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Erstellt von{" "}
                <strong className="font-medium text-slate-300">
                  {topic.created_by?.display_name ?? "Unbekannt"}
                </strong>{" "}
                am{" "}
                {new Date(topic.created_at).toLocaleString("de-DE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {topic.assigned_to && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-blue-300">
                  <UserCheck className="h-3 w-3" />
                  Zugewiesen an {topic.assigned_to.display_name}
                </span>
              )}
            </div>

            {topic.is_completed && topic.completed_at && (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Abgeschlossen{" "}
                {topic.completed_by ? `von ${topic.completed_by.display_name} ` : ""}
                am{" "}
                {new Date(topic.completed_at).toLocaleString("de-DE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Themen ({openTopics.length} offen · {completedTopics.length}{" "}
            abgeschlossen)
          </h2>
          <p className="text-xs text-slate-400">
            test Themen festhalten, mit Dickschrift formatieren, zuweisen & abhaken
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
          Thema erstellen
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
            placeholder="Themen durchsuchen..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">Alle Zuweisungen</option>
          <option value="unassigned">Nicht zugewiesen</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.display_name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Lade Themen...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Offene Themen */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Offene Themen ({openTopics.length})
            </h3>
            {openTopics.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 py-10 text-center text-sm text-slate-500">
                <ListChecks className="mx-auto mb-2 h-7 w-7 text-slate-600" />
                Keine offenen Themen vorhanden.
              </div>
            ) : (
              <div className="space-y-3">
                {openTopics.map((topic) => renderTopicCard(topic))}
              </div>
            )}
          </section>

          {/* Zuletzt abgeschlossen */}
          {completedTopics.length > 0 && (
            <section className="space-y-3 border-t border-slate-800/80 pt-6">
              <h3 className="text-xs font-semibold tracking-wider text-emerald-400/90 uppercase">
                Zuletzt abgeschlossen ({completedTopics.length})
              </h3>
              <div className="space-y-3">
                {completedTopics.map((topic) => renderTopicCard(topic))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal: Thema erstellen */}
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
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {editingTopic ? "Thema bearbeiten" : "Neues Thema erstellen"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Thema, Beschreibung (mit Dickschrift), Bilder & Links
                    hinterlegen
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

              <form onSubmit={handleSaveTopic} className="space-y-4">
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
                    placeholder="z. B. Besprechung Fraktionsregeln"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Beschreibung * (Optional mit **Dickschrift** formatieren)
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => applyFormat("**")}
                        title="Dickschrift (**Text**)"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
                      >
                        <Bold className="h-3.5 w-3.5" />
                        Fett
                      </button>
                      <button
                        type="button"
                        onClick={() => applyFormat("*")}
                        title="Kursiv (*Text*)"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs italic text-slate-200 hover:bg-slate-700"
                      >
                        <Italic className="h-3.5 w-3.5" />
                        Kursiv
                      </button>
                    </div>
                  </div>
                  <textarea
                    ref={descRef}
                    required
                    rows={4}
                    maxLength={5000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Beschreibung eingeben... Tipp: Markiere Text und klicke auf „Fett“ für **Dickschrift**."
                    className="min-h-[110px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Zuweisen an (Optional)
                  </label>
                  <select
                    value={assignedToId}
                    onChange={(e) => setAssignedToId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Nicht zugewiesen</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.display_name} (@{m.username})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Bilder hochladen */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Bilder hochladen (Optional, max. 8 Bilder)
                  </label>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleImageUpload(e.dataTransfer.files);
                    }}
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-3 text-xs text-slate-300 transition hover:border-blue-500/60 hover:bg-slate-900"
                  >
                    {uploadingImg ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                        <span>Bild wird hochgeladen...</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="h-4 w-4 text-blue-400" />
                        <span>
                          Bilder hierher ziehen oder auswählen (JPEG, PNG, WebP)
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingImg}
                      onChange={(e) => {
                        handleImageUpload(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {imageUrls.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {imageUrls.map((url, idx) => (
                        <div
                          key={idx}
                          className="relative overflow-hidden rounded-xl border border-slate-700"
                        >
                          <img
                            src={url}
                            alt={`Upload ${idx + 1}`}
                            className="h-16 w-20 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setImageUrls((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="absolute top-1 right-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Links hinzufügen */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Links hinzufügen (Optional)
                  </label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Titel (z. B. Dokument)"
                      className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-[1.5] rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddLink}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      Hinzufügen
                    </button>
                  </div>

                  {links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {links.map((lnk, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-blue-300"
                        >
                          <Link2 className="h-3 w-3" />
                          {lnk.label}
                          <button
                            type="button"
                            onClick={() =>
                              setLinks((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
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
                      : editingTopic
                        ? "Änderungen speichern"
                        : "Thema speichern"}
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
                className="absolute top-3 right-3 z-10 rounded-full bg-black/70 p-2 text-white transition hover:bg-black"
                title="Schließen"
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
