export interface BackgroundPreset {
  id: string;
  label: string;
  cssGradient: string;
}

export const DEFAULT_BACKGROUND_ID = "preset:cold-midnight";

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: "preset:cold-midnight",
    label: "Cold Midnight (Standard)",
    cssGradient:
      "radial-gradient(circle at 20% 15%, rgba(37, 99, 235, 0.22), transparent 45%), radial-gradient(circle at 85% 80%, rgba(79, 70, 229, 0.16), transparent 50%), linear-gradient(135deg, #090d16 0%, #0f172a 100%)",
  },
  {
    id: "preset:arctic-blue",
    label: "Arctic Cyber",
    cssGradient:
      "radial-gradient(circle at 80% 20%, rgba(14, 165, 233, 0.24), transparent 45%), radial-gradient(circle at 15% 85%, rgba(59, 130, 246, 0.18), transparent 50%), linear-gradient(135deg, #07111e 0%, #0c1b33 100%)",
  },
  {
    id: "preset:crimson-ops",
    label: "Crimson Ops",
    cssGradient:
      "radial-gradient(circle at 25% 20%, rgba(225, 29, 72, 0.2), transparent 45%), radial-gradient(circle at 80% 75%, rgba(245, 158, 11, 0.14), transparent 50%), linear-gradient(135deg, #0d090f 0%, #1b0f18 100%)",
  },
  {
    id: "preset:emerald-night",
    label: "Emerald Night",
    cssGradient:
      "radial-gradient(circle at 75% 15%, rgba(16, 185, 129, 0.2), transparent 45%), radial-gradient(circle at 20% 80%, rgba(20, 184, 166, 0.14), transparent 50%), linear-gradient(135deg, #07120f 0%, #0d1f1a 100%)",
  },
];

export function getPresetById(id: string | null | undefined): BackgroundPreset {
  return (
    BACKGROUND_PRESETS.find((p) => p.id === id) ?? BACKGROUND_PRESETS[0]
  );
}
