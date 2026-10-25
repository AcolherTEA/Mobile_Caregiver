import { useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, SoftPanel } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function NotifiedScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { count } = useLocalSearchParams<{ count?: string }>();
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.top}>
        <View style={styles.icon}>
          <Check size={36} color={colors.teal} />
        </View>
        <Text style={styles.title}>Aviso encaminhado</Text>
        <Text style={styles.sub}>
          Abrimos o app do celular para {count || "1"} contato(s). Confirme o envio por lá.
        </Text>
      </View>
      <SoftPanel>
        <Text style={styles.note}>
          Nada é enviado pelo servidor ainda — usamos WhatsApp, SMS ou e-mail do aparelho.
        </Text>
      </SoftPanel>
      <Button label="Voltar ao início" onPress={() => router.replace("/(app)/(tabs)/home")} />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg, padding: space.lg, gap: 16 },
  top: { alignItems: "center", marginVertical: 24 },
  icon: {
    width: 77,
    height: 77,
    borderRadius: 40,
    backgroundColor: c.tealSoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 19,
  },
  title: { fontSize: 23, fontWeight: "700", color: c.text },
  sub: { fontSize: 11, color: c.muted, textAlign: "center", marginTop: 9, lineHeight: 18 },
  note: { fontSize: 11, color: c.muted, lineHeight: 17 },
});
}

