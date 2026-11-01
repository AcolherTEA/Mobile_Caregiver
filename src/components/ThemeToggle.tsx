import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Moon, Sun } from "lucide-react-native";

import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  compact?: boolean;
};

/** Toggle sol / lua — opção ativa com círculo do tamanho do ícone. */
export function ThemeToggle({ compact }: Props) {
  const { colors, isDark, setPreference } = useTheme();
  const icon = compact ? 14 : 16;
  const segSize = compact ? 24 : 28;
  const styles = useMemo(() => makeStyles(colors, segSize), [colors, segSize]);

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

function makeStyles(c: ThemeColors, segSize: number) {
  const radius = segSize / 2;
  return StyleSheet.create({
    track: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      padding: 3,
      borderRadius: (segSize + 6) / 2,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.soft,
      overflow: "hidden",
    },
    seg: {
      width: segSize,
      height: segSize,
      borderRadius: radius,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    segActive: {
      backgroundColor: c.primarySoft,
    },
  });
}
