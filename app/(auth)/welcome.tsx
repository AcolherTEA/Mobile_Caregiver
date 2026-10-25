import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "../../src/components/Logo";
import { Button } from "../../src/components/ui";
import { colors, space } from "../../src/theme";

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <Logo large />
        <Text style={styles.title}>Cuidar fica mais leve junto</Text>
        <Text style={styles.sub}>
          Um lugar para guardar o dia a dia de quem você cuida — e avisar a rede quando precisar.
        </Text>
        <View style={styles.dots}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
      </View>
      <View style={styles.footer}>
        <Button label="Começar" onPress={() => router.push("/(auth)/signup")} />
        <Button label="Já tenho conta" secondary onPress={() => router.push("/(auth)/login")} />
        <Text style={styles.caption}>SEUS REGISTROS FICAM GUARDADOS NESTE APARELHO</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, padding: space.lg, justifyContent: "space-between" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 15 },
  title: {
    fontSize: 29,
    fontWeight: "700",
    letterSpacing: -0.8,
    color: colors.text,
    textAlign: "center",
    marginTop: 27,
  },
  sub: {
    color: "#85809E",
    fontSize: 12,
    marginTop: 13,
    lineHeight: 22,
    textAlign: "center",
  },
  dots: { flexDirection: "row", gap: 5, marginTop: 28 },
  dot: { width: 5, height: 5, borderRadius: 4, backgroundColor: "#E8E0FF" },
  dotActive: { width: 18, backgroundColor: "#AB93ED" },
  footer: { gap: 12, paddingBottom: 8 },
  caption: {
    fontSize: 7,
    color: "#A9A4B8",
    textAlign: "center",
    letterSpacing: 1,
    marginTop: 4,
  },
});
