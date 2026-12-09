"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import type { ClientUser } from "@/types/app";
import { AvatarCropModal } from "@/components/AvatarCropModal";

interface RealtimeContextValue {
  user: ClientUser | null;
  setUser: React.Dispatch<React.SetStateAction<ClientUser | null>>;
  loading: boolean;
  socket: Socket | null;
  isConnected: boolean;
  onlineUserIds: Set<string>;
  logout: () => Promise<void>;
  openAvatarModal: () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let clientSocket: Socket | null = null;

    async function init() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          router.replace("/");
          return;
        }
        const data = await res.json();
        if (!active) return;

        setUser(data.user);
        setOnlineUserIds(new Set(data.onlineUserIds ?? []));
        setLoading(false);

        clientSocket = io({
          path: "/socket.io",
          withCredentials: true,
          transports: ["websocket", "polling"],
          reconnectionDelay: 500,
          reconnectionDelayMax: 3000,
        });

        clientSocket.on("connect", () => {
          if (active) setIsConnected(true);
        });

        clientSocket.on("disconnect", () => {
          if (active) setIsConnected(false);
        });

        clientSocket.on("connect_error", (err) => {
          if (active) setIsConnected(false);
          if (err.message === "UNAUTHORIZED") {
            router.replace("/");
          }
        });

        clientSocket.on("presence:update", (ids: string[]) => {
          if (active) setOnlineUserIds(new Set(ids));
        });

        clientSocket.on("user:updated", (updatedUser: ClientUser) => {
          if (!active) return;
          setUser((prev) =>
            prev && prev.id === updatedUser.id ? updatedUser : prev
          );
        });

        clientSocket.on(
          "user:kicked",
          (payload: { reason?: string } | undefined) => {
            if (!active) return;
            clientSocket?.disconnect();
            const reason = payload?.reason ?? "Dein Account wurde deaktiviert";
            router.replace(`/?reason=${encodeURIComponent(reason)}`);
          }
        );

        setSocket(clientSocket);
      } catch {
        if (active) router.replace("/");
      }
    }

    init();

    return () => {
      active = false;
      if (clientSocket) {
        clientSocket.disconnect();
      }
    };
  }, [router]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      socket?.disconnect();
      router.replace("/");
    }
  }, [router, socket]);

  const openAvatarModal = useCallback(() => {
    setAvatarModalOpen(true);
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        user,
        setUser,
        loading,
        socket,
        isConnected,
        onlineUserIds,
        logout,
        openAvatarModal,
      }}
    >
      {children}
      <AvatarCropModal
        isOpen={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        onSuccess={(updatedUser) => setUser(updatedUser)}
      />
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error("useRealtime must be used inside RealtimeProvider");
  }
  return ctx;
}
