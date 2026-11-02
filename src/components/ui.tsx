import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { ArrowLeft, Check, ChevronDown, Clock } from "lucide-react-native";

import {
  BRAZIL_STATE_OPTIONS,
  municipalityOptionsForUf,
} from "../data/brazilLocations";
import { maskDateBr, maskPhoneBr } from "../lib/masks";
import { useTheme } from "../theme/ThemeProvider";
import {
  cardShadowStyle,
  font,
  radius,
  space,
  type SoftToneMap,
  type ThemeColors,
} from "../theme";
import { nunito } from "../theme/nunito";

export type SelectOption<T extends string = string> = {
  value: T;
  label: string;
  hint?: string;
};

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: space.lg,
      paddingTop: space.screenTop,
    },
    title: {
      fontFamily: nunito.bold,
      fontSize: font.title,
      fontWeight: "700",
      color: c.text,
      letterSpacing: -0.8,
      lineHeight: 30,
    },
    h2: {
      fontFamily: nunito.bold,
      fontSize: font.h2,
      fontWeight: "700",
      color: c.text,
      letterSpacing: -0.5,
    },
    muted: {
      fontFamily: nunito.regular,
      fontSize: font.body,
      color: c.muted,
      lineHeight: 18,
    },
    eyebrow: {
      fontFamily: nunito.bold,
      textTransform: "uppercase",
      fontSize: 12,
      letterSpacing: 0.8,
      lineHeight: 18,
      color: c.mutedSoft,
      fontWeight: "700",
      marginTop: 24,
      marginBottom: 10,
      paddingTop: 2,
      paddingBottom: 2,
      // RN Web: Text default overflow:hidden corta o topo das letras
      overflow: "visible",
    },
    card: {
      backgroundColor: c.card,
      borderRadius: radius.lg,
      padding: space.md,
      borderWidth: 1,
      borderColor: c.line,
    },
    softPanel: {
      backgroundColor: c.soft,
      borderRadius: 16,
      padding: 16,
    },
    button: {
      minHeight: 52,
      borderRadius: radius.lg,
      paddingVertical: 14,
      paddingHorizontal: 14,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    buttonSecondary: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    buttonText: {
      fontFamily: nunito.bold,
      color: c.onPrimary,
      fontWeight: "700",
      fontSize: 15,
    },
    buttonTextSecondary: {
      fontFamily: nunito.semibold,
      color: c.textStrong,
      fontWeight: "600",
    },
    field: { gap: 8, marginTop: 16 },
    label: {
      fontFamily: nunito.semibold,
      fontSize: 13,
      color: c.muted,
      fontWeight: "600",
      lineHeight: 20,
      marginBottom: 4,
      paddingTop: 2,
      paddingBottom: 2,
      overflow: "visible",
    },
    input: {
      fontFamily: nunito.regular,
      backgroundColor: c.inputBg,
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 14,
      fontSize: 14,
      color: c.text,
    },
    timeColumns: {
      flexDirection: "row",
      gap: 12,
      maxHeight: 280,
      marginTop: 4,
    },
    timeColumn: { flex: 1 },
    timeColumnLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: c.muted,
      textAlign: "center",
      marginBottom: 8,
    },
    error: { color: c.red, fontSize: 12, marginTop: 8 },
    loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg },
    pageHeading: {
      flexDirection: "row",
      gap: 8,
      alignItems: "center",
      marginBottom: 24,
      marginTop: space.screenTop,
    },
    pageHeadingRight: { marginLeft: 8, flexShrink: 0 },
    iconBtn: { padding: 4, marginLeft: -2 },
    pageTitle: { fontSize: 20, fontWeight: "700", letterSpacing: -0.5, color: c.text },
    pageSub: { fontSize: 12, marginTop: 4, color: c.muted, lineHeight: 16 },
    avatar: { alignItems: "center", justifyContent: "center", flexShrink: 0 },
    actionCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.line,
      minHeight: 56,
      backgroundColor: c.card,
    },
    incidentCard: {
      borderColor: c.warningBorder,
      backgroundColor: c.warningSoft,
    },
    actionIcon: {
      height: 36,
      width: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    actionTitle: { fontSize: 15, fontWeight: "600", letterSpacing: -0.2, color: c.textStrong },
    actionSub: { fontSize: 12, color: c.muted, marginTop: 2, lineHeight: 16 },
    badge: {
      backgroundColor: c.red,
      borderRadius: 12,
      height: 22,
      width: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: { color: c.onPrimary, fontSize: 10, fontWeight: "700" },
    chip: {
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      borderRadius: radius.pill,
      paddingVertical: 12,
      paddingHorizontal: 12,
      backgroundColor: c.inputBg,
      minHeight: 40,
    },
    chipOn: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 12, fontWeight: "600", color: c.muted },
    selectWrap: { gap: 8, marginTop: 8, overflow: "visible" },
    selectBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: c.inputBorder,
      borderRadius: 14,
      backgroundColor: c.inputBg,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 48,
    },
    selectValue: { flex: 1, fontSize: 14, fontWeight: "600", color: c.textStrong },
    selectPlaceholder: { color: c.mutedSoft, fontWeight: "500" },
    selectOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      padding: 24,
    },
    selectModal: {
      backgroundColor: c.card,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: c.line,
      padding: 16,
      maxHeight: "78%",
      width: "100%",
      maxWidth: 420,
      alignSelf: "center",
    },
    selectModalTitle: {
      fontSize: 17,
      fontWeight: "700",
      color: c.textStrong,
      marginBottom: 4,
    },
    selectModalHint: { fontSize: 12, color: c.muted, marginBottom: 8 },
    selectSearch: {
      borderWidth: 1.5,
      borderColor: c.line,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: c.textStrong,
      backgroundColor: c.soft,
      marginBottom: 10,
    },
    selectList: { maxHeight: 360 },
    selectRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: "transparent",
      marginBottom: 8,
      backgroundColor: c.soft,
    },
    selectRowOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
    selectRowLabel: { fontSize: 14, fontWeight: "600", color: c.text },
    selectRowLabelOn: { color: c.textStrong },
    selectRowHint: { fontSize: 12, color: c.muted, marginTop: 2 },
    selectDone: {
      marginTop: 8,
      alignItems: "center",
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: c.primarySoft,
    },
    selectDoneText: { color: c.primary, fontWeight: "700", fontSize: 14 },
    sheetOverlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: c.card,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 32,
      maxHeight: "90%",
    },
    sheetHandle: {
      position: "absolute",
      top: 12,
      alignSelf: "center",
      left: "50%",
      marginLeft: -22,
      width: 44,
      height: 4,
      borderRadius: 4,
      backgroundColor: c.line,
    },
    sheetTitle: { fontSize: 22, fontWeight: "700", marginBottom: 8, color: c.text },
    divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 24 },
    dividerLine: { flex: 1, height: 1, backgroundColor: c.line },
    dividerText: { fontSize: 11, color: c.muted },
    selectionBox: {
      width: 20,
      height: 20,
      borderWidth: 1,
      borderColor: c.inputBorder,
      borderRadius: 6,
    },
    selectionBoxOn: { backgroundColor: c.primary, borderColor: c.primary },
  });
}

