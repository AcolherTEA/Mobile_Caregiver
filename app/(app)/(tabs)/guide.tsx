import { router } from "expo-router";
import { Phone } from "lucide-react-native";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, PageHeading } from "../../../src/components/ui";
import { colors, space } from "../../../src/theme";

const steps = [
  { n: "1", title: "Segurança primeiro", body: "Afaste objetos perigosos e reduza estímulos." },
  { n: "2", title: "Presença calma", body: "Fale pouco, tom baixo. Espere a onda passar." },
  { n: "3", title: "Peça ajuda", body: "Acione a rede ou o SAMU se houver risco." },
  { n: "4", title: "Registre depois", body: "No diário: duração, gatilho e o que ajudou." },
];

export default function GuideScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading title="Guia rápido" subtitle="Em crise e no dia a dia" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40, gap: 10 }}>
        <View style={styles.alert}>
          <Text style={styles.alertTitle}>Em emergência</Text>
          <Text style={styles.alertBody}>Se houver risco à vida, ligue imediatamente.</Text>
          <Button tone="red" onPress={() => Linking.openURL("tel:192")}>
            <Phone size={16} color="#fff" />
            <Text style={{ color: "#fff", fontWeight: "700", marginLeft: 8 }}>SAMU 192</Text>
          </Button>
          <Button label="Abrir alerta de crise" secondary onPress={() => router.push("/(app)/(tabs)/crisis")} />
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.lg, paddingTop: space.sm },
  alert: { backgroundColor: "#FFF0F1", borderRadius: 19, padding: 17, gap: 10, marginBottom: 12 },
  alertTitle: { fontSize: 18, fontWeight: "700", color: "#D1434A" },
  alertBody: { fontSize: 11, color: "#AB7A83", marginBottom: 8 },
  step: {
    flexDirection: "row",
    gap: 11,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 12,
  },
  num: {
    width: 31,
    height: 31,
    borderRadius: 9,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  numText: { fontSize: 11, fontWeight: "700", color: "#169A8C" },
  stepTitle: { fontSize: 12, fontWeight: "700", color: "#23313C" },
  stepBody: { fontSize: 9, color: colors.muted, marginTop: 3 },
});
