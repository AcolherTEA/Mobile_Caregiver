import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard } from "../../src/api/diary";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Button, PageHeading } from "../../src/components/ui";
import { cadenceLabel, friendlyFillStatus } from "../../src/outcomeVisuals";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

/** Lista desfechos WEEKLY/MONTHLY pendentes do board (perguntas dinâmicas). */
export default function WeeklyScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const patientId = usePatientStore((s) => s.selectedPatientId);

  const diaryQuery = useQuery({
    queryKey: ["diary", patientId],
    queryFn: () => getDiaryBoard(patientId!),
    enabled: !!patientId,
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Pergunta da semana" onBack={() => router.back()} />
      </SafeAreaView>
    );
  }
  if (diaryQuery.isLoading) {
    return (
      <PageSkeleton
        variant="cards"
        title="Pergunta da semana"
        onBack={() => router.back()}
      />
    );
  }

  const items = (diaryQuery.data?.items ?? []).filter(
    (i) => i.cadence === "WEEKLY" || i.cadence === "MONTHLY",
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <PageHeading
          title="Desfechos do período"
          subtitle="Perguntas semanais e mensais para acompanhar a criança"
          onBack={() => router.back()}
        />
        {!items.length ? (
          <Text style={styles.empty}>Nenhum desfecho semanal ou mensal neste período.</Text>
        ) : null}
        {items.map((item) => (
          <Pressable
            key={item.outcomeCode}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: item.outcomeCode },
              })
            }
          >
            <Text style={styles.question}>{item.outcomeName}</Text>
            <Text style={styles.hint}>
              {cadenceLabel(item.cadence)} ·{" "}
              {friendlyFillStatus(item.fillStatus, item.late, colors)}
            </Text>
          </Pressable>
        ))}
        <Button label="Ver todos no registro" secondary onPress={() => router.push("/(app)/(tabs)/daily")} />
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  card: {
    borderWidth: 1.5,
    borderColor: c.inputBorder,
    backgroundColor: c.softBrand,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  question: {
    fontSize: 18,
    fontWeight: "700",
    color: c.textStrong,
    lineHeight: 26,
  },
  hint: { fontSize: 12, color: c.muted },
  empty: { color: c.muted, fontSize: 13 },
});
}

