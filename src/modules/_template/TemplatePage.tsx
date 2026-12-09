"use client";

import React, { useCallback, useState } from "react";
import { Blocks, Send } from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { useTemplateModuleSocket } from "@/modules/_template/useModuleSocket";

export function TemplatePage() {
  const { user } = useRealtime();
  const [events, setEvents] = useState<Array<{ by: string; at: string }>>([]);
  const [sending, setSending] = useState(false);

  const handlePing = useCallback((payload: { by: string; at: string }) => {
    setEvents((prev) => [payload, ...prev].slice(0, 5));
  }, []);

  useTemplateModuleSocket(handlePing);

  const triggerTestEvent = async () => {
    setSending(true);
    try {
      await fetch("/api/modules/template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Modul-Echtzeit-Test" }),
      });
    } finally {
      setSending(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-500/15 p-2.5 text-indigo-400">
              <Blocks className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Modul-Vorlage (`src/modules/_template/`)
              </h2>
              <p className="text-xs text-slate-400">
                Referenz-Implementierung für neue Module mit RBAC, API-Route und
                Socket.IO-Hook.
              </p>
            </div>
          </div>

          <button
            onClick={triggerTestEvent}
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            Live-Event testen
          </button>
        </div>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Empfangene Modul-Events
          </p>
          {events.length === 0 ? (
            <p className="text-xs text-slate-500">
              Noch keine Events empfangen. Klicke oben auf „Live-Event testen“.
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-300">
              {events.map((ev, idx) => (
                <li key={idx} className="flex items-center justify-between">
                  <span>Ping von {ev.by}</span>
                  <span className="text-slate-500">
                    {new Date(ev.at).toLocaleTimeString("de-DE")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
