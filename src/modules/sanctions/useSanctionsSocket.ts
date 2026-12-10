"use client";

import { useEffect } from "react";
import { useRealtime } from "@/components/RealtimeProvider";
import type { FactionStrikeItem } from "@/types/app";

interface UseSanctionsSocketHandlers {
  onCreated: (strike: FactionStrikeItem) => void;
  onUpdated: (strike: FactionStrikeItem) => void;
  onDeleted: (payload: { id: string }) => void;
}

export function useSanctionsSocket({
  onCreated,
  onUpdated,
  onDeleted,
}: UseSanctionsSocketHandlers) {
  const { socket } = useRealtime();

  useEffect(() => {
    if (!socket) return;

    socket.on("sanctions:strike:created", onCreated);
    socket.on("sanctions:strike:updated", onUpdated);
    socket.on("sanctions:strike:deleted", onDeleted);

    return () => {
      socket.off("sanctions:strike:created", onCreated);
      socket.off("sanctions:strike:updated", onUpdated);
      socket.off("sanctions:strike:deleted", onDeleted);
    };
  }, [socket, onCreated, onUpdated, onDeleted]);
}
