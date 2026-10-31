/**
 * Design tokens — teal petróleo (light) / camadas slate (dark).
 * Use `useTheme()` / `useThemedStyles()` para cores reativas ao dark mode.
 * Light e dark expõem exatamente as mesmas chaves.
 */

export type ThemeColors = {
  bg: string;
  shellBg: string;
  /** surface — cards e listas */
  card: string;
  soft: string;
  softBrand: string;
  /** Alias semântico de softBrand (hero / tint) */
  surfaceTint: string;
  surfaceRaised: string;
  softPurple: string;
  primary: string;
  primaryDark: string;
  primaryPressed: string;
  primarySoft: string;
  primaryMuted: string;
  primaryBorder: string;
  onPrimary: string;
  text: string;
  textStrong: string;
  muted: string;
  mutedSoft: string;
  line: string;
  borderStrong: string;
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
  dangerSolid: string;
  dangerSoft: string;
  dangerBorder: string;
  onDanger: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  /** Sombra de card (só light; dark usa elevação por cor) */
  cardShadow: string;
};

export type SoftToneMap = Record<string, { bg: string; fg: string }>;

/** Claro — fundo cinza-azulado, cards brancos. */
export const lightColors: ThemeColors = {
  bg: "#F4F8FA",
  shellBg: "#EEF2F4",
  card: "#FFFFFF",
  soft: "#F4F8FA",
  softBrand: "#E3F3F5",
  surfaceTint: "#E3F3F5",
  surfaceRaised: "#FFFFFF",
  softPurple: "#E3F3F5",
  primary: "#05606E",
  primaryDark: "#044853",
  primaryPressed: "#044853",
  primarySoft: "#E3F3F5",
  primaryMuted: "#6B939C",
  primaryBorder: "#B9DDE2",
  onPrimary: "#FFFFFF",
  text: "#4F6270",
  textStrong: "#0F1F2B",
  muted: "#6B7C89",
  mutedSoft: "#6B7C89",
  line: "#E1E8ED",
  borderStrong: "#CBD6DE",
  inputBg: "#FFFFFF",
  inputBorder: "#CBD6DE",
  overlay: "#0F1F2B88",
  tabBar: "#FFFFFFF2",
  tabBarBorder: "#E1E8ED",
  teal: "#1F8A5B",
  tealSoft: "#E6F6EE",
  tealDark: "#1F8A5B",
  red: "#C81E45",
  redSoft: "#FDECEF",
  amber: "#B7791F",
  amberSoft: "#FFF6E0",
  amberDark: "#B7791F",
  blue: "#2B6CB0",
  blueSoft: "#EBF3FB",
  danger: "#C81E45",
  dangerSolid: "#C81E45",
  dangerSoft: "#FDECEF",
  dangerBorder: "#F4B6C2",
  onDanger: "#FFFFFF",
  success: "#1F8A5B",
  successSoft: "#E6F6EE",
  warning: "#B7791F",
  warningSoft: "#FFF6E0",
  warningBorder: "#F2D58A",
  cardShadow: "rgba(15,31,43,0.06)",
};

/**
 * Escuro — fundos em camadas (bg < surface < raised) + teal vivo nos CTAs.
 */
export const darkColors: ThemeColors = {
  bg: "#0B1220",
  shellBg: "#080E18",
  card: "#121C2F",
  soft: "#121C2F",
  softBrand: "#12323A",
  surfaceTint: "#12323A",
  surfaceRaised: "#18253B",
  softPurple: "#12323A",
  primary: "#2DD4D4",
  primaryDark: "#5EEAD4",
  primaryPressed: "#22B8B8",
  primarySoft: "rgba(45,212,212,0.12)",
  primaryMuted: "#A9B8C9",
  primaryBorder: "rgba(45,212,212,0.35)",
  onPrimary: "#05262B",
  text: "#A9B8C9",
  textStrong: "#EAF1F7",
  muted: "#7F90A5",
  mutedSoft: "#7F90A5",
  line: "rgba(255,255,255,0.07)",
  borderStrong: "rgba(255,255,255,0.14)",
  inputBg: "#121C2F",
  inputBorder: "rgba(255,255,255,0.14)",
  overlay: "#0B1220AA",
  tabBar: "#18253BF2",
  tabBarBorder: "rgba(255,255,255,0.07)",
  teal: "#4ADE9A",
  tealSoft: "rgba(74,222,154,0.12)",
  tealDark: "#4ADE9A",
  red: "#FF6B81",
  redSoft: "rgba(255,107,129,0.12)",
  amber: "#F5B84A",
  amberSoft: "rgba(245,184,74,0.12)",
  amberDark: "#F5B84A",
  blue: "#7BA8E0",
  blueSoft: "rgba(123,168,224,0.12)",
  danger: "#FF6B81",
  dangerSolid: "#D6334F",
  dangerSoft: "rgba(255,107,129,0.12)",
  dangerBorder: "rgba(255,107,129,0.40)",
  onDanger: "#FFFFFF",
  success: "#4ADE9A",
  successSoft: "rgba(74,222,154,0.12)",
  warning: "#F5B84A",
  warningSoft: "rgba(245,184,74,0.12)",
  warningBorder: "rgba(245,184,74,0.40)",
  cardShadow: "transparent",
};

export function buildSoftTone(c: ThemeColors, scheme: "light" | "dark"): SoftToneMap {
  const dark = scheme === "dark";
  return {
    primary: { bg: c.primarySoft, fg: dark ? c.primary : c.primary },
    purple: { bg: c.primarySoft, fg: dark ? c.primary : c.primary },
    teal: { bg: c.tealSoft, fg: dark ? c.tealDark : c.tealDark },
    red: { bg: c.dangerSoft, fg: dark ? c.danger : c.danger },
    amber: { bg: c.warningSoft, fg: dark ? c.warning : c.warning },
    blue: { bg: c.blueSoft, fg: dark ? c.blue : c.blue },
    green: { bg: c.successSoft, fg: dark ? c.success : c.success },
    indigo: { bg: c.blueSoft, fg: dark ? c.blue : c.blue },
  };
}

/** Fallback estático (light) — preferir `useTheme().colors`. */
export const colors: ThemeColors = lightColors;
export const softTone: SoftToneMap = buildSoftTone(lightColors, "light");

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  /** Gutter de tela (estável em relação ao layout atual). */
  lg: 24,
  xl: 32,
  xxl: 40,
  screenTop: 16,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
  xl: 20,
  pill: 999,
} as const;

export const font = {
  /** Família arredondada do app (ver `theme/nunito.ts`). */
  family: "Nunito_400Regular",
  title: 22,
  h2: 18,
  h3: 14,
  body: 15,
  small: 13,
  caption: 12.5,
  tiny: 12,
} as const;

export const cardShadowStyle = (c: ThemeColors, isDark: boolean) =>
  isDark
    ? {}
    : {
        shadowColor: c.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 1,
        shadowRadius: 8,
        elevation: 2,
      };

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedScheme = "light" | "dark";
