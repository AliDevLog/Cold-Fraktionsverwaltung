export type ThemeFontFamily = "inter" | "modern" | "mono" | "serif";
export type ThemeBorderRadius = "sharp" | "medium" | "rounded";

export interface UserThemeConfig {
  accentColor: string;
  textColor: string;
  mutedTextColor: string;
  sidebarBg: string;
  sidebarOpacity: number;
  sidebarTextColor: string;
  topbarBg: string;
  cardBg: string;
  borderColor: string;
  fontFamily: ThemeFontFamily;
  borderRadius: ThemeBorderRadius;
}

export const DEFAULT_THEME_CONFIG: UserThemeConfig = {
  accentColor: "#3b82f6",
  textColor: "#e2e8f0",
  mutedTextColor: "#94a3b8",
  sidebarBg: "#020617",
  sidebarOpacity: 90,
  sidebarTextColor: "#94a3b8",
  topbarBg: "#020617",
  cardBg: "#0f172a",
  borderColor: "#1e293b",
  fontFamily: "inter",
  borderRadius: "medium",
};

export interface ThemePreset {
  id: string;
  label: string;
  config: UserThemeConfig;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "cold-midnight",
    label: "Cold Midnight (Standard)",
    config: DEFAULT_THEME_CONFIG,
  },
  {
    id: "cyber-neon",
    label: "Cyber Neon",
    config: {
      accentColor: "#a855f7",
      textColor: "#f3e8ff",
      mutedTextColor: "#c4b5fd",
      sidebarBg: "#090414",
      sidebarOpacity: 92,
      sidebarTextColor: "#c4b5fd",
      topbarBg: "#0d061c",
      cardBg: "#130b24",
      borderColor: "#3b1f6e",
      fontFamily: "modern",
      borderRadius: "rounded",
    },
  },
  {
    id: "crimson-dark",
    label: "Crimson Dark",
    config: {
      accentColor: "#ef4444",
      textColor: "#f8fafc",
      mutedTextColor: "#fca5a5",
      sidebarBg: "#110507",
      sidebarOpacity: 92,
      sidebarTextColor: "#cbd5e1",
      topbarBg: "#14070a",
      cardBg: "#1c0b0f",
      borderColor: "#45151e",
      fontFamily: "inter",
      borderRadius: "medium",
    },
  },
  {
    id: "emerald-matrix",
    label: "Emerald Matrix",
    config: {
      accentColor: "#10b981",
      textColor: "#ecfdf5",
      mutedTextColor: "#6ee7b7",
      sidebarBg: "#03120c",
      sidebarOpacity: 92,
      sidebarTextColor: "#a7f3d0",
      topbarBg: "#04170f",
      cardBg: "#072017",
      borderColor: "#114232",
      fontFamily: "mono",
      borderRadius: "sharp",
    },
  },
  {
    id: "royal-gold",
    label: "Royal Gold",
    config: {
      accentColor: "#f59e0b",
      textColor: "#fefce8",
      mutedTextColor: "#fcd34d",
      sidebarBg: "#0c0a06",
      sidebarOpacity: 94,
      sidebarTextColor: "#d6d3d1",
      topbarBg: "#120f08",
      cardBg: "#18140b",
      borderColor: "#423315",
      fontFamily: "serif",
      borderRadius: "medium",
    },
  },
  {
    id: "arctic-frost",
    label: "Arctic Frost",
    config: {
      accentColor: "#06b6d4",
      textColor: "#f0f9ff",
      mutedTextColor: "#7dd3fc",
      sidebarBg: "#071624",
      sidebarOpacity: 88,
      sidebarTextColor: "#bae6fd",
      topbarBg: "#0a1c2e",
      cardBg: "#0e2438",
      borderColor: "#1e496b",
      fontFamily: "modern",
      borderRadius: "rounded",
    },
  },
];

export function resolveThemeConfig(
  raw: unknown
): UserThemeConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return DEFAULT_THEME_CONFIG;
  }
  const obj = raw as Record<string, unknown>;
  const hex = (val: unknown, fallback: string) =>
    typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;

  const opacity =
    typeof obj.sidebarOpacity === "number" &&
    obj.sidebarOpacity >= 40 &&
    obj.sidebarOpacity <= 100
      ? Math.round(obj.sidebarOpacity)
      : DEFAULT_THEME_CONFIG.sidebarOpacity;

  const fontFamily: ThemeFontFamily =
    obj.fontFamily === "inter" ||
    obj.fontFamily === "modern" ||
    obj.fontFamily === "mono" ||
    obj.fontFamily === "serif"
      ? obj.fontFamily
      : DEFAULT_THEME_CONFIG.fontFamily;

  const borderRadius: ThemeBorderRadius =
    obj.borderRadius === "sharp" ||
    obj.borderRadius === "medium" ||
    obj.borderRadius === "rounded"
      ? obj.borderRadius
      : DEFAULT_THEME_CONFIG.borderRadius;

  return {
    accentColor: hex(obj.accentColor, DEFAULT_THEME_CONFIG.accentColor),
    textColor: hex(obj.textColor, DEFAULT_THEME_CONFIG.textColor),
    mutedTextColor: hex(obj.mutedTextColor, DEFAULT_THEME_CONFIG.mutedTextColor),
    sidebarBg: hex(obj.sidebarBg, DEFAULT_THEME_CONFIG.sidebarBg),
    sidebarOpacity: opacity,
    sidebarTextColor: hex(
      obj.sidebarTextColor,
      DEFAULT_THEME_CONFIG.sidebarTextColor
    ),
    topbarBg: hex(obj.topbarBg, DEFAULT_THEME_CONFIG.topbarBg),
    cardBg: hex(obj.cardBg, DEFAULT_THEME_CONFIG.cardBg),
    borderColor: hex(obj.borderColor, DEFAULT_THEME_CONFIG.borderColor),
    fontFamily,
    borderRadius,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isDefaultTheme(cfg: UserThemeConfig): boolean {
  return (
    cfg.accentColor.toLowerCase() === DEFAULT_THEME_CONFIG.accentColor &&
    cfg.textColor.toLowerCase() === DEFAULT_THEME_CONFIG.textColor &&
    cfg.mutedTextColor.toLowerCase() === DEFAULT_THEME_CONFIG.mutedTextColor &&
    cfg.sidebarBg.toLowerCase() === DEFAULT_THEME_CONFIG.sidebarBg &&
    cfg.sidebarOpacity === DEFAULT_THEME_CONFIG.sidebarOpacity &&
    cfg.sidebarTextColor.toLowerCase() === DEFAULT_THEME_CONFIG.sidebarTextColor &&
    cfg.topbarBg.toLowerCase() === DEFAULT_THEME_CONFIG.topbarBg &&
    cfg.cardBg.toLowerCase() === DEFAULT_THEME_CONFIG.cardBg &&
    cfg.borderColor.toLowerCase() === DEFAULT_THEME_CONFIG.borderColor &&
    cfg.fontFamily === DEFAULT_THEME_CONFIG.fontFamily &&
    cfg.borderRadius === DEFAULT_THEME_CONFIG.borderRadius
  );
}
