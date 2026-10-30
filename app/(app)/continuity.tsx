import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { getContinuity } from "../../src/api/diary";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Card, ErrorText, Muted, PageHeading } from "../../src/components/ui";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function slotLabel(status?: string) {
  switch (status) {
    case "COMPLETE":
      return "Preenchido";
    case "PARTIAL":
      return "Parcial";
    case "PENDING":
    case "EMPTY":
      return "Pendente";
    default:
      return status ?? "—";
  }
}

export default function ContinuityScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { outcomeCode } = useLocalSearchParams<{ outcomeCode: string }>();
  const patientId = usePatientStore((s) => s.selectedPatientId);

  const query = useQuery({
    queryKey: ["continuity", patientId, outcomeCode],
    queryFn: () => getContinuity(patientId!, outcomeCode!),
    enabled: !!patientId && !!outcomeCode,
  });

  if (!patientId || !outcomeCode) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Continuidade" onBack={() => router.back()} />
        <Muted>Faltam dados para abrir esta tela.</Muted>
      </SafeAreaView>
    );
  }
  if (query.isLoading) {
    return (
      <PageSkeleton variant="list" title="Continuidade" onBack={() => router.back()} />
    );
  }
  if (query.error) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Continuidade" onBack={() => router.back()} />
        <ErrorText>{authErrorMessage(query.error)}</ErrorText>
      </SafeAreaView>
    );
  }

  const data = query.data!;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <FlatList
        contentContainerStyle={styles.screen}
        ListHeaderComponent={
          <PageHeading
            title={data.outcomeName}
            subtitle="Histórico deste acompanhamento"
            onBack={() => router.back()}
          />
        }
        data={data.slots}
        keyExtractor={(item, index) => `${item.periodStart}-${index}`}
        renderItem={({ item }) => (
          <Card style={{ gap: 4, marginBottom: 10 }}>
            <Text style={styles.period}>
              {item.periodStart}
              {item.periodEnd && item.periodEnd !== item.periodStart ? ` → ${item.periodEnd}` : ""}
            </Text>
            <Text style={styles.status}>
              {slotLabel(item.fillStatus)}
              {item.late ? " · em atraso" : ""}
            </Text>
          </Card>
        )}
        ListEmptyComponent={<Muted>Sem períodos ainda.</Muted>}
      />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  screen: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: 40,
  },
  period: { fontWeight: "700", color: c.textStrong },
  status: { fontSize: 12, color: c.muted },
});
}

