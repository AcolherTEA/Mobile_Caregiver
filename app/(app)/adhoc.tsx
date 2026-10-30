import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { listAdhocOutcomes } from "../../src/api/diary";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Card, ErrorText, Muted, PageHeading } from "../../src/components/ui";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AdhocScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const patientId = usePatientStore((s) => s.selectedPatientId);
  const query = useQuery({
    queryKey: ["adhoc", patientId],
    queryFn: () => listAdhocOutcomes(patientId!),
    enabled: !!patientId,
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Registros pontuais" onBack={() => router.back()} />
        <Muted>Selecione uma criança.</Muted>
      </SafeAreaView>
    );
  }
  if (query.isLoading) {
    return (
      <PageSkeleton
        variant="list"
        title="Registros pontuais"
        onBack={() => router.back()}
      />
    );
  }

  const items = query.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.screen}>
        <PageHeading
          title="Registros pontuais"
          subtitle="Crise, intercorrência e outros eventos fora da rotina"
          onBack={() => router.back()}
        />
        <ErrorText>{query.error ? authErrorMessage(query.error) : null}</ErrorText>
        {items.map((item) => (
          <Pressable
            key={item.outcomeCode}
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: item.outcomeCode, adhoc: "1" },
              })
            }
          >
            <Card style={{ gap: 6 }}>
              <Text style={styles.name}>{item.outcomeName}</Text>
              <Text style={styles.meta}>
                {item.events?.length
                  ? `${item.events.length} registro${item.events.length === 1 ? "" : "s"}`
                  : "Nenhum ainda — toque para registrar"}
              </Text>
            </Card>
          </Pressable>
        ))}
        {!items.length ? <Muted>Nada disponível no momento.</Muted> : null}
      </ScrollView>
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
    gap: 12,
  },
  name: { fontWeight: "700", color: c.textStrong, fontSize: 15 },
  meta: { fontSize: 12, color: c.muted },
});
}

