import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Moon, Sun } from "lucide-react-native";

import { radius, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  compact?: boolean;
};

/** Toggle sol / lua — opção ativa destacada com primarySoft. */
export function ThemeToggle({ compact }: Props) {
  const { colors, isDark, setPreference } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const icon = compact ? 14 : 15;

  return (
    <Pressable
      style={styles.track}
      onPress={() => setPreference(isDark ? "light" : "dark")}
      accessibilityRole="switch"
      accessibilityState={{ checked: isDark }}
      accessibilityLabel={isDark ? "Tema escuro. Toque para claro" : "Tema claro. Toque para escuro"}
      hitSlop={8}
    >
      <View style={[styles.seg, !isDark && styles.segActive]}>
        <Sun
          size={icon}
          color={!isDark ? colors.primary : colors.muted}
          strokeWidth={!isDark ? 2.4 : 1.8}
        />
      </View>
      <View style={[styles.seg, isDark && styles.segActive]}>
        <Moon
          size={icon}
          color={isDark ? colors.primary : colors.muted}
          strokeWidth={isDark ? 2.4 : 1.8}
        />
      </View>
    </Pressable>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    track: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      padding: 3,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.soft,
    },
    seg: {
      width: 28,
      height: 28,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    segActive: {
      backgroundColor: c.primarySoft,
    },
  });
}
