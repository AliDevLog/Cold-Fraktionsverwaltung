"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  FileText,
  ListChecks,
  CalendarDays,
  Vote,
  ClipboardList,
  UserX,
  Flag,
  Gavel,
  Landmark,
  Gauge,
  ShieldCheck,
  ScrollText,
  Blocks,
  Car,
  UserCheck,
  ChevronDown,
  Camera,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useRealtime } from "@/components/RealtimeProvider";
import { RoleBadge } from "@/components/RoleBadge";
import { getPresetById } from "@/lib/backgrounds";
import { hexToRgba, isDefaultTheme, resolveThemeConfig } from "@/lib/theme";
import { REGISTERED_MODULES } from "@/modules/registry";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard-Übersicht",
  "/dashboard/team": "Team-Übersicht",
  "/dashboard/concepts": "Konzepte",
  "/dashboard/topics": "Themen",
  "/dashboard/appointments": "Termine",
  "/dashboard/polls": "Abstimmungen",
  "/dashboard/protocols": "Protokolle",
  "/dashboard/leader-bans": "Leadersperren",
  "/dashboard/factions": "Fraktionen",
  "/dashboard/member-list": "Member Liste",
  "/dashboard/startkapital": "Startkapital",
  "/dashboard/protection": "Fraktionsaufbauschutz",
  "/dashboard/credits": "Kredite",
  "/dashboard/caps": "Individuelle Caps",
  "/dashboard/account": "Mein Account",
  "/dashboard/admin/users": "Benutzerverwaltung",
  "/dashboard/admin/logs": "Audit-Log",
  "/dashboard/modules/template": "Modul-Vorlage",
  "/dashboard/modules/sanctions": "Sanktions- & Strike-System",
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, isConnected, logout, openAvatarModal } = useRealtime();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090d16]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <p className="text-sm text-slate-400">Sitzung wird verifiziert...</p>
        </div>
      </div>
    );
  }

  const pageTitle = PAGE_TITLES[pathname] ?? "Fraktionsverwaltung";

  const overviewNav = [
    {
      label: "Dashboard-Übersicht",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      label: "Team-Übersicht",
      href: "/dashboard/team",
      icon: Users,
    },
  ];

  const managementNav = [
    {
      label: "Fraktionen",
      href: "/dashboard/factions",
      icon: Flag,
    },
    {
      label: "Member Liste",
      href: "/dashboard/member-list",
      icon: UserCheck,
    },
    {
      label: "Startkapital",
      href: "/dashboard/startkapital",
      icon: Car,
    },
    {
      label: "Sanktionen & Strikes",
      href: "/dashboard/modules/sanctions",
      icon: Gavel,
    },
    {
      label: "Fraktionsaufbauschutz",
      href: "/dashboard/protection",
      icon: ShieldCheck,
    },
    {
      label: "Konzepte",
      href: "/dashboard/concepts",
      icon: FileText,
    },
    {
      label: "Individuelle Caps",
      href: "/dashboard/caps",
      icon: Gauge,
    },
    {
      label: "Kredite",
      href: "/dashboard/credits",
      icon: Landmark,
    },
    {
      label: "Leadersperren",
      href: "/dashboard/leader-bans",
      icon: UserX,
    },
  ];

  const orgNav = [
    {
      label: "Termine",
      href: "/dashboard/appointments",
      icon: CalendarDays,
    },
    {
      label: "Themen",
      href: "/dashboard/topics",
      icon: ListChecks,
    },
    {
      label: "Abstimmungen",
      href: "/dashboard/polls",
      icon: Vote,
    },
    {
      label: "Protokolle",
      href: "/dashboard/protocols",
      icon: ClipboardList,
    },
  ];

  const adminNav = [
    {
      label: "Benutzerverwaltung",
      href: "/dashboard/admin/users",
      icon: ShieldCheck,
    },
    {
      label: "Audit-Log",
      href: "/dashboard/admin/logs",
      icon: ScrollText,
    },
  ];

  const visibleModules = REGISTERED_MODULES.filter(
    (mod) => user.role_level >= mod.minRole
  );

  const isCustomBg = Boolean(
    user.background_url && user.background_url.startsWith("/uploads/backgrounds/")
  );
  const presetBg = getPresetById(user.background_url);
  const theme = resolveThemeConfig(user.theme_config);
  const hasCustomTheme = !isDefaultTheme(theme);

  const fontStack =
    theme.fontFamily === "mono"
      ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      : theme.fontFamily === "serif"
        ? "Georgia, Cambria, 'Times New Roman', Times, serif"
        : theme.fontFamily === "modern"
          ? "'Plus Jakarta Sans', 'Segoe UI', Roboto, sans-serif"
          : "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

  const renderNavGroup = (
    title: string,
    items: typeof overviewNav,
    accent: "blue" | "amber" = "blue"
  ) => (
    <div>
      <p
        className={`mb-2 px-3 text-[10px] font-bold tracking-[0.12em] uppercase ${
          accent === "amber" ? "text-amber-400/80" : "text-slate-500"
        }`}
      >
        {title}
      </p>
      <div className="space-y-1">
        {items.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`fv-sidebar-link group relative flex items-center gap-3 rounded-xl border px-3 py-2 text-[13px] font-medium transition-all duration-150 ${
                active
                  ? accent === "amber"
                    ? "border-amber-500/30 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent text-amber-200 shadow-sm"
                    : "fv-sidebar-link-active border-blue-500/30 bg-gradient-to-r from-blue-600/20 via-indigo-600/10 to-transparent text-white shadow-sm"
                  : "fv-sidebar-link-inactive border-transparent text-slate-400 hover:border-slate-800/80 hover:bg-slate-900/70 hover:text-slate-100"
              }`}
            >
              {active && (
                <span
                  className={`absolute left-0 h-5 w-1 rounded-r-full ${
                    accent === "amber"
                      ? "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.7)]"
                      : "bg-blue-400 shadow-[0_0_10px_rgba(96,165,250,0.7)]"
                  }`}
                />
              )}
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? accent === "amber"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-blue-500/20 text-blue-300"
                    : "bg-slate-900/80 text-slate-400 group-hover:bg-slate-800 group-hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  const renderSidebarContent = () => (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Subtle top ambient glow */}
      <div className="pointer-events-none absolute -top-16 -left-16 h-40 w-40 rounded-full bg-blue-600/15 blur-3xl" />

      {/* Brand */}
      <div className="relative flex h-16 items-center gap-3 border-b border-slate-800/70 px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-900/90 p-1 shadow-md shadow-blue-500/10 ring-1 ring-slate-700/70">
          <img
            src="/img/Cold_Logo.webp"
            alt="Cold Logo"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <span className="block truncate text-sm font-bold tracking-tight text-white">
            Fraktionsverwaltung
          </span>
          <span className="block truncate text-[11px] font-medium text-blue-400/80">
            Cold Kontrollpanel
          </span>
        </div>
      </div>

      {/* Sorted Navigation Groups */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {renderNavGroup("Übersicht", overviewNav)}
        <div className="border-t border-slate-800/60 pt-4">
          {renderNavGroup("Fraktions-Verwaltung", managementNav)}
        </div>
        <div className="border-t border-slate-800/60 pt-4">
          {renderNavGroup("Organisation", orgNav)}
        </div>

        {/* Leitungs-Bereich: strikt nur bei role_level === 3 */}
        {user.role_level === 3 && (
          <div className="border-t border-slate-800/60 pt-4">
            {renderNavGroup("Leitungs-Bereich", adminNav, "amber")}
          </div>
        )}

        {/* Modulare Erweiterungs-Zone (nur sichtbar wenn Module registriert sind) */}
        {visibleModules.length > 0 && (
          <div className="border-t border-slate-800/80 pt-5">
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Module &amp; Erweiterungen
            </p>
            <div className="space-y-1">
              {visibleModules.map((mod) => {
                const active = pathname === mod.href;
                return (
                  <Link
                    key={mod.id}
                    href={mod.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-indigo-500/15 text-indigo-300 border border-indigo-500/25"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Blocks className="h-4 w-4 shrink-0" />
                      <span>{mod.name}</span>
                    </span>
                    {mod.badge && (
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        {mod.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Subtle Sidebar Footer */}
      <div className="border-t border-slate-800/70 bg-slate-950/60 px-4 py-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-2 text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                  : "bg-amber-400"
              }`}
            />
            {isConnected ? "Echtzeit verbunden" : "Verbinde..."}
          </span>
          <span className="font-mono text-[10px] text-slate-500">v1.0</span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      style={
        isCustomBg
          ? {
              backgroundImage: `linear-gradient(rgba(9, 13, 22, 0.78), rgba(9, 13, 22, 0.86)), url(${user.background_url})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundAttachment: "fixed",
              fontFamily: fontStack,
            }
          : {
              backgroundImage: presetBg.cssGradient,
              backgroundAttachment: "fixed",
              fontFamily: fontStack,
            }
      }
      className="fv-themed-app flex min-h-screen bg-[#090d16]"
    >
      {hasCustomTheme && (
        <style>{`
          .fv-themed-app {
            color: ${theme.textColor};
            font-family: ${fontStack};
          }
          .fv-themed-app .text-white,
          .fv-themed-app .text-slate-100,
          .fv-themed-app .text-slate-200,
          .fv-themed-app .text-slate-300 {
            color: ${theme.textColor};
          }
          .fv-themed-app .text-slate-400,
          .fv-themed-app .text-slate-500 {
            color: ${theme.mutedTextColor};
          }
          .fv-themed-app .fv-sidebar {
            background-color: ${hexToRgba(theme.sidebarBg, theme.sidebarOpacity / 100)} !important;
            border-color: ${hexToRgba(theme.borderColor, 0.85)} !important;
          }
          .fv-themed-app .fv-sidebar-link-inactive {
            color: ${theme.sidebarTextColor} !important;
          }
          .fv-themed-app .fv-sidebar-link-active {
            border-color: ${hexToRgba(theme.accentColor, 0.45)} !important;
            background-image: linear-gradient(to right, ${hexToRgba(theme.accentColor, 0.25)}, ${hexToRgba(theme.accentColor, 0.08)}, transparent) !important;
          }
          .fv-themed-app .fv-topbar {
            background-color: ${hexToRgba(theme.topbarBg, 0.82)} !important;
            border-color: ${hexToRgba(theme.borderColor, 0.85)} !important;
          }
          .fv-themed-app main [class*="bg-slate-900"],
          .fv-themed-app main [class*="bg-slate-950"] {
            background-color: ${hexToRgba(theme.cardBg, 0.78)};
          }
          .fv-themed-app main [class*="border-slate-800"],
          .fv-themed-app main [class*="border-slate-700"] {
            border-color: ${hexToRgba(theme.borderColor, 0.85)};
          }
          .fv-themed-app .bg-blue-600,
          .fv-themed-app .bg-indigo-600 {
            background-color: ${theme.accentColor} !important;
          }
          .fv-themed-app .text-blue-400,
          .fv-themed-app .text-blue-300 {
            color: ${theme.accentColor} !important;
          }
          .fv-themed-app .border-blue-500 {
            border-color: ${theme.accentColor} !important;
          }
          ${
            theme.borderRadius === "sharp"
              ? `.fv-themed-app .rounded-2xl, .fv-themed-app .rounded-xl { border-radius: 0.375rem !important; }`
              : theme.borderRadius === "rounded"
                ? `.fv-themed-app .rounded-2xl { border-radius: 1.5rem !important; } .fv-themed-app .rounded-xl { border-radius: 1rem !important; }`
                : ""
          }
        `}</style>
      )}
      {/* Fixed Desktop Sidebar */}
      <aside className="fv-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-800/80 bg-slate-950/90 backdrop-blur-xl lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="fv-sidebar h-full w-64 border-r border-slate-800 bg-slate-950"
            >
              <div className="absolute top-4 right-3">
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderSidebarContent()}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="fv-topbar sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-800/80 bg-slate-950/75 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-white sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Live Indicator */}
            <div
              className={`hidden items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${
                isConnected
                  ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-300"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {isConnected && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isConnected ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
              </span>
              <span>{isConnected ? "System Live" : "Verbinde..."}</span>
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen((o) => !o)}
                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 py-1.5 pr-3 pl-1.5 transition hover:border-slate-700 hover:bg-slate-900"
              >
                <img
                  src={user.avatar_url || "/default-avatar.svg"}
                  alt={user.display_name}
                  className="h-8 w-8 rounded-full border border-slate-700 object-cover"
                />
                <div className="hidden text-left sm:block">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-100">
                      {user.display_name}
                    </span>
                    <RoleBadge roleLevel={user.role_level} compact />
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    dropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {dropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setDropdownOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 z-20 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl"
                    >
                      <div className="border-b border-slate-800/80 px-3 py-2.5">
                        <p className="text-sm font-semibold text-white">
                          {user.display_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          @{user.username}
                        </p>
                        <div className="mt-2">
                          <RoleBadge roleLevel={user.role_level} />
                        </div>
                      </div>

                      <div className="py-1">
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            openAvatarModal();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800"
                        >
                          <Camera className="h-4 w-4 text-blue-400" />
                          <span>Profilbild bearbeiten</span>
                        </button>
                        <Link
                          href="/dashboard/account"
                          onClick={() => setDropdownOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800"
                        >
                          <Settings className="h-4 w-4 text-slate-400" />
                          <span>Account-Einstellungen</span>
                        </Link>
                      </div>

                      <div className="border-t border-slate-800/80 pt-1">
                        <button
                          onClick={() => {
                            setDropdownOpen(false);
                            logout();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-red-400 transition hover:bg-red-500/10"
                        >
                          <LogOut className="h-4 w-4" />
                          <span>Abmelden</span>
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Content with snappy Framer Motion transition */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="mx-auto max-w-7xl"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
