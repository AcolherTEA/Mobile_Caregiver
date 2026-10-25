/** Tokens espelhando Frontend_APP/src/styles.css (cuidador). */
export const colors = {
  bg: "#FFFFFF",
  shellBg: "#F0F0ED",
  card: "#FFFFFF",
  soft: "#FAF9FD",
  softPurple: "#F5F1FF",
  primary: "#7049E8",
  primaryDark: "#5A35D4",
  primarySoft: "#F3EFFF",
  text: "#202035",
  textStrong: "#25213B",
  muted: "#82809E",
  mutedSoft: "#8A80A5",
  line: "#EAE5FF",
  teal: "#0DB39F",
  tealSoft: "#E8F8F4",
  tealDark: "#008D7F",
  red: "#BD3437",
  redSoft: "#FFF0F1",
  amber: "#FFB317",
  amberSoft: "#FFF6E5",
  amberDark: "#A36A00",
  blue: "#306FCC",
  blueSoft: "#F0F6FF",
  danger: "#BD3437",
  success: "#0DB39F",
  warning: "#FFB317",
} as const;

export const softTone: Record<string, { bg: string; fg: string }> = {
  purple: { bg: colors.primarySoft, fg: colors.primary },
  teal: { bg: colors.tealSoft, fg: colors.tealDark },
  red: { bg: colors.redSoft, fg: colors.red },
  amber: { bg: colors.amberSoft, fg: colors.amberDark },
  blue: { bg: colors.blueSoft, fg: colors.blue },
  green: { bg: "#EAF8EE", fg: "#1F7A45" },
  indigo: { bg: "#EEF0FF", fg: "#3F4FC9" },
};

export const space = {
  xs: 6,
  sm: 10,
  md: 16,
  /** Padding horizontal/vertical padrão das telas (evitar colar na borda). */
  lg: 24,
  xl: 32,
  /** Extra no topo sob o safe area (web sem notch). */
  screenTop: 16,
} as const;

export const radius = {
  sm: 12,
  md: 15,
  lg: 18,
  xl: 21,
  pill: 30,
} as const;

export const font = {
  family: "Segoe UI",
  title: 25,
  h2: 18,
  h3: 14,
  body: 12,
  small: 10,
  tiny: 8,
} as const;
