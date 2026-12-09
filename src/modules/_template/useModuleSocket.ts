"use client";

import { useEffect } from "react";
import { useRealtime } from "@/components/RealtimeProvider";

/**
 * Beispiel-Hook für modul-spezifische Socket.IO-Events.
 * Nutzt den bereits authentifizierten Socket aus `RealtimeProvider`.
 */
export function useTemplateModuleSocket(
  onPing: (payload: { by: string; at: string }) => void
) {
  const { socket } = useRealtime();

  useEffect(() => {
    if (!socket) return;

    socket.on("module:template:ping", onPing);
    return () => {
      socket.off("module:template:ping", onPing);
    };
  }, [socket, onPing]);
}
