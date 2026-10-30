import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getWeekSummary } from "../../src/api/diary";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Button, PageHeading, SoftPanel } from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function mondayOf(date = new Date()) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

export default function MyWeekScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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
  if (weekQuery.isLoading) {
    return (
      <PageSkeleton variant="cards" title="Minha semana" onBack={() => router.back()} />
    );
  }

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
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  hint: { color: c.muted },
  stat: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  statLabel: { color: c.muted, fontSize: 13 },
  statValue: { fontWeight: "700", color: c.primary, fontSize: 18 },
});
}

