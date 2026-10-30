import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { listMonitors, listOutcomeCatalog } from "../../src/api/diary";
import type { OutcomeMonitor } from "../../src/api/types";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Button, PageHeading } from "../../src/components/ui";
import { cadenceLabel } from "../../src/outcomeVisuals";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function monitorHint(m: OutcomeMonitor) {
  const parts: string[] = [cadenceLabel(m.cadence)];
  if (m.cadence === "WEEKLY" && m.weekday != null && m.weekday >= 0 && m.weekday <= 6) {
    parts.push(WEEKDAY_SHORT[m.weekday]!);
  }
  if (m.cadence === "MONTHLY" && m.dueDayOfMonth != null) {
    parts.push(`dia ${m.dueDayOfMonth}`);
  }
  if (m.dueTime) {
    parts.push(m.dueTime.slice(0, 5));
  }
  return parts.filter(Boolean).join(" · ");
}

export default function TrackingScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const params = useLocalSearchParams<{ next?: string }>();
  const showContinue = params.next === "tracking";

  const patientId = usePatientStore((s) => s.selectedPatientId);

  const catalogQuery = useQuery({
    queryKey: ["outcomes"],
    queryFn: listOutcomeCatalog,
  });
  const monitorsQuery = useQuery({
    queryKey: ["monitors", patientId],
    queryFn: () => listMonitors(patientId!),
    enabled: !!patientId,
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="O que acompanhar" onBack={() => router.back()} />
        <Text style={styles.hint}>Selecione uma criança primeiro.</Text>
        <Button label="Ir para crianças" onPress={() => router.replace("/(app)/children")} />
      </SafeAreaView>
    );
  }

  if (catalogQuery.isLoading || monitorsQuery.isLoading) {
    return (
      <PageSkeleton
        variant="list"
        title="O que acompanhar"
        onBack={() => router.back()}
      />
    );
  }

  const mandatory = (catalogQuery.data ?? []).filter((c) => c.mandatory);
  const scheduled = (monitorsQuery.data ?? []).filter(
    (m) => m.active && m.cadence !== "ADHOC",
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="O que acompanhar"
        subtitle="Seu médico define o que acompanhar. Abaixo está o plano atual. Crise e intercorrência ficam sempre disponíveis."
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={{ gap: 10, paddingBottom: showContinue ? 100 : 24 }}
      >
        {mandatory.length ? (
          <>
            <Text style={styles.section}>Sempre no perfil</Text>
            {mandatory.map((opt) => (
              <View key={opt.code} style={[styles.row, styles.rowLocked]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{opt.name}</Text>
                  <Text style={styles.rowHint}>Obrigatório · disponível quando precisar</Text>
                </View>
              </View>
            ))}
          </>
        ) : null}

        <Text style={styles.section}>Acompanhar no dia a dia</Text>
        {scheduled.length ? (
          scheduled.map((m) => (
            <View key={m.outcomeCode} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{m.outcomeName ?? m.outcomeCode}</Text>
                <Text style={styles.rowHint}>{monitorHint(m)}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>
            Nenhum desfecho periódico definido pelo médico ainda.
          </Text>
        )}
      </ScrollView>
      {showContinue ? (
        <View style={styles.footer}>
          <Button
            label="Continuar"
            onPress={() => router.replace("/(app)/(tabs)/home")}
          />
        </View>
      ) : null}
    </SafeAreaView>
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
    hint: { color: c.muted, marginBottom: 16, fontSize: 12 },
    empty: { color: c.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      borderRadius: 16,
      padding: 14,
      backgroundColor: c.softBrand,
    },
    rowLocked: { borderColor: c.red, backgroundColor: c.redSoft, opacity: 0.95 },
    section: {
      marginTop: 8,
      marginBottom: 2,
      fontSize: 12,
      fontWeight: "700",
      color: c.textStrong,
    },
    rowTitle: { fontSize: 13, fontWeight: "700", color: c.textStrong },
    rowHint: { fontSize: 10, color: c.muted, marginTop: 3, lineHeight: 15 },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      padding: 20,
      borderTopWidth: 1,
      borderTopColor: c.tabBarBorder,
      backgroundColor: c.tabBar,
    },
  });
}
