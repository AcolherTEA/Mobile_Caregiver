import type React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewProps,
} from "react-native";
import { ArrowLeft } from "lucide-react-native";

import { colors, font, radius, softTone, space } from "../theme";

export function Screen({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.screen, style]} {...rest}>
      {children}
    </View>
  );
}

export function Title({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function H2({ children }: { children: React.ReactNode }) {
  return <Text style={styles.h2}>{children}</Text>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Eyebrow({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[styles.eyebrow, style]}>{children}</Text>;
}

export function Card({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

export function SoftPanel({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.softPanel, style]} {...rest}>
      {children}
    </View>
  );
}

type BtnTone = "purple" | "teal" | "red" | "amber" | "blue";

export function Button({
  label,
  onPress,
  disabled,
  secondary,
  tone = "purple",
  children,
}: {
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  tone?: BtnTone;
  children?: React.ReactNode;
}) {
  const toneBg =
    tone === "teal"
      ? colors.teal
      : tone === "red"
        ? colors.red
        : tone === "amber"
          ? colors.amber
          : tone === "blue"
            ? colors.blue
            : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.buttonSecondary : { backgroundColor: toneBg },
        tone === "amber" && !secondary ? { shadowColor: "#000" } : null,
        (pressed || disabled) && { opacity: 0.7 },
      ]}
    >
      {children ?? (
        <Text
          style={[
            styles.buttonText,
            secondary && styles.buttonTextSecondary,
            tone === "amber" && !secondary ? { color: "#553900" } : null,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={[styles.field, !label ? { marginTop: 0 } : null]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="#8B7FA8"
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function Loading() {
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
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <View style={styles.pageHeading}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} style={styles.iconBtn}>
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSub}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

export function Avatar({
  label,
  tone = "purple",
  size = 45,
  round,
}: {
  label: string;
  tone?: string;
  size?: number;
  round?: boolean;
}) {
  const t = softTone[tone] ?? softTone.purple;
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
  tone?: "purple" | "red" | "default" | "incident";
  icon?: React.ReactNode;
  badge?: string | number;
  chevron?: React.ReactNode;
}) {
  const filled = tone === "purple" || tone === "red";
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.actionCard,
        tone === "purple" && { backgroundColor: colors.primary, borderWidth: 0 },
        tone === "red" && { backgroundColor: colors.red, borderWidth: 0 },
        tone === "incident" && styles.incidentCard,
      ]}
    >
      {icon ? <View style={styles.actionIcon}>{icon}</View> : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.actionTitle, filled && { color: "#fff" }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.actionSub, filled && { color: "#ffffffcc" }, tone === "incident" && { color: "#B78019" }]}>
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
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && { color: "#fff" }]}>{label}</Text>
    </Pressable>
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
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetOverlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.sheetHandle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          <ScrollView>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Divider({ label = "ou com e-mail" }: { label?: string }) {
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

export function SelectionBox({ checked }: { checked: boolean }) {
  return <View style={[styles.selectionBox, checked && styles.selectionBoxOn]} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.screenTop,
  },
  title: {
    fontSize: font.title,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.8,
    lineHeight: 30,
  },
  h2: {
    fontSize: font.h2,
    fontWeight: "700",
    color: colors.text,
    letterSpacing: -0.5,
  },
  muted: {
    fontSize: font.body,
    color: colors.muted,
    lineHeight: 18,
  },
  eyebrow: {
    textTransform: "uppercase",
    fontSize: font.tiny,
    letterSpacing: 1.25,
    color: "#797093",
    fontWeight: "700",
    marginTop: 24,
    marginBottom: 11,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  softPanel: {
    backgroundColor: colors.soft,
    borderRadius: 16,
    padding: 15,
  },
  button: {
    minHeight: 49,
    borderRadius: radius.md,
    paddingVertical: 13,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  buttonSecondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 13,
  },
  buttonTextSecondary: {
    color: colors.primary,
    fontWeight: "600",
  },
  field: { gap: 8, marginTop: 15 },
  label: { fontSize: 11, color: "#6F688E", fontWeight: "600" },
  input: {
    backgroundColor: "#FAF8FF",
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 14,
    fontSize: 13,
    color: "#292342",
  },
  error: { color: colors.red, fontSize: 12, marginTop: 8 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  pageHeading: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    marginBottom: 22,
    marginTop: space.screenTop,
  },
  iconBtn: { padding: 5, marginLeft: -2 },
  pageTitle: { fontSize: 19, fontWeight: "700", letterSpacing: -0.5, color: colors.text },
  pageSub: { fontSize: 11, marginTop: 4, color: colors.muted, lineHeight: 16 },
  avatar: { alignItems: "center", justifyContent: "center", flexShrink: 0 },
  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: 70,
    backgroundColor: "#fff",
  },
  incidentCard: { borderColor: "#FFBA40", backgroundColor: "#FFF9EF" },
  actionIcon: {
    height: 42,
    width: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  actionTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.35, color: colors.textStrong },
  actionSub: { fontSize: 9, color: "#7E729B", marginTop: 2 },
  badge: {
    backgroundColor: "#E54656",
    borderRadius: 11,
    height: 21,
    width: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  chip: {
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    borderRadius: radius.pill,
    paddingVertical: 11,
    paddingHorizontal: 13,
    backgroundColor: "#FAF8FF",
    minHeight: 39,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11, fontWeight: "600", color: "#89819F" },
  sheetOverlay: {
    flex: 1,
    backgroundColor: "#24202C36",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 31,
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
    borderRadius: 5,
    backgroundColor: "#E7DFF4",
  },
  sheetTitle: { fontSize: 23, fontWeight: "700", marginBottom: 9, color: colors.text },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 25 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.line },
  dividerText: { fontSize: 10, color: "#655E83" },
  selectionBox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: "#DCD2F8",
    borderRadius: 6,
  },
  selectionBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
