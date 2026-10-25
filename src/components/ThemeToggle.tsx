import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Moon, Sun } from "lucide-react-native";

import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  compact?: boolean;
};

/** Toggle sol / lua discreto — qualquer toque inverte claro ↔ escuro. */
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
      <View style={styles.seg}>
        <Sun
          size={icon}
          color={!isDark ? colors.primary : colors.mutedSoft}
          strokeWidth={!isDark ? 2.4 : 1.8}
        />
      </View>
      <View style={styles.seg}>
        <Moon
          size={icon}
          color={isDark ? colors.primaryDark : colors.mutedSoft}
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
      gap: 0,
      paddingVertical: 4,
      paddingHorizontal: 6,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.line,
      backgroundColor: c.soft,
      opacity: 0.92,
    },
    seg: {
      width: 26,
      height: 26,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
