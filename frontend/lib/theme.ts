export type ThemeKey =
  | "blue"
  | "mint"
  | "emerald"
  | "violet"
  | "sunset"
  | "rose"
  | "amber"
  | "graphite"
  | "ocean"
  | "sky"
  | "lime";

export const THEMES: Record<ThemeKey, { label: string; accent: string; accentSoft: string; bgTop: string; bgBottom: string; accentRgb: string }> = {
  blue: { label: "Blue", accent: "#007aff", accentSoft: "#5ac8fa", bgTop: "#eaf1ff", bgBottom: "#d6e4ff", accentRgb: "0,122,255" },
  mint: { label: "Mint", accent: "#14b8a6", accentSoft: "#5eead4", bgTop: "#e8fff9", bgBottom: "#cbf7ee", accentRgb: "20,184,166" },
  emerald: { label: "Emerald", accent: "#22c55e", accentSoft: "#86efac", bgTop: "#ecfff1", bgBottom: "#d9fbe3", accentRgb: "34,197,94" },
  violet: { label: "Violet", accent: "#7c3aed", accentSoft: "#c4b5fd", bgTop: "#f0ebff", bgBottom: "#dfd4ff", accentRgb: "124,58,237" },
  sunset: { label: "Sunset", accent: "#f97316", accentSoft: "#fdba74", bgTop: "#fff1e8", bgBottom: "#ffe1cc", accentRgb: "249,115,22" },
  rose: { label: "Rose", accent: "#e11d48", accentSoft: "#fda4af", bgTop: "#ffeef3", bgBottom: "#ffdbe5", accentRgb: "225,29,72" },
  amber: { label: "Amber", accent: "#d97706", accentSoft: "#fcd34d", bgTop: "#fff7e6", bgBottom: "#ffefc7", accentRgb: "217,119,6" },
  graphite: { label: "Graphite", accent: "#475569", accentSoft: "#94a3b8", bgTop: "#eef2f7", bgBottom: "#dbe3ee", accentRgb: "71,85,105" },
  ocean: { label: "Ocean", accent: "#0ea5e9", accentSoft: "#7dd3fc", bgTop: "#e8f7ff", bgBottom: "#d3ecff", accentRgb: "14,165,233" },
  sky: { label: "Sky", accent: "#0284c7", accentSoft: "#7dd3fc", bgTop: "#eaf7ff", bgBottom: "#d8eeff", accentRgb: "2,132,199" },
  lime: { label: "Lime", accent: "#65a30d", accentSoft: "#bef264", bgTop: "#f5ffe8", bgBottom: "#e8fbcf", accentRgb: "101,163,13" }
};

export function applyTheme(theme: ThemeKey): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  const t = THEMES[theme] || THEMES.blue;
  root.style.setProperty("--accent", t.accent);
  root.style.setProperty("--accent-soft", t.accentSoft);
  root.style.setProperty("--accent-rgb", t.accentRgb);
  root.style.setProperty("--bg-top", t.bgTop);
  root.style.setProperty("--bg-bottom", t.bgBottom);
}