function useUiStyles() {
  const { colors } = useTheme();
  return useMemo(() => makeStyles(colors), [colors]);
}

export function Screen({ children, style, ...rest }: ViewProps) {
  const styles = useUiStyles();
  return (
    <View style={[styles.screen, style]} {...rest}>
      {children}
    </View>
  );
}

export function Title({ children, style }: { children: React.ReactNode; style?: object }) {
  const styles = useUiStyles();
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function H2({ children }: { children: React.ReactNode }) {
  const styles = useUiStyles();
  return <Text style={styles.h2}>{children}</Text>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: object }) {
  const styles = useUiStyles();
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Eyebrow({ children, style }: { children: React.ReactNode; style?: object }) {
  const styles = useUiStyles();
  return (
    <Text style={[styles.eyebrow, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Card({ children, style, ...rest }: ViewProps) {
  const styles = useUiStyles();
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

export function SoftPanel({ children, style, ...rest }: ViewProps) {
  const styles = useUiStyles();
  return (
    <View style={[styles.softPanel, style]} {...rest}>
      {children}
    </View>
  );
}

type BtnTone = "purple" | "primary" | "teal" | "red" | "amber" | "blue";

export function Button({
  label,
  onPress,
  disabled,
  secondary,
  tone = "primary",
  children,
}: {
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  tone?: BtnTone;
  children?: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  const styles = useUiStyles();
  const toneBg =
    tone === "teal"
      ? colors.teal
      : tone === "red"
        ? colors.dangerSolid
        : tone === "amber"
          ? colors.warning
          : tone === "blue"
            ? colors.blue
            : colors.primary;
  /** Secundário opaco + blur no web para não vazar padrões de fundo (ex.: peças). */
  const secondarySurface = (
    Platform.OS === "web"
      ? {
          backgroundColor: isDark ? "rgba(18, 28, 47, 0.88)" : "rgba(255, 255, 255, 0.88)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }
      : { backgroundColor: colors.card }
  ) as ViewStyle;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label ?? "Botão"}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        secondary
          ? [styles.buttonSecondary, secondarySurface]
          : {
              backgroundColor:
                tone === "primary" && pressed ? colors.primaryPressed : toneBg,
            },
        pressed && { opacity: 0.88 },
        disabled && { opacity: 0.5 },
      ]}
    >
      {children ?? (
        <Text
          style={[
            styles.buttonText,
            secondary && styles.buttonTextSecondary,
            tone === "red" && !secondary ? { color: colors.onDanger } : null,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

type TextInputRef = ComponentRef<typeof TextInput>;
type ScrollViewRef = ComponentRef<typeof ScrollView>;

type Measurable = {
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
};

type KeyboardFormApi = {
  ensureVisible: (target: Measurable | null) => void;
};

const KeyboardFormContext = createContext<KeyboardFormApi | null>(null);

function useKeyboardAwareInput() {
  const api = useContext(KeyboardFormContext);
  const inputRef = useRef<TextInputRef>(null);
  const bringIntoView = useCallback(() => {
    const node = inputRef.current as unknown as Measurable | null;
    api?.ensureVisible(node);
    // Android: teclado ainda está animando no primeiro foco.
    if (api) {
      setTimeout(() => api.ensureVisible(node), 120);
      setTimeout(() => api.ensureVisible(inputRef.current as unknown as Measurable | null), 320);
    }
  }, [api]);
  return { inputRef, bringIntoView };
}

export function Field({
  label,
  style,
  onFocus,
  ...props
}: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const { inputRef, bringIntoView } = useKeyboardAwareInput();
  return (
    <View style={[styles.field, !label ? { marginTop: 0 } : null]}>
      {label ? (
        <View style={{ overflow: "visible", paddingVertical: 2 }}>
          <Text style={styles.label}>{label}</Text>
        </View>
      ) : null}
      <TextInput
        ref={inputRef}
        placeholderTextColor={colors.mutedSoft}
        style={[styles.input, style]}
        {...props}
        onFocus={(e) => {
          onFocus?.(e);
          bringIntoView();
        }}
      />
    </View>
  );
}

/** Campo de data com máscara `DD/MM/AAAA` (valor controlado já mascarado). */
export function DateField({
  label,
  value,
  onChangeText,
  editable = true,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (masked: string) => void;
  editable?: boolean;
  hint?: string;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const { inputRef, bringIntoView } = useKeyboardAwareInput();
  return (
    <View style={styles.field}>
      <View style={{ overflow: "visible", paddingVertical: 2 }}>
        <Text style={styles.label}>{label}</Text>
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(raw) => onChangeText(maskDateBr(raw))}
        placeholder="DD/MM/AAAA"
        placeholderTextColor={colors.mutedSoft}
        keyboardType="number-pad"
        maxLength={10}
        editable={editable}
        style={[styles.input, !editable && { opacity: 0.55 }]}
        accessibilityLabel={label}
        accessibilityHint={hint ?? "Dia, mês e ano"}
        onFocus={bringIntoView}
      />
    </View>
  );
}

const TIME_HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const TIME_MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

function parseHHmm(value: string): { hour: string; minute: string } {
  const m = /^(\d{2}):(\d{2})$/.exec((value || "").trim());
  if (!m) return { hour: "12", minute: "00" };
  const hour = String(Math.min(23, Math.max(0, Number(m[1])))).padStart(2, "0");
  const minute = String(Math.min(59, Math.max(0, Number(m[2])))).padStart(2, "0");
  return { hour, minute };
}

/** Campo de horário no padrão OptionSelect (modal com hora e minuto). */
export function TimeField({
  label,
  value,
  onChange,
  editable = true,
}: {
  label: string;
  value: string;
  onChange: (hhmm: string) => void;
  editable?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const parsed = parseHHmm(value);
  const safe = `${parsed.hour}:${parsed.minute}`;
  const [open, setOpen] = useState(false);
  const [draftHour, setDraftHour] = useState(parsed.hour);
  const [draftMinute, setDraftMinute] = useState(parsed.minute);

  useEffect(() => {
    if (!open) return;
    const next = parseHHmm(value);
    setDraftHour(next.hour);
    setDraftMinute(next.minute);
  }, [open, value]);

  const close = () => setOpen(false);
  const confirm = () => {
    onChange(`${draftHour}:${draftMinute}`);
    setOpen(false);
  };

  return (
    <View style={styles.selectWrap}>
      {label ? (
        <View style={{ overflow: "visible", paddingVertical: 2 }}>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
      <Pressable
        style={[styles.selectBtn, !editable && { opacity: 0.55 }]}
        onPress={() => editable && setOpen(true)}
        disabled={!editable}
        accessibilityRole="button"
        accessibilityLabel={label || "Horário"}
        accessibilityHint="Abrir seletor de horário"
      >
        <Clock size={18} color={colors.primary} />
        <Text style={styles.selectValue}>{safe}</Text>
        <ChevronDown size={18} color={colors.primary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.selectOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityLabel="Fechar"
          />
          <View style={styles.selectModal}>
            <Text style={styles.selectModalTitle}>{label || "Horário"}</Text>
            <Text style={styles.selectModalHint}>Escolha hora e minuto</Text>
            <View style={styles.timeColumns}>
              <View style={styles.timeColumn}>
                <Text style={styles.timeColumnLabel}>Hora</Text>
                <ScrollView
                  style={styles.selectList}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {TIME_HOURS.map((h) => {
                    const on = h === draftHour;
                    return (
                      <Pressable
                        key={h}
                        style={[styles.selectRow, on && styles.selectRowOn]}
                        onPress={() => setDraftHour(h)}
                      >
                        <Text style={[styles.selectRowLabel, on && styles.selectRowLabelOn]}>
                          {h}
                        </Text>
                        {on ? <Check size={18} color={colors.primary} strokeWidth={2.6} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
              <View style={styles.timeColumn}>
                <Text style={styles.timeColumnLabel}>Minuto</Text>
                <ScrollView
                  style={styles.selectList}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {TIME_MINUTES.map((m) => {
                    const on = m === draftMinute;
                    return (
                      <Pressable
                        key={m}
                        style={[styles.selectRow, on && styles.selectRowOn]}
                        onPress={() => setDraftMinute(m)}
                      >
                        <Text style={[styles.selectRowLabel, on && styles.selectRowLabelOn]}>
                          {m}
                        </Text>
                        {on ? <Check size={18} color={colors.primary} strokeWidth={2.6} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
            <Pressable style={styles.selectDone} onPress={confirm}>
              <Text style={styles.selectDoneText}>Confirmar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Campo de telefone com máscara brasileira. */
export function PhoneField({
  label,
  value,
  onChangeText,
  editable = true,
}: {
  label: string;
  value: string;
  onChangeText: (masked: string) => void;
  editable?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const { inputRef, bringIntoView } = useKeyboardAwareInput();
  return (
    <View style={styles.field}>
      <View style={{ overflow: "visible", paddingVertical: 2 }}>
        <Text style={styles.label}>{label}</Text>
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(raw) => onChangeText(maskPhoneBr(raw))}
        placeholder="(85) 99999-9999"
        placeholderTextColor={colors.mutedSoft}
        keyboardType="phone-pad"
        maxLength={15}
        editable={editable}
        style={[styles.input, !editable && { opacity: 0.55 }]}
        accessibilityLabel={label}
        onFocus={bringIntoView}
      />
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  const styles = useUiStyles();
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function Loading() {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function PageHeading({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <View style={styles.pageHeading}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} style={styles.iconBtn}>
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSub}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.pageHeadingRight}>{right}</View> : null}
    </View>
  );
}

export function Avatar({
  label,
  tone = "primary",
  size = 45,
  round,
}: {
  label: string;
  tone?: string;
  size?: number;
  round?: boolean;
}) {
  const { softTone } = useTheme();
  const styles = useUiStyles();
  const t = softTone[tone] ?? softTone.primary;
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : 14,
          backgroundColor: t.bg,
        },
      ]}
    >
      <Text style={{ color: t.fg, fontWeight: "600", fontSize: size * 0.35 }}>{label}</Text>
    </View>
  );
}

export function ActionCard({
  title,
  subtitle,
  onPress,
  tone,
  icon,
  badge,
  chevron,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  tone?: "purple" | "primary" | "red" | "default" | "incident";
  icon?: React.ReactNode;
  badge?: string | number;
  chevron?: React.ReactNode;
}) {
  const { colors, isDark } = useTheme();
  const styles = useUiStyles();
  const brand = tone === "purple" || tone === "primary";
  /** Crise sólida nos dois temas; primary sólido (CTA). */
  const filled = brand || tone === "red";
  const brandFill = {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    borderWidth: 0,
  };
  const redFill = {
    backgroundColor: colors.dangerSolid,
    borderColor: colors.dangerSolid,
    borderWidth: 0,
  };
  const filledTitle = tone === "red" ? colors.onDanger : colors.onPrimary;
  const filledSub =
    tone === "red" ? `${colors.onDanger}cc` : `${colors.onPrimary}cc`;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionCard,
        !filled &&
          tone !== "incident" && {
            backgroundColor: colors.card,
            borderColor: colors.line,
          },
        brand && brandFill,
        tone === "red" && redFill,
        tone === "incident" && styles.incidentCard,
        pressed && { opacity: 0.88 },
        !isDark && !filled && cardShadowStyle(colors, false),
      ]}
    >
      {icon ? (
        <View
          style={[
            styles.actionIcon,
            brand && { backgroundColor: "rgba(255,255,255,0.18)" },
            tone === "red" && { backgroundColor: "rgba(255,255,255,0.18)" },
            tone === "incident" && { backgroundColor: colors.card },
            !filled && tone !== "incident" && { backgroundColor: colors.primarySoft },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.actionTitle, filled && { color: filledTitle }]}>{title}</Text>
        {subtitle ? (
          <Text
            style={[
              styles.actionSub,
              filled && { color: filledSub },
              tone === "incident" && { color: colors.warning },
            ]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge != null ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      {chevron}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export function OptionSelect<T extends string>({
  label,
  placeholder = "Selecionar…",
  options,
  value,
  values,
  onChange,
  onChangeMany,
  multiple = false,
  disabled,
  searchable = false,
  searchPlaceholder = "Buscar…",
}: {
  label: string;
  placeholder?: string;
  options: Array<SelectOption<T>>;
  value?: T | null;
  values?: T[];
  onChange?: (value: T) => void;
  onChangeMany?: (values: T[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selectedSet = new Set(multiple ? (values ?? []) : value ? [value] : []);
  const summary = multiple
    ? options
        .filter((o) => selectedSet.has(o.value))
        .map((o) => o.label)
        .join(", ")
    : (options.find((o) => o.value === value)?.label ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query, searchable]);

  const toggle = (next: T) => {
    if (multiple) {
      const cur = new Set(values ?? []);
      if (cur.has(next)) cur.delete(next);
      else cur.add(next);
      onChangeMany?.(Array.from(cur));
      return;
    }
    onChange?.(next);
    setOpen(false);
    setQuery("");
  };

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <View style={styles.selectWrap}>
      {label ? (
        <View style={{ overflow: "visible", paddingVertical: 2 }}>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
      <Pressable
        style={[styles.selectBtn, disabled && { opacity: 0.55 }]}
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
      >
        <Text
          style={[styles.selectValue, !summary && styles.selectPlaceholder]}
          numberOfLines={2}
        >
          {summary || placeholder}
        </Text>
        <ChevronDown size={18} color={colors.primary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.selectOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessibilityLabel="Fechar"
          />
          <View style={styles.selectModal}>
            <Text style={styles.selectModalTitle}>{label || "Opções"}</Text>
            {multiple ? (
              <Text style={styles.selectModalHint}>Toque para marcar ou desmarcar</Text>
            ) : null}
            {searchable ? (
              <TextInput
                style={styles.selectSearch}
                value={query}
                onChangeText={setQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor={colors.mutedSoft}
                autoCorrect={false}
                autoCapitalize="none"
                clearButtonMode="while-editing"
              />
            ) : null}
            <ScrollView style={styles.selectList} keyboardShouldPersistTaps="handled">
              {filtered.length === 0 ? (
                <Text style={styles.selectModalHint}>Nenhuma opção encontrada</Text>
              ) : (
                filtered.map((opt) => {
                  const on = selectedSet.has(opt.value);
                  return (
                    <Pressable
                      key={opt.value}
                      style={[styles.selectRow, on && styles.selectRowOn]}
                      onPress={() => toggle(opt.value)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.selectRowLabel, on && styles.selectRowLabelOn]}>
                          {opt.label}
                        </Text>
                        {opt.hint ? <Text style={styles.selectRowHint}>{opt.hint}</Text> : null}
                      </View>
                      {on ? <Check size={18} color={colors.primary} strokeWidth={2.6} /> : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
            <Pressable style={styles.selectDone} onPress={close}>
              <Text style={styles.selectDoneText}>{multiple ? "Pronto" : "Fechar"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Estado (UF) + município do catálogo IBGE; só lista municípios da UF escolhida. */
export function MunicipalityFields({
  uf,
  municipality,
  onChangeUf,
  onChangeMunicipality,
  disabled,
  required,
}: {
  uf: string;
  municipality: string;
  onChangeUf: (uf: string) => void;
  onChangeMunicipality: (name: string) => void;
  disabled?: boolean;
  required?: boolean;
}) {
  const cityOptions = useMemo(() => municipalityOptionsForUf(uf), [uf]);
  const star = required ? " *" : "";

  return (
    <View style={{ gap: 0 }}>
      <OptionSelect
        label={`Estado (UF)${star}`}
        placeholder="Selecione o estado"
        options={BRAZIL_STATE_OPTIONS}
        value={uf || null}
        onChange={(next) => {
          onChangeUf(next);
          onChangeMunicipality("");
        }}
        disabled={disabled}
        searchable
        searchPlaceholder="Buscar estado…"
      />
      <OptionSelect
        label={`Município${star}`}
        placeholder={uf ? "Selecione o município" : "Escolha o estado primeiro"}
        options={cityOptions}
        value={municipality || null}
        onChange={onChangeMunicipality}
        disabled={disabled || !uf}
        searchable
        searchPlaceholder="Buscar município…"
      />
    </View>
  );
}

/**
 * Formulário rolável: acrescenta padding do teclado e sobe o campo focado para ficar visível.
 * `fill=false` para usar dentro de bottom sheet / altura intrínseca (evita colapsar no Android).
 */
export function KeyboardForm({
  children,
  contentContainerStyle,
  style,
  fill = true,
}: {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  fill?: boolean;
}) {
  const scrollRef = useRef<ScrollViewRef>(null);
  const scrollYRef = useRef(0);
  const keyboardHeightRef = useRef(0);
  const [keyboardPad, setKeyboardPad] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates.height;
      keyboardHeightRef.current = h;
      setKeyboardPad(h);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      keyboardHeightRef.current = 0;
      setKeyboardPad(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  const ensureVisible = useCallback((target: Measurable | null) => {
    if (!target || !scrollRef.current) return;
    const kb = keyboardHeightRef.current;
    // Sem altura ainda: ainda assim tenta um pouco para cima.
    target.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      const winH = Dimensions.get("window").height;
      const margin = 20;
      const visibleBottom = kb > 0 ? winH - kb - margin : winH * 0.55;
      const fieldBottom = y + h;
      if (fieldBottom <= visibleBottom) return;
      const delta = fieldBottom - visibleBottom;
      scrollRef.current?.scrollTo({
        y: Math.max(0, scrollYRef.current + delta),
        animated: true,
      });
    });
  }, []);

  const api = useMemo(() => ({ ensureVisible }), [ensureVisible]);

  return (
    <KeyboardAvoidingView
      style={[fill ? { flex: 1 } : null, style]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
    >
      <KeyboardFormContext.Provider value={api}>
        <ScrollView
          ref={scrollRef}
          style={fill ? { flex: 1 } : undefined}
          contentContainerStyle={[
            contentContainerStyle,
            { paddingBottom: Math.max(48, keyboardPad + 32) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          onScroll={(e) => {
            scrollYRef.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
        >
          {children}
        </ScrollView>
      </KeyboardFormContext.Provider>
    </KeyboardAvoidingView>
  );
}

export function BottomSheet({
  visible,
  onClose,
  children,
  title,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  const styles = useUiStyles();
  const sheetMax = Math.round(Dimensions.get("window").height * 0.9);
  const bodyMax = Math.max(220, sheetMax - (title ? 88 : 56));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View style={[styles.sheet, { maxHeight: sheetMax }]}>
            <View style={styles.sheetHandle} />
            {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
            <KeyboardForm
              fill={false}
              style={{ maxHeight: bodyMax }}
              contentContainerStyle={{ paddingBottom: 28 }}
            >
              {children}
            </KeyboardForm>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Divider({ label = "ou com e-mail" }: { label?: string }) {
  const styles = useUiStyles();
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function SelectionBox({ checked }: { checked: boolean }) {
  const styles = useUiStyles();
  return <View style={[styles.selectionBox, checked && styles.selectionBoxOn]} />;
}

/** Reexport para telas que ainda tipam SoftToneMap / ThemeColors. */
export type { SoftToneMap, ThemeColors };
