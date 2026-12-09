"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  UserPlus,
  Search,
  KeyRound,
  Ban,
  CheckCircle,
  Trash2,
  Copy,
  Check,
  Wand2,
  X,
  ShieldAlert,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import type { ClientUser } from "@/types/app";

function generateRandomPassword(length = 14): string {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[array[i] % chars.length];
  }
  return out;
}

export default function AdminUsersPage() {
  const router = useRouter();
  const { user: currentUser, socket, onlineUserIds } = useRealtime();

  const [users, setUsers] = useState<ClientUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create User Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<number>(1);
  const [copiedCreate, setCopiedCreate] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<ClientUser | null>(null);
  const [resetPw, setResetPw] = useState("");
  const [copiedReset, setCopiedReset] = useState(false);
  const [submittingReset, setSubmittingReset] = useState(false);

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.status === 403) {
      router.replace("/dashboard");
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    if (currentUser && currentUser.role_level < 3) {
      router.replace("/dashboard");
      return;
    }
    if (currentUser?.role_level === 3) {
      loadUsers();
    }
  }, [currentUser, router, loadUsers]);

  useEffect(() => {
    if (!socket) return;

    const onCreated = (u: ClientUser) => {
      setUsers((prev) => {
        if (prev.some((x) => x.id === u.id)) return prev;
        return [...prev, u];
      });
    };
    const onUpdated = (u: ClientUser) => {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? u : x)));
    };
    const onStatus = (u: ClientUser) => {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? u : x)));
    };
    const onDeleted = ({ id }: { id: string }) => {
      setUsers((prev) => prev.filter((x) => x.id !== id));
    };

    socket.on("user:created", onCreated);
    socket.on("user:updated", onUpdated);
    socket.on("user:status_changed", onStatus);
    socket.on("user:deleted", onDeleted);

    return () => {
      socket.off("user:created", onCreated);
      socket.off("user:updated", onUpdated);
      socket.off("user:status_changed", onStatus);
      socket.off("user:deleted", onDeleted);
    };
  }, [socket]);

  const activeAdminCount = useMemo(
    () => users.filter((u) => u.role_level === 3 && u.is_active).length,
    [users]
  );

  const isLastActiveAdmin = (u: ClientUser) =>
    u.role_level === 3 && u.is_active && activeAdminCount <= 1;

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.display_name.toLowerCase().includes(search.toLowerCase());
    const matchesRole =
      roleFilter === "all" || u.role_level === Number(roleFilter);
    return matchesSearch && matchesRole;
  });

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCreate(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          display_name: newDisplayName,
          password: newPassword,
          role_level: newRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Benutzer konnte nicht erstellt werden.",
        });
      } else {
        setFeedback({
          type: "success",
          text: `Benutzer "${data.user.display_name}" erfolgreich angelegt.`,
        });
        setCreateOpen(false);
        setNewUsername("");
        setNewDisplayName("");
        setNewPassword("");
        setNewRole(1);
      }
    } catch {
      setFeedback({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleRoleChange = async (target: ClientUser, nextRole: number) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/users/${target.id}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role_level: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
    } else {
      setFeedback({
        type: "success",
        text: `Rang von ${target.display_name} aktualisiert.`,
      });
    }
  };

  const handleToggleStatus = async (target: ClientUser) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/users/${target.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !target.is_active }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
    } else {
      setFeedback({
        type: "success",
        text: target.is_active
          ? `${target.display_name} wurde gesperrt und sofort abgemeldet.`
          : `${target.display_name} wurde entsperrt.`,
      });
    }
  };

  const handleDeleteUser = async (target: ClientUser) => {
    if (
      !window.confirm(
        `Möchtest du den Account "${target.display_name}" (@${target.username}) wirklich unwiderruflich löschen?`
      )
    ) {
      return;
    }
    setFeedback(null);
    const res = await fetch(`/api/admin/users/${target.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
    } else {
      setFeedback({
        type: "success",
        text: `Account "${target.display_name}" wurde gelöscht.`,
      });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setSubmittingReset(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/users/${resetTarget.id}/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ new_password: resetPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
      } else {
        setFeedback({
          type: "success",
          text: `Passwort für ${resetTarget.display_name} zurückgesetzt & aktive Sitzungen beendet.`,
        });
        setResetTarget(null);
        setResetPw("");
      }
    } catch {
      setFeedback({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSubmittingReset(false);
    }
  };

  if (!currentUser || currentUser.role_level < 3) return null;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Benutzerverwaltung
          </h2>
          <p className="text-xs text-slate-400">
            Accounts anlegen, Ränge verwalten, Passwörter zurücksetzen &
            Sperrungen durchführen
          </p>
        </div>

        <button
          onClick={() => {
            setNewPassword(generateRandomPassword());
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500"
        >
          <UserPlus className="h-4 w-4" />
          Neuer Benutzer
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            onClick={() => setFeedback(null)}
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nach Benutzername oder Anzeigename filtern..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900/70 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-2.5 text-sm text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="all">Alle Ränge</option>
          <option value="1">Rang 1: Junior Fraktionsverwaltung</option>
          <option value="2">Rang 2: Fraktionsverwaltung</option>
          <option value="3">Rang 3: Fraktionsverwaltungs-Leitung</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Mitglied</th>
                <th className="px-5 py-3.5">Rang</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-slate-400"
                  >
                    Lade Benutzer...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-slate-400"
                  >
                    Keine passenden Benutzer gefunden.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isOnline = onlineUserIds.has(u.id);
                  const protectedAdmin = isLastActiveAdmin(u);
                  return (
                    <tr
                      key={u.id}
                      className="transition hover:bg-slate-800/30"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <img
                              src={u.avatar_url || "/default-avatar.svg"}
                              alt={u.display_name}
                              className="h-10 w-10 rounded-full border border-slate-700 object-cover"
                            />
                            <span
                              title={isOnline ? "Online" : "Offline"}
                              className={`absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-slate-900 ${
                                isOnline ? "bg-emerald-400" : "bg-slate-600"
                              }`}
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">
                                {u.display_name}
                              </span>
                              {u.id === currentUser.id && (
                                <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-medium text-blue-300">
                                  Du
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-slate-400">
                              @{u.username}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Rang von ${u.display_name}`}
                            value={u.role_level}
                            disabled={protectedAdmin}
                            onChange={(e) =>
                              handleRoleChange(u, Number(e.target.value))
                            }
                            className="rounded-lg border border-slate-700 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <option value={1}>
                              1: Junior Fraktionsverwaltung
                            </option>
                            <option value={2}>2: Fraktionsverwaltung</option>
                            <option value={3}>
                              3: Fraktionsverwaltungs-Leitung
                            </option>
                          </select>
                          <div className="hidden xl:block">
                            <RoleBadge roleLevel={u.role_level} compact />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.is_active
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-red-500/15 text-red-300"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              u.is_active ? "bg-emerald-400" : "bg-red-400"
                            }`}
                          />
                          {u.is_active ? "Aktiv" : "Gesperrt"}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            title="Passwort zurücksetzen"
                            onClick={() => {
                              setResetTarget(u);
                              setResetPw(generateRandomPassword());
                            }}
                            className="rounded-lg border border-slate-700/80 bg-slate-800/60 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>

                          <button
                            title={
                              protectedAdmin
                                ? "Letzter aktiver Leitungs-Account geschützt"
                                : u.is_active
                                  ? "Account sperren"
                                  : "Account entsperren"
                            }
                            disabled={protectedAdmin}
                            onClick={() => handleToggleStatus(u)}
                            className={`rounded-lg border p-2 transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              u.is_active
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                            }`}
                          >
                            {u.is_active ? (
                              <Ban className="h-4 w-4" />
                            ) : (
                              <CheckCircle className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            title={
                              protectedAdmin
                                ? "Letzter aktiver Leitungs-Account geschützt"
                                : u.id === currentUser.id
                                  ? "Eigenen Account nicht löschbar"
                                  : "Account löschen"
                            }
                            disabled={protectedAdmin || u.id === currentUser.id}
                            onClick={() => handleDeleteUser(u)}
                            className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-800/80 bg-slate-950/40 px-5 py-3 text-xs text-slate-400">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <span>
            Anti-Lockout-Schutz aktiv: Der letzte verbleibende aktive Account
            mit Rang 3 kann weder herabgestuft, gesperrt noch gelöscht werden.
          </span>
        </div>
      </div>

      {/* Create User Modal */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setCreateOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">
                  Neuen Benutzer anlegen
                </h3>
                <button
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreateUser} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Benutzername
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="z. B. m.mustermann"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Anzeigename
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={64}
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="z. B. Max Mustermann"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Initiales Passwort (min. 10 Zeichen)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={10}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      title="Passwort generieren"
                      onClick={() => setNewPassword(generateRandomPassword())}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-300 hover:bg-slate-700"
                    >
                      <Wand2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Kopieren"
                      onClick={() => {
                        navigator.clipboard.writeText(newPassword);
                        setCopiedCreate(true);
                        setTimeout(() => setCopiedCreate(false), 1800);
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-300 hover:bg-slate-700"
                    >
                      {copiedCreate ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Rang
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value={1}>1 — Junior Fraktionsverwaltung</option>
                    <option value={2}>2 — Fraktionsverwaltung</option>
                    <option value={3}>3 — Fraktionsverwaltungs-Leitung</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCreate}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    {submittingCreate ? "Erstelle..." : "Account anlegen"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reset Password Modal */}
      <AnimatePresence>
        {resetTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setResetTarget(null)}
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
                    Passwort zurücksetzen
                  </h3>
                  <p className="text-xs text-slate-400">
                    Für {resetTarget.display_name} (@{resetTarget.username})
                  </p>
                </div>
                <button
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Neues Einmal-Passwort (min. 10 Zeichen)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={10}
                      value={resetPw}
                      onChange={(e) => setResetPw(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setResetPw(generateRandomPassword())}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-300 hover:bg-slate-700"
                    >
                      <Wand2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(resetPw);
                        setCopiedReset(true);
                        setTimeout(() => setCopiedReset(false), 1800);
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 text-slate-300 hover:bg-slate-700"
                    >
                      {copiedReset ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-amber-400/90">
                    Hinweis: Alle aktiven Sitzungen dieses Benutzers werden
                    sofort beendet.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReset}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-60"
                  >
                    {submittingReset ? "Setze zurück..." : "Passwort setzen"}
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
