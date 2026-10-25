import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useColorScheme } from "react-native";

import { useThemeStore } from "../stores/themeStore";
import {
  buildSoftTone,
  darkColors,
  lightColors,
  type ResolvedScheme,
  type SoftToneMap,
  type ThemeColors,
  type ThemePreference,
} from "../theme";

type ThemeContextValue = {
  preference: ThemePreference;
  resolved: ResolvedScheme;
  colors: ThemeColors;
  softTone: SoftToneMap;
  isDark: boolean;
  setPreference: (p: ThemePreference) => void;
  cyclePreference: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const cyclePreference = useThemeStore((s) => s.cyclePreference);

  const resolved: ResolvedScheme =
    preference === "system" ? (system === "dark" ? "dark" : "light") : preference;

  const value = useMemo<ThemeContextValue>(() => {
    const palette = resolved === "dark" ? darkColors : lightColors;
    return {
      preference,
      resolved,
      colors: palette,
      softTone: buildSoftTone(palette, resolved),
      isDark: resolved === "dark",
      setPreference,
      cyclePreference,
    };
  }, [preference, resolved, setPreference, cyclePreference]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    const palette = lightColors;
    return {
      preference: "light",
      resolved: "light",
      colors: palette,
      softTone: buildSoftTone(palette, "light"),
      isDark: false,
      setPreference: () => undefined,
      cyclePreference: () => undefined,
    };
  }
  return ctx;
}

/**
 * Estilos derivados das cores atuais.
 * Passe uma factory estável (nível de módulo) para evitar recriação desnecessária.
 */
export function useThemedStyles<T>(factory: (colors: ThemeColors, softTone: SoftToneMap) => T): T {
  const { colors, softTone, resolved } = useTheme();
  // factory intencionalmente omitida das deps — deve ser estável (módulo).
  return useMemo(() => factory(colors, softTone), [colors, softTone, resolved]);
}

export { ThemeContext };
