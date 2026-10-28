import { useMemo } from "react";
import { router } from "expo-router";
import { Lock } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "../../src/components/Logo";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { Button } from "../../src/components/ui";
import { radius, space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function WelcomeScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }} />
        <ThemeToggle compact />
      </View>
      <View style={styles.center}>
        <View style={styles.glow} pointerEvents="none" />
        <Logo large wordmark />
        <Text style={styles.title}>Cuidar fica mais leve junto</Text>
        <Text style={styles.sub}>cuidar é lembrar.</Text>
        <View style={styles.rule} />
      </View>
      <View style={styles.footer}>
        <Button label="Começar" onPress={() => router.push("/(auth)/signup")} />
        <Button label="Já tenho conta" secondary onPress={() => router.push("/(auth)/login")} />
        <View style={styles.captionRow}>
          <Lock size={12} color={colors.muted} strokeWidth={2.2} />
          <Text style={styles.caption}>Seus registros ficam guardados neste aparelho</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: space.lg,
      paddingBottom: space.xl,
      justifyContent: "space-between",
    },
    glow: {
      position: "absolute",
      top: "42%",
      left: "50%",
      width: 280,
      height: 280,
      marginTop: -140,
      marginLeft: -140,
      borderRadius: 140,
      backgroundColor: isDark ? "rgba(45,212,212,0.14)" : c.surfaceTint,
      opacity: isDark ? 1 : 0.55,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      minHeight: 40,
      zIndex: 1,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 15,
      paddingBottom: 40,
      zIndex: 1,
      overflow: "visible",
    },
    title: {
      fontSize: 28,
      fontWeight: "700",
      letterSpacing: -0.8,
      color: c.textStrong,
      textAlign: "center",
      marginTop: 24,
    },
    sub: {
      color: c.text,
      fontSize: 16,
      marginTop: 12,
      lineHeight: 22,
      textAlign: "center",
      fontWeight: "500",
    },
    rule: {
      width: 32,
      height: 3,
      backgroundColor: c.primary,
      marginTop: 20,
      borderRadius: radius.pill,
    },
    footer: { gap: 12, paddingBottom: 8, zIndex: 1 },
    captionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 8,
    },
    caption: {
      fontSize: 12.5,
      color: c.muted,
      textAlign: "center",
      lineHeight: 17,
    },
  });
}
