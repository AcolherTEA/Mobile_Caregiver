import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

function capitalize(s: string) {
  return s.replace(/^./, (c) => c.toUpperCase());
}

function partsFor(date: Date) {
  const weekday = capitalize(
    date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
  );
  const month = date
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(".", "")
    .toUpperCase();
  return { weekday, day: date.getDate(), month };
}

type Props = {
  date?: Date;
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** Semana · dia · mês — unificado (Registro / Histórico). */
export function DateBadge({ date = new Date(), onPress, accessibilityLabel }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const { weekday, day, month } = partsFor(date);
  const label =
    accessibilityLabel ??
    date.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

  const content = (
    <>
      <Text style={styles.weekday}>{weekday}</Text>
      <Text style={styles.day}>{day}</Text>
      <Text style={styles.month}>{month}</Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        style={styles.wrap}
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityRole="button"
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={styles.wrap} accessibilityLabel={label}>
      {content}
    </View>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const ink = isDark ? c.textStrong : c.primary;
  const label = isDark ? c.textStrong : c.primaryDark;
  return StyleSheet.create({
    wrap: {
      alignItems: "center",
      justifyContent: "center",
      minWidth: 52,
      paddingHorizontal: 4,
    },
    weekday: {
      fontSize: 11,
      fontWeight: "700",
      color: label,
      letterSpacing: 0.2,
      lineHeight: 14,
    },
    day: {
      fontSize: 32,
      fontWeight: "800",
      color: ink,
      letterSpacing: -1,
      lineHeight: 34,
    },
    month: {
      fontSize: 11,
      fontWeight: "700",
      color: label,
      letterSpacing: 0.6,
      lineHeight: 14,
    },
  });
}
