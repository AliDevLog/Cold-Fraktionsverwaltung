"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  User,
  ShieldCheck,
  Image as ImageIcon,
  Upload,
  Loader2,
  Check,
  Palette,
  RotateCcw,
  Save,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import { BACKGROUND_PRESETS, DEFAULT_BACKGROUND_ID } from "@/lib/backgrounds";
import {
  DEFAULT_THEME_CONFIG,
  resolveThemeConfig,
  THEME_PRESETS,
  type ThemeBorderRadius,
  type ThemeFontFamily,
  type UserThemeConfig,
} from "@/lib/theme";

export default function AccountPage() {
  const { user, setUser, openAvatarModal } = useRealtime();

  const [displayName, setDisplayName] = useState("");
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [bgMsg, setBgMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingBg, setSavingBg] = useState(false);

  const [draftTheme, setDraftTheme] = useState<UserThemeConfig>(
    DEFAULT_THEME_CONFIG
  );
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeMsg, setThemeMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name);
      setDraftTheme(resolveThemeConfig(user.theme_config));
    }
  }, [user]);

  const updateThemeField = <K extends keyof UserThemeConfig>(
    key: K,
    value: UserThemeConfig[K]
  ) => {
    const next = { ...draftTheme, [key]: value };
    setDraftTheme(next);
    setUser((prev) => (prev ? { ...prev, theme_config: next } : prev));
  };

  const applyThemePreset = (config: UserThemeConfig) => {
    setDraftTheme(config);
    setUser((prev) => (prev ? { ...prev, theme_config: config } : prev));
  };

  const handleSaveTheme = async () => {
    setThemeMsg(null);
    setSavingTheme(true);
    try {
      const res = await fetch("/api/user/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme_config: draftTheme }),
      });
      const data = await res.json();
      if (!res.ok) {
        setThemeMsg({
          type: "error",
          text: data.error || "Design konnte nicht gespeichert werden.",
        });
      } else {
        setUser(data.user);
        setThemeMsg({
          type: "success",
          text: "Dein individuelles Design wurde gespeichert.",
        });
      }
    } catch {
      setThemeMsg({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSavingTheme(false);
    }
  };

  const handleResetTheme = async () => {
    setThemeMsg(null);
    setSavingTheme(true);
    try {
      const res = await fetch("/api/user/theme", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setThemeMsg({
          type: "error",
          text: data.error || "Zurücksetzen fehlgeschlagen.",
        });
      } else {
        setDraftTheme(DEFAULT_THEME_CONFIG);
        setUser(data.user);
        setThemeMsg({
          type: "success",
          text: "Design auf Standard zurückgesetzt.",
        });
      }
    } catch {
      setThemeMsg({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSavingTheme(false);
    }
  };

  if (!user) return null;

  const activeBg = user.background_url || DEFAULT_BACKGROUND_ID;
  const isCustomBg = activeBg.startsWith("/uploads/backgrounds/");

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

  const handleSelectPreset = async (presetId: string) => {
    setBgMsg(null);
    setSavingBg(true);
    try {
      const res = await fetch("/api/user/background", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset_id: presetId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBgMsg({
          type: "error",
          text: data.error || "Hintergrund konnte nicht geändert werden.",
        });
      } else {
        setUser(data.user);
        setBgMsg({
          type: "success",
          text: "Hintergrund erfolgreich übernommen.",
        });
      }
    } catch {
      setBgMsg({ type: "error", text: "Netzwerkfehler." });
    } finally {
      setSavingBg(false);
    }
  };

  const handleUploadBackground = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setBgMsg({
        type: "error",
        text: "Das Hintergrundbild darf maximal 5 MB groß sein.",
      });
      return;
    }

    setBgMsg(null);
    setSavingBg(true);
    try {
      const fd = new FormData();
      fd.append("background", file);
      const res = await fetch("/api/user/background", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setBgMsg({
          type: "error",
          text: data.error || "Upload fehlgeschlagen.",
        });
      } else {
        setUser(data.user);
        setBgMsg({
          type: "success",
          text: "Individuelles Hintergrundbild gespeichert.",
        });
      }
    } catch {
      setBgMsg({ type: "error", text: "Netzwerkfehler beim Upload." });
    } finally {
      setSavingBg(false);
    }
  };

  return (
    <div className="space-y-6">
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

        {/* Sicherheit & Discord-Verknüpfung */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Sicherheit &amp; Discord-Login
              </h2>
              <p className="text-xs text-slate-400">
                Passwortlose Authentifizierung über Discord OAuth2 (PKCE)
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs text-slate-400">Verknüpfte Discord-ID</p>
              <p className="mt-1 font-mono text-base font-semibold text-indigo-300">
                {user.discord_id ||
                  "Nicht verknüpft (bitte Leitung kontaktieren)"}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs leading-relaxed text-emerald-200/90">
              Passwort-Logins sind vollständig deaktiviert. Dein Zugang ist
              ausschließlich über deinen verifizierten Discord-Account geschützt.
            </div>
          </div>
        </div>
      </div>

      {/* Individuelles Hintergrundbild */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-500/15 p-2.5 text-indigo-400">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Individuelles Hintergrundbild
              </h2>
              <p className="text-xs text-slate-400">
                Wähle eines der vorgeschlagenen Designs oder lade ein eigenes
                Hintergrundbild hoch (max. 5 MB)
              </p>
            </div>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleUploadBackground(e.dataTransfer.files?.[0]);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
          >
            {savingBg ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Wird gespeichert...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>Eigenes Bild hochladen</span>
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={savingBg}
              onChange={(e) => {
                handleUploadBackground(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        {bgMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${
              bgMsg.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {bgMsg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{bgMsg.text}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {BACKGROUND_PRESETS.map((preset) => {
            const selected = activeBg === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={savingBg}
                onClick={() => handleSelectPreset(preset.id)}
                className={`group relative overflow-hidden rounded-2xl border p-1 text-left transition ${
                  selected
                    ? "border-blue-500 ring-2 ring-blue-500/40"
                    : "border-slate-800 hover:border-slate-600"
                }`}
              >
                <div
                  style={{ backgroundImage: preset.cssGradient }}
                  className="h-24 w-full rounded-xl"
                />
                <div className="flex items-center justify-between px-2 py-2">
                  <span className="truncate text-xs font-medium text-slate-200">
                    {preset.label}
                  </span>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                  )}
                </div>
              </button>
            );
          })}

          {isCustomBg && (
            <div className="relative overflow-hidden rounded-2xl border border-blue-500 p-1 ring-2 ring-blue-500/40">
              <img
                src={activeBg}
                alt="Eigenes Hintergrundbild"
                className="h-24 w-full rounded-xl object-cover"
              />
              <div className="flex items-center justify-between px-2 py-2">
                <span className="truncate text-xs font-medium text-blue-300">
                  Eigenes Bild
                </span>
                <Check className="h-3.5 w-3.5 shrink-0 text-blue-400" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Design & Farben anpassen */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Design &amp; Farben selbst gestalten
              </h2>
              <p className="text-xs text-slate-400">
                Passe Schriftfarbe, Sidebar, Topbar, Karten, Akzentfarbe &amp;
                Schriftart in Echtzeit nach deinem Geschmack an
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={savingTheme}
              onClick={handleResetTheme}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Standard
            </button>
            <button
              type="button"
              disabled={savingTheme}
              onClick={handleSaveTheme}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 disabled:opacity-50"
            >
              {savingTheme ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Design speichern
            </button>
          </div>
        </div>

        {themeMsg && (
          <div
            className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${
              themeMsg.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {themeMsg.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{themeMsg.text}</span>
          </div>
        )}

        {/* Fertige Design-Vorlagen */}
        <div className="mb-6">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Design-Vorlagen (Vorschau sofort)
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEME_PRESETS.map((preset) => {
              const isSelected =
                draftTheme.accentColor.toLowerCase() ===
                  preset.config.accentColor.toLowerCase() &&
                draftTheme.sidebarBg.toLowerCase() ===
                  preset.config.sidebarBg.toLowerCase() &&
                draftTheme.cardBg.toLowerCase() ===
                  preset.config.cardBg.toLowerCase();

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyThemePreset(preset.config)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-white">
                      {preset.label}
                    </span>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span
                        title="Akzentfarbe"
                        style={{ backgroundColor: preset.config.accentColor }}
                        className="h-4 w-4 rounded-full border border-white/20"
                      />
                      <span
                        title="Sidebar"
                        style={{ backgroundColor: preset.config.sidebarBg }}
                        className="h-4 w-4 rounded-full border border-white/20"
                      />
                      <span
                        title="Karten"
                        style={{ backgroundColor: preset.config.cardBg }}
                        className="h-4 w-4 rounded-full border border-white/20"
                      />
                      <span
                        title="Schrift"
                        style={{ backgroundColor: preset.config.textColor }}
                        className="h-4 w-4 rounded-full border border-white/20"
                      />
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-blue-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Individuelle Farb-Picker */}
        <div className="mb-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Eigene Farben anpassen
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  key: "accentColor",
                  label: "Akzentfarbe (Buttons & Aktiv)",
                },
                {
                  key: "textColor",
                  label: "Schriftfarbe (Haupttext)",
                },
                {
                  key: "mutedTextColor",
                  label: "Sekundäre Schriftfarbe",
                },
                {
                  key: "sidebarBg",
                  label: "Sidebar-Hintergrund",
                },
                {
                  key: "sidebarTextColor",
                  label: "Sidebar-Schriftfarbe",
                },
                {
                  key: "topbarBg",
                  label: "Topbar-Hintergrund",
                },
                {
                  key: "cardBg",
                  label: "Karten- & Box-Hintergrund",
                },
                {
                  key: "borderColor",
                  label: "Rahmen- & Linienfarbe",
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <label className="mb-2 block text-[11px] font-medium text-slate-300">
                  {item.label}
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={draftTheme[item.key]}
                    onChange={(e) => updateThemeField(item.key, e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 p-0.5"
                  />
                  <input
                    type="text"
                    value={draftTheme[item.key]}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (/^#[0-9a-fA-F]{0,6}$/.test(v)) {
                        setDraftTheme((prev) => ({ ...prev, [item.key]: v }));
                        if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                          updateThemeField(item.key, v);
                        }
                      }
                    }}
                    maxLength={7}
                    className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Transparenz, Schriftart & Ecken-Stil */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                Sidebar-Deckkraft
              </span>
              <span className="font-mono text-blue-400">
                {draftTheme.sidebarOpacity}%
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={100}
              value={draftTheme.sidebarOpacity}
              onChange={(e) =>
                updateThemeField("sidebarOpacity", Number(e.target.value))
              }
              className="w-full accent-blue-500"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Schriftart
            </label>
            <select
              value={draftTheme.fontFamily}
              onChange={(e) =>
                updateThemeField(
                  "fontFamily",
                  e.target.value as ThemeFontFamily
                )
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="inter">Inter (Standard)</option>
              <option value="modern">Modern Sans</option>
              <option value="mono">Monospace (Technisch)</option>
              <option value="serif">Serif (Klassisch)</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
            <label className="mb-2 block text-xs font-medium text-slate-300">
              Ecken-Stil
            </label>
            <select
              value={draftTheme.borderRadius}
              onChange={(e) =>
                updateThemeField(
                  "borderRadius",
                  e.target.value as ThemeBorderRadius
                )
              }
              className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="sharp">Kompakt / Kantig</option>
              <option value="medium">Standard</option>
              <option value="rounded">Sehr weich / Abgerundet</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
