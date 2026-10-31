import {
  Nunito_300Light,
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from "@expo-google-fonts/nunito";
import { useFonts } from "expo-font";
import { Platform, StyleSheet, Text, TextInput, type TextStyle } from "react-native";

/** Famílias Nunito carregadas no app (nome = chave do useFonts). */
export const nunito = {
  light: "Nunito_300Light",
  regular: "Nunito_400Regular",
  medium: "Nunito_500Medium",
  semibold: "Nunito_600SemiBold",
  bold: "Nunito_700Bold",
  extrabold: "Nunito_800ExtraBold",
  black: "Nunito_900Black",
} as const;

const FONT_MAP = {
  Nunito_300Light,
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} as const;

const WEIGHT_TO_FAMILY: Record<string, string> = {
  "100": nunito.light,
  "200": nunito.light,
  "300": nunito.light,
  "400": nunito.regular,
  "normal": nunito.regular,
  "500": nunito.medium,
  "600": nunito.semibold,
  "700": nunito.bold,
  "bold": nunito.bold,
  "800": nunito.extrabold,
  "900": nunito.black,
};

const ICON_FONT = /^(SpaceMono|Material|Ionicons|FontAwesome|AntDesign|Feather|Entypo)/;

export function nunitoForWeight(weight?: TextStyle["fontWeight"] | string | number): string {
  if (weight == null) return nunito.regular;
  return WEIGHT_TO_FAMILY[String(weight)] ?? nunito.regular;
}

/** Estilo tipográfico: família Nunito correta para o peso (Android ignora fontWeight com custom fonts). */
export function nunitoStyle(weight?: TextStyle["fontWeight"] | string | number): TextStyle {
  return {
    fontFamily: nunitoForWeight(weight),
    // Evita “double bold” / fallback feio no Android.
    ...(Platform.OS === "android" ? { fontWeight: "normal" as const } : null),
  };
}

function withNunito(style: unknown): unknown {
  const flat = (StyleSheet.flatten(style as TextStyle) || {}) as TextStyle;
  const existing = flat.fontFamily ?? undefined;
  // Não mexe em fontes de ícone.
  if (existing && ICON_FONT.test(existing)) {
    return style;
  }
  // Se já pediu um peso Nunito_* específico e não há fontWeight, respeita.
  if (existing?.startsWith("Nunito_") && flat.fontWeight == null) {
    return style;
  }
  const family = nunitoForWeight(flat.fontWeight);
  return [
    style,
    {
      fontFamily: family,
      ...(Platform.OS === "android" ? { fontWeight: "normal" as const } : null),
    },
  ];
}

let patched = false;

/** Aplica Nunito em todo Text/TextInput (mesmo objeto importado pelos screens). */
export function installNunitoDefaults() {
  if (patched) return;
  patched = true;

  const textAny = Text as unknown as {
    defaultProps?: { style?: unknown };
    render?: (props: { style?: unknown }, ref?: unknown) => unknown;
  };
  const inputAny = TextInput as unknown as {
    defaultProps?: { style?: unknown };
    render?: (props: { style?: unknown }, ref?: unknown) => unknown;
  };

  textAny.defaultProps = {
    ...textAny.defaultProps,
    style: [textAny.defaultProps?.style, { fontFamily: nunito.regular }],
  };
  inputAny.defaultProps = {
    ...inputAny.defaultProps,
    style: [inputAny.defaultProps?.style, { fontFamily: nunito.regular }],
  };

  const patchRender = (Comp: typeof textAny) => {
    const prev = Comp.render;
    if (typeof prev !== "function") return;
    Comp.render = function nunitoRender(props: { style?: unknown }, ref?: unknown) {
      return prev.call(this, { ...props, style: withNunito(props.style) }, ref);
    };
  };

  patchRender(textAny);
  patchRender(inputAny);
}

export function useNunitoFonts() {
  return useFonts(FONT_MAP);
}

/** No web, define a família padrão do documento após o load. */
export function applyNunitoOnWeb() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const id = "acolher-nunito-base";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = `
    html, body, #root, input, textarea, button, select {
      font-family: ${nunito.regular}, system-ui, sans-serif;
    }
  `;
  document.head.appendChild(style);
}
