import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getWeekSummary } from "../../../src/api/diary";
import { Button, Loading, PageHeading, SoftPanel } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

function mondayOf(date = new Date()) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

export default function MyWeekScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const weekStart = mondayOf();

  const weekQuery = useQuery({
    queryKey: ["week-summary", patientId, weekStart],
    queryFn: () => getWeekSummary(patientId!, weekStart),
    enabled: !!patientId,
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Minha semana" onBack={() => router.back()} />
        <Text style={styles.hint}>Selecione uma criança.</Text>
      </SafeAreaView>
    );
  }
  if (weekQuery.isLoading) return <Loading />;

  const w = weekQuery.data;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <PageHeading
          title="Minha semana"
          subtitle={w ? `${w.weekStart} → ${w.weekEnd}` : weekStart}
          onBack={() => router.back()}
        />
        <SoftPanel>
          <Stat label="Desfechos completos" value={w?.diaryCompletions ?? 0} />
          <Stat label="Administrações" value={w?.administrations ?? 0} />
          <Stat label="Alertas de crise" value={w?.crisisAlerts ?? 0} />
          <Stat label="Intercorrências" value={w?.intercurrences ?? 0} />
        </SoftPanel>
        <Button label="Ir ao registro" onPress={() => router.push("/(app)/(tabs)/daily")} />
        <Button label="Histórico" secondary onPress={() => router.push("/(app)/(tabs)/history")} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  hint: { color: colors.muted },
  stat: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#EEE8F8",
  },
  statLabel: { color: colors.muted, fontSize: 13 },
  statValue: { fontWeight: "700", color: colors.primary, fontSize: 18 },
});
