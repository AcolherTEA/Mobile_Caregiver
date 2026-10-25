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

/** Dark — slate-950 base, accent petróleo mais claro para contraste. */
export const darkColors: ThemeColors = {
  bg: "#0B1220",
  shellBg: "#020617",
  card: "#1E293B",
  soft: "#162032",
  softBrand: "#123038",
  softPurple: "#123038",
  primary: "#3DA9B8",
  primaryDark: "#5BC0CD",
  primarySoft: "#143842",
  primaryMuted: "#7AA8B0",
  onPrimary: "#0B1220",
  text: "#F1F5F9",
  textStrong: "#F8FAFC",
  muted: "#94A3B8",
  mutedSoft: "#64748B",
  line: "#334155",
  inputBg: "#1E293B",
  inputBorder: "#475569",
  overlay: "#020617AA",
  tabBar: "#0F172AF2",
  tabBarBorder: "#1E293B",
  teal: "#2DD4BF",
  tealSoft: "#134E4A",
  tealDark: "#5EEAD4",
  red: "#F87171",
  redSoft: "#450A0A",
  amber: "#FBBF24",
  amberSoft: "#422006",
  amberDark: "#FCD34D",
  blue: "#60A5FA",
  blueSoft: "#1E3A5F",
  danger: "#F87171",
  success: "#2DD4BF",
  warning: "#FBBF24",
};

export function buildSoftTone(c: ThemeColors, scheme: "light" | "dark"): SoftToneMap {
  const dark = scheme === "dark";
  return {
    primary: { bg: c.primarySoft, fg: c.primary },
    purple: { bg: c.primarySoft, fg: c.primary },
    teal: { bg: c.tealSoft, fg: c.tealDark },
    red: { bg: c.redSoft, fg: c.red },
    amber: { bg: c.amberSoft, fg: c.amberDark },
    blue: { bg: c.blueSoft, fg: c.blue },
    green: { bg: dark ? "#14532D" : "#EAF8EE", fg: dark ? "#86EFAC" : "#1F7A45" },
    indigo: { bg: dark ? "#1E1B4B" : "#EEF0FF", fg: dark ? "#A5B4FC" : "#3F4FC9" },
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
