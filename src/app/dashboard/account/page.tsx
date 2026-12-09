"use client";

import React, { useEffect, useState } from "react";
import { Camera, CheckCircle2, AlertCircle, KeyRound, User } from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";

export default function AccountPage() {
  const { user, setUser, openAvatarModal } = useRealtime();

  const [displayName, setDisplayName] = useState("");
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name);
    }
  }, [user]);

  if (!user) return null;

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: displayName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({
          type: "error",
          text: data.error || "Speichern fehlgeschlagen.",
        });
      } else {
        setUser(data.user);
        setProfileMsg({
          type: "success",
          text: "Anzeigename erfolgreich aktualisiert.",
        });
      }
    } catch {
      setProfileMsg({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 10) {
      setPasswordMsg({
        type: "error",
        text: "Das neue Passwort muss mindestens 10 Zeichen lang sein.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: "error",
        text: "Die neuen Passwörter stimmen nicht überein.",
      });
      return;
    }

    setSavingPassword(true);

    try {
      const res = await fetch("/api/user/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordMsg({
          type: "error",
          text: data.error || "Passwortänderung fehlgeschlagen.",
        });
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordMsg({
          type: "success",
          text: "Passwort geändert. Alle anderen aktiven Sitzungen wurden abgemeldet.",
        });
      }
    } catch {
      setPasswordMsg({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Profil & Avatar */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-blue-500/15 p-2.5 text-blue-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Profil-Einstellungen
            </h2>
            <p className="text-xs text-slate-400">
              Anzeigename und Profilbild anpassen
            </p>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <img
            src={user.avatar_url || "/default-avatar.svg"}
            alt={user.display_name}
            className="h-16 w-16 rounded-full border border-slate-700 object-cover"
          />
          <div className="flex-1">
            <p className="text-sm font-medium text-white">@{user.username}</p>
            <div className="mt-1">
              <RoleBadge roleLevel={user.role_level} />
            </div>
          </div>
          <button
            type="button"
            onClick={openAvatarModal}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <Camera className="h-4 w-4 text-blue-400" />
            Bild ändern
          </button>
        </div>

        {profileMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${
              profileMsg.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {profileMsg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{profileMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Anzeigename
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={64}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
          >
            {savingProfile ? "Speichern..." : "Anzeigename speichern"}
          </button>
        </form>
      </div>

      {/* Passwort ändern */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-400">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              Passwort ändern
            </h2>
            <p className="text-xs text-slate-400">
              Mindestens 10 Zeichen · Beendet alle anderen aktiven Sitzungen
            </p>
          </div>
        </div>

        {passwordMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${
              passwordMsg.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {passwordMsg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{passwordMsg.text}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Aktuelles Passwort
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Neues Passwort (min. 10 Zeichen)
            </label>
            <input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Neues Passwort bestätigen
            </label>
            <input
              type="password"
              required
              minLength={10}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-500 disabled:opacity-60"
          >
            {savingPassword ? "Wird geändert..." : "Passwort aktualisieren"}
          </button>
        </form>
      </div>
    </div>
  );
}
