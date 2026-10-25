/**
 * Design tokens — branco + azul petróleo (light) / slate (dark).
 * Use `useTheme()` / `useThemedStyles()` para cores reativas ao dark mode.
 */

export type ThemeColors = {
  bg: string;
  shellBg: string;
  card: string;
  soft: string;
  softBrand: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  primaryMuted: string;
  onPrimary: string;
  text: string;
  textStrong: string;
  muted: string;
  mutedSoft: string;
  line: string;
  inputBg: string;
  inputBorder: string;
  overlay: string;
  tabBar: string;
  tabBarBorder: string;
  teal: string;
  tealSoft: string;
  tealDark: string;
  red: string;
  redSoft: string;
  amber: string;
  amberSoft: string;
  amberDark: string;
  blue: string;
  blueSoft: string;
  danger: string;
  success: string;
  warning: string;
  /** @deprecated use softBrand */
  softPurple: string;
};

export type SoftToneMap = Record<string, { bg: string; fg: string }>;

/** Azul petróleo — light (fundo branco). */
export const lightColors: ThemeColors = {
  bg: "#FFFFFF",
  shellBg: "#EEF2F4",
  card: "#FFFFFF",
  soft: "#F4F8F9",
  softBrand: "#E8F3F5",
  softPurple: "#E8F3F5",
  primary: "#0B5C6B",
  primaryDark: "#084854",
  primarySoft: "#E6F3F5",
  primaryMuted: "#6B939C",
  onPrimary: "#FFFFFF",
  text: "#15252B",
  textStrong: "#0F1E24",
  muted: "#5F737A",
  mutedSoft: "#7A8E95",
  line: "#D5E3E7",
  inputBg: "#F7FBFC",
  inputBorder: "#A8C5CC",
  overlay: "#0F1E2488",
  tabBar: "#FFFFFFF2",
  tabBarBorder: "#E2EBEE",
  teal: "#0DB39F",
  tealSoft: "#E8F8F4",
  tealDark: "#008D7F",
  red: "#BD3437",
  redSoft: "#FFF0F1",
  amber: "#FFB317",
  amberSoft: "#FFF6E5",
  amberDark: "#A36A00",
  blue: "#2B6CB0",
  blueSoft: "#EBF3FB",
  danger: "#BD3437",
  success: "#0DB39F",
  warning: "#FFB317",
};

/**
 * Dark — slate elevado e lavagens suaves (não preto/neon).
 * Cartões tipados usam pastel escuro dessaturado + accent legível.
 */
export const darkColors: ThemeColors = {
  bg: "#171E2A",
  shellBg: "#121820",
  card: "#222B3A",
  soft: "#1C2533",
  softBrand: "#1C2E34",
  softPurple: "#1C2E34",
  primary: "#5BAFBC",
  primaryDark: "#8FCDD6",
  primarySoft: "#243840",
  primaryMuted: "#8AAAB2",
  onPrimary: "#0F1A20",
  text: "#E8EEF4",
  textStrong: "#F2F6FA",
  muted: "#A0AEBC",
  mutedSoft: "#7A8A9A",
  line: "#2E3A4C",
  inputBg: "#1C2533",
  inputBorder: "#3A475C",
  overlay: "#0C1218AA",
  tabBar: "#1A2230F2",
  tabBarBorder: "#2A3548",
  teal: "#4DB8A8",
  tealSoft: "#1E3330",
  tealDark: "#8FD4C8",
  red: "#E07A7C",
  redSoft: "#3A282A",
  amber: "#E0B45A",
  amberSoft: "#332B1E",
  amberDark: "#E8C878",
  blue: "#7BA8E0",
  blueSoft: "#222E3C",
  danger: "#E07A7C",
  success: "#4DB8A8",
  warning: "#E0B45A",
};

export function buildSoftTone(c: ThemeColors, scheme: "light" | "dark"): SoftToneMap {
  const dark = scheme === "dark";
  return {
    primary: { bg: c.primarySoft, fg: dark ? c.primaryDark : c.primary },
    purple: { bg: c.primarySoft, fg: dark ? c.primaryDark : c.primary },
    teal: { bg: c.tealSoft, fg: c.tealDark },
    red: { bg: c.redSoft, fg: c.red },
    amber: { bg: c.amberSoft, fg: c.amberDark },
    blue: { bg: c.blueSoft, fg: c.blue },
    // Pastéis escuros suaves (sem verde floresta / índigo saturado)
    green: { bg: dark ? "#1E2E28" : "#EAF8EE", fg: dark ? "#8FCB9B" : "#1F7A45" },
    indigo: { bg: dark ? "#242838" : "#EEF0FF", fg: dark ? "#A8B4E0" : "#3F4FC9" },
  };
}

/** Fallback estático (light) — preferir `useTheme().colors`. */
export const colors: ThemeColors = lightColors;
export const softTone: SoftToneMap = buildSoftTone(lightColors, "light");

export const space = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  screenTop: 16,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const font = {
  family: "Segoe UI",
  title: 24,
  h2: 18,
  h3: 14,
  body: 14,
  small: 12,
  tiny: 10,
} as const;

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedScheme = "light" | "dark";
