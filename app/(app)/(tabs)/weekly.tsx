import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard } from "../../../src/api/diary";
import { Button, Loading, PageHeading } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

/** Lista desfechos WEEKLY/MONTHLY pendentes do board (perguntas dinâmicas). */
export default function WeeklyScreen() {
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
  if (diaryQuery.isLoading) return <Loading />;

  const items = (diaryQuery.data?.items ?? []).filter(
    (i) => i.cadence === "WEEKLY" || i.cadence === "MONTHLY",
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <PageHeading
          title="Desfechos do período"
          subtitle="Semanal e mensal — formulário dinâmico da API"
          onBack={() => router.back()}
        />
        {!items.length ? (
          <Text style={styles.empty}>Nenhum desfecho semanal/mensal no board atual.</Text>
        ) : null}
        {items.map((item) => (
          <Pressable
            key={item.outcomeCode}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/(app)/(tabs)/diary-fill",
                params: { outcomeCode: item.outcomeCode },
              })
            }
          >
            <Text style={styles.question}>{item.outcomeName}</Text>
            <Text style={styles.hint}>
              {item.cadence} · {item.fillStatus}
              {item.late ? " · atrasado" : ""}
            </Text>
          </Pressable>
        ))}
        <Button label="Ver todos no registro" secondary onPress={() => router.push("/(app)/(tabs)/daily")} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  card: {
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    backgroundColor: "#FAF8FF",
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  question: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.textStrong,
    lineHeight: 26,
  },
  hint: { fontSize: 12, color: colors.muted },
  empty: { color: colors.muted, fontSize: 13 },
});
