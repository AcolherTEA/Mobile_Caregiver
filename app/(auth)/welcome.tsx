import { useMemo } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "../../src/components/Logo";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { Button } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View style={{ flex: 1 }} />
        <ThemeToggle compact />
      </View>
      <View style={styles.center}>
        <Logo large wordmark />
        <Text style={styles.title}>Cuidar fica mais leve junto</Text>
        <Text style={styles.sub}>cuidar é lembrar.</Text>
        <View style={styles.rule} />
      </View>
      <View style={styles.footer}>
        <Button label="Começar" onPress={() => router.push("/(auth)/signup")} />
        <Button label="Já tenho conta" secondary onPress={() => router.push("/(auth)/login")} />
        <Text style={styles.caption}>SEUS REGISTROS FICAM GUARDADOS NESTE APARELHO</Text>
      </View>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg, padding: space.lg, justifyContent: "space-between" },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      minHeight: 40,
    },
    center: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 15 },
    title: {
      fontSize: 29,
      fontWeight: "700",
      letterSpacing: -0.8,
      color: c.text,
      textAlign: "center",
      marginTop: 27,
    },
    sub: {
      color: c.muted,
      fontSize: 13,
      marginTop: 14,
      lineHeight: 20,
      textAlign: "center",
      fontWeight: "500",
    },
    rule: {
      width: 56,
      height: StyleSheet.hairlineWidth * 2,
      backgroundColor: c.primary,
      marginTop: 22,
      borderRadius: 2,
    },
    footer: { gap: 12, paddingBottom: 8 },
    caption: {
      fontSize: 7,
      color: c.mutedSoft,
      textAlign: "center",
      letterSpacing: 1,
      marginTop: 4,
    },
  });
}
