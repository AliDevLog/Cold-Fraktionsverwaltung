"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Globe,
  Lock,
  Clock,
  Pencil,
  Trash2,
  X,
  BellRing,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { AppointmentItem } from "@/types/app";

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONTH_NAMES = [
  "Januar",
  "Februar",
  "März",
  "April",
  "Mai",
  "Juni",
  "Juli",
  "August",
  "September",
  "Oktober",
  "November",
  "Dezember",
];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toTimeInput(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
}

/**
 * Ein Termin gilt als fällig, sobald seine Startzeit erreicht wurde (und noch am selben Tag / innerhalb von 12h liegt).
 */
function isAppointmentDue(item: AppointmentItem, nowMs: number): boolean {
  const startMs = new Date(item.starts_at).getTime();
  if (Number.isNaN(startMs)) return false;
  const diff = nowMs - startMs;
  return diff >= 0 && diff <= 12 * 60 * 60 * 1000;
}

export default function AppointmentsPage() {
  const { user, socket } = useRealtime();
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Calendar navigation & selection
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState(() =>
    toDateKey(new Date())
  );

  // Create / Edit Modal & Day Manage Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [dayModalKey, setDayModalKey] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<AppointmentItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dateInput, setDateInput] = useState(() => toDateKey(new Date()));
  const [timeInput, setTimeInput] = useState("18:00");
  const [isGlobal, setIsGlobal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Tick every 15 seconds so due appointments start blinking automatically
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const loadAppointments = useCallback(async () => {
    const res = await fetch("/api/appointments", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAppointments(data.appointments);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (item: AppointmentItem) => {
      setAppointments((prev) => {
        if (prev.some((a) => a.id === item.id)) return prev;
        return [...prev, item].sort(
          (a, b) =>
            new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
        );
      });
    };

    const onUpdated = (item: AppointmentItem) => {
      setAppointments((prev) => {
        const exists = prev.some((a) => a.id === item.id);
        const next = exists
          ? prev.map((a) => (a.id === item.id ? item : a))
          : [...prev, item];
        return next.sort(
          (a, b) =>
            new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
        );
      });
    };

    const onDeleted = ({ id }: { id: string }) => {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
    };

    socket.on("appointment:created", onCreated);
    socket.on("appointment:updated", onUpdated);
    socket.on("appointment:deleted", onDeleted);

    return () => {
      socket.off("appointment:created", onCreated);
      socket.off("appointment:updated", onUpdated);
      socket.off("appointment:deleted", onDeleted);
    };
  }, [socket]);

  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, AppointmentItem[]>();
    for (const item of appointments) {
      const key = toDateKey(new Date(item.starts_at));
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }, [appointments]);

  const dueAppointments = useMemo(
    () => appointments.filter((a) => isAppointmentDue(a, nowMs)),
    [appointments, nowMs]
  );

  const selectedDayAppointments = useMemo(
    () => appointmentsByDay.get(selectedDayKey) ?? [],
    [appointmentsByDay, selectedDayKey]
  );

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ date: Date | null; key: string }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: null, key: `empty-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, key: toDateKey(d) });
    }
    return cells;
  }, [viewDate]);

  const openCreateModal = (dayKey?: string) => {
    setEditingItem(null);
    setTitle("");
    setDescription("");
    setDateInput(dayKey || selectedDayKey);
    setTimeInput("18:00");
    setIsGlobal(false);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: AppointmentItem) => {
    const d = new Date(item.starts_at);
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setDateInput(toDateKey(d));
    setTimeInput(toTimeInput(d));
    setIsGlobal(item.is_global);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);

    try {
      const localDateTime = new Date(`${dateInput}T${timeInput}:00`);
      if (Number.isNaN(localDateTime.getTime())) {
        setModalError("Bitte gültiges Datum und Uhrzeit angeben.");
        setSubmitting(false);
        return;
      }

      const url = editingItem
        ? `/api/appointments/${editingItem.id}`
        : "/api/appointments";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          starts_at: localDateTime.toISOString(),
          is_global: isGlobal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Termin konnte nicht gespeichert werden.");
        setSubmitting(false);
        return;
      }

      setSelectedDayKey(dateInput);
      setModalOpen(false);
    } catch {
      setModalError("Netzwerkfehler beim Speichern.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: AppointmentItem) => {
    if (!window.confirm(`Termin „${item.title}“ wirklich löschen?`)) return;
    setError(null);
    const res = await fetch(`/api/appointments/${item.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Löschen fehlgeschlagen.");
    }
  };

  const canModify = (item: AppointmentItem) =>
    user &&
    (item.created_by_id === user.id ||
      (item.is_global && user.role_level === 3));

  const todayKey = toDateKey(new Date());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Terminkalender ({appointments.length})
          </h2>
          <p className="text-xs text-slate-400">
            Persönliche oder globale Termine planen – fällige Termine blinken
            automatisch auf
          </p>
        </div>

        <button
          onClick={() => openCreateModal(selectedDayKey)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500"
        >
          <Plus className="h-4 w-4" />
          Termin erstellen
        </button>
      </div>

      {/* Blinkende Fälligkeits-Leiste */}
      {dueAppointments.length > 0 && (
        <motion.div
          animate={{ opacity: [1, 0.55, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/60 bg-red-500/15 px-5 py-3.5 shadow-lg shadow-red-500/15"
        >
          <div className="flex items-center gap-3">
            <BellRing className="h-5 w-5 text-red-400" />
            <div>
              <p className="text-sm font-bold text-red-200">
                {dueAppointments.length} Termin(e) aktuell fällig!
              </p>
              <p className="text-xs text-red-300/90">
                {dueAppointments
                  .map(
                    (d) =>
                      `${d.title} (${new Date(d.starts_at).toLocaleTimeString(
                        "de-DE",
                        { hour: "2-digit", minute: "2-digit" }
                      )} Uhr)`
                  )
                  .join(" · ")}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Calendar + Selected Day Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">
              {MONTH_NAMES[viewDate.getMonth()]} {viewDate.getFullYear()}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDayKey(toDateKey(now));
                }}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Heute
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewDate(
                    (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)
                  )
                }
                className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewDate(
                    (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)
                  )
                }
                className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-300 hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-400">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-2">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              if (!cell.date) {
                return <div key={cell.key} className="h-16 rounded-xl" />;
              }

              const dayItems = appointmentsByDay.get(cell.key) ?? [];
              const hasDue = dayItems.some((a) => isAppointmentDue(a, nowMs));
              const hasGlobal = dayItems.some((a) => a.is_global);
              const hasPersonal = dayItems.some((a) => !a.is_global);
              const isSelected = cell.key === selectedDayKey;
              const isToday = cell.key === todayKey;

              return (
                <button
                  key={cell.key}
                  type="button"
                  title="Klick: Tag auswählen · Doppelklick: Termin erstellen oder verwalten"
                  onClick={() => setSelectedDayKey(cell.key)}
                  onDoubleClick={() => {
                    setSelectedDayKey(cell.key);
                    if (dayItems.length === 0) {
                      openCreateModal(cell.key);
                    } else {
                      setDayModalKey(cell.key);
                    }
                  }}
                  className={`relative flex h-16 flex-col items-center justify-between rounded-xl border p-2 text-xs transition ${
                    hasDue
                      ? "animate-pulse border-red-500/70 bg-red-500/15 text-red-200"
                      : isSelected
                        ? "border-blue-500 bg-blue-600/20 text-white"
                        : isToday
                          ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-200"
                          : "border-slate-800/80 bg-slate-950/50 text-slate-300 hover:border-slate-700 hover:bg-slate-900"
                  }`}
                >
                  <span
                    className={`font-semibold ${
                      isToday ? "text-blue-300" : ""
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>

                  <div className="flex items-center gap-1">
                    {hasPersonal && (
                      <span
                        title="Persönlicher Termin"
                        className="h-2 w-2 rounded-full bg-sky-400"
                      />
                    )}
                    {hasGlobal && (
                      <span
                        title="Globaler Termin"
                        className="h-2 w-2 rounded-full bg-amber-400"
                      />
                    )}
                    {dayItems.length > 0 && (
                      <span className="text-[10px] text-slate-400">
                        {dayItems.length}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              Persönlich (nur für dich)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Global (für alle sichtbar)
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-300">
              <span className="h-2 w-2 animate-ping rounded-full bg-red-400" />
              Fälliger Termin blinkt
            </span>
          </div>
        </div>

        {/* Selected Day Appointments */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-white">
                Termine am{" "}
                {new Date(`${selectedDayKey}T12:00:00`).toLocaleDateString(
                  "de-DE",
                  {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  }
                )}
              </h3>
              <p className="text-xs text-slate-400">
                {selectedDayAppointments.length} Eintrag/Einträge
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(selectedDayKey)}
              className="rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/25"
            >
              + Für Tag
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Lade Termine...
            </p>
          ) : selectedDayAppointments.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 py-10 text-center text-sm text-slate-500">
              <CalendarDays className="mx-auto mb-2 h-7 w-7 text-slate-600" />
              Keine Termine für diesen Tag.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedDayAppointments.map((item) => {
                const due = isAppointmentDue(item, nowMs);
                const editable = canModify(item);

                return (
                  <motion.div
                    key={item.id}
                    layout
                    animate={
                      due
                        ? {
                            boxShadow: [
                              "0 0 0px rgba(239,68,68,0.2)",
                              "0 0 18px rgba(239,68,68,0.65)",
                              "0 0 0px rgba(239,68,68,0.2)",
                            ],
                          }
                        : undefined
                    }
                    transition={
                      due
                        ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" }
                        : undefined
                    }
                    className={`rounded-xl border p-4 transition ${
                      due
                        ? "border-red-500 bg-red-950/35"
                        : item.is_global
                          ? "border-amber-500/35 bg-amber-950/15"
                          : "border-slate-800 bg-slate-950/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-white">
                            {item.title}
                          </h4>
                          {due && (
                            <span className="inline-flex animate-pulse items-center gap-1 rounded-full bg-red-500/25 px-2 py-0.5 text-[10px] font-bold text-red-300">
                              <BellRing className="h-3 w-3" />
                              FÄLLIG
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1 text-slate-200">
                            <Clock className="h-3.5 w-3.5 text-blue-400" />
                            {new Date(item.starts_at).toLocaleTimeString(
                              "de-DE",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}{" "}
                            Uhr
                          </span>
                          {item.is_global ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                              <Globe className="h-3 w-3" />
                              Global
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                              <Lock className="h-3 w-3" />
                              Persönlich
                            </span>
                          )}
                        </div>
                      </div>

                      {editable && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Termin bearbeiten"
                            className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Termin löschen"
                            className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {item.description && (
                      <p className="mt-2.5 break-all text-xs leading-relaxed text-slate-300">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500">
                        Erstellt von {item.created_by?.display_name ?? "Unbekannt"}
                      </p>

                      {(() => {
                        const targetUrl =
                          item.link_url ||
                          (item.title.startsWith("Konzept: ")
                            ? `/dashboard/concepts?search=${encodeURIComponent(
                                item.title.replace("Konzept: ", "")
                              )}&open=1`
                            : null);

                        if (!targetUrl) return null;

                        return (
                          <Link
                            href={targetUrl}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-500/40 bg-blue-500/15 px-2.5 py-1 text-xs font-medium text-blue-300 transition hover:bg-blue-500/25"
                          >
                            <span>Zum Konzept</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        );
                      })()}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Day Management Modal (Doppelklick auf Tag mit Terminen) */}
      <AnimatePresence>
        {dayModalKey && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setDayModalKey(null)}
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
                    Termine am{" "}
                    {new Date(`${dayModalKey}T12:00:00`).toLocaleDateString(
                      "de-DE",
                      {
                        day: "2-digit",
                        month: "long",
                        year: "numeric",
                      }
                    )}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Bestehende Termine verwalten oder neuen hinzufügen
                  </p>
                </div>
                <button
                  onClick={() => setDayModalKey(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {(appointmentsByDay.get(dayModalKey) ?? []).map((item) => {
                  const due = isAppointmentDue(item, nowMs);
                  const editable = canModify(item);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                        due
                          ? "border-red-500/70 bg-red-950/30"
                          : "border-slate-800 bg-slate-950/60"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {new Date(item.starts_at).toLocaleTimeString(
                            "de-DE",
                            { hour: "2-digit", minute: "2-digit" }
                          )}{" "}
                          Uhr · {item.is_global ? "Global" : "Persönlich"}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {(() => {
                          const targetUrl =
                            item.link_url ||
                            (item.title.startsWith("Konzept: ")
                              ? `/dashboard/concepts?search=${encodeURIComponent(
                                  item.title.replace("Konzept: ", "")
                                )}&open=1`
                              : null);
                          if (!targetUrl) return null;
                          return (
                            <Link
                              href={targetUrl}
                              onClick={() => setDayModalKey(null)}
                              title="Zum Konzept wechseln"
                              className="rounded-lg border border-blue-500/40 bg-blue-500/15 p-1.5 text-blue-300 hover:bg-blue-500/25"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          );
                        })()}
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDayModalKey(null);
                                openEditModal(item);
                              }}
                              title="Termin bearbeiten"
                              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              title="Termin löschen"
                              className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setDayModalKey(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Schließen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const key = dayModalKey;
                    setDayModalKey(null);
                    openCreateModal(key);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-4 w-4" />
                  Neuer Termin
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Edit Modal */}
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
                    {editingItem ? "Termin bearbeiten" : "Neuer Termin"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Datum, Uhrzeit & Sichtbarkeit festlegen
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
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Titel *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="z. B. Fraktionsbesprechung"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Datum *
                    </label>
                    <input
                      type="date"
                      required
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Uhrzeit *
                    </label>
                    <input
                      type="time"
                      required
                      value={timeInput}
                      onChange={(e) => setTimeInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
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
                    placeholder="Weitere Infos zum Termin..."
                    className="min-h-[90px] w-full resize-y rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Sichtbarkeit
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsGlobal(false)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        !isGlobal
                          ? "border-sky-500 bg-sky-500/20 text-sky-300"
                          : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <Lock className="h-4 w-4" />
                      Nur für mich
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsGlobal(true)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        isGlobal
                          ? "border-amber-500 bg-amber-500/20 text-amber-300"
                          : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <Globe className="h-4 w-4" />
                      Global (Alle)
                    </button>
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
                      : editingItem
                        ? "Änderungen speichern"
                        : "Termin speichern"}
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
