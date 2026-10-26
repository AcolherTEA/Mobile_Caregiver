import { useMemo } from "react";
import { router } from "expo-router";
import { Phone } from "lucide-react-native";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, PageHeading } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const steps = [
  { n: "1", title: "Segurança primeiro", body: "Afaste objetos perigosos e reduza estímulos." },
  { n: "2", title: "Presença calma", body: "Fale pouco, tom baixo. Espere a onda passar." },
  { n: "3", title: "Peça ajuda", body: "Acione a rede ou o SAMU se houver risco." },
  { n: "4", title: "Registre depois", body: "No diário: duração, gatilho e o que ajudou." },
];

export default function GuideScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading title="Guia rápido" subtitle="Em crise e no dia a dia" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 10 }}>
        <View style={styles.alert}>
          <Text style={styles.alertTitle}>Em emergência</Text>
          <Text style={styles.alertBody}>Se houver risco à vida, ligue imediatamente.</Text>
          <Button tone="red" onPress={() => Linking.openURL("tel:192")}>
            <Phone size={16} color={colors.onDanger} />
            <Text style={{ color: colors.onDanger, fontWeight: "700", marginLeft: 8 }}>
              SAMU 192
            </Text>
          </Button>
          <Button
            label="Avisar a rede agora (alerta)"
            secondary
            onPress={() => router.push("/(app)/crisis")}
          />
          <Button
            label="Registrar crise"
            secondary
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "CRISIS", adhoc: "1" },
              })
            }
          />
        </View>
        {steps.map((s) => (
          <View key={s.n} style={styles.step}>
            <View style={styles.num}>
              <Text style={styles.numText}>{s.n}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{s.title}</Text>
              <Text style={styles.stepBody}>{s.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingTop: space.sm },
  alert: {
    backgroundColor: c.dangerSoft,
    borderRadius: 19,
    padding: 17,
    gap: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: c.dangerBorder,
  },
  alertTitle: { fontSize: 18, fontWeight: "700", color: c.danger },
  alertBody: { fontSize: 12.5, color: c.text, marginBottom: 8 },
  step: {
    flexDirection: "row",
    gap: 11,
    alignItems: "center",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    padding: 12,
    backgroundColor: c.card,
  },
  num: {
    width: 31,
    height: 31,
    borderRadius: 9,
    backgroundColor: c.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.primaryBorder,
  },
  numText: { fontSize: 12, fontWeight: "700", color: c.primary },
  stepTitle: { fontSize: 14, fontWeight: "700", color: c.textStrong },
  stepBody: { fontSize: 12.5, color: c.text, marginTop: 3, lineHeight: 17 },
});
}

