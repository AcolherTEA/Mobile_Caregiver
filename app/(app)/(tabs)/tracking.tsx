import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import { listMonitors, listOutcomeCatalog, saveMonitors } from "../../../src/api/diary";
import type { OutcomeCadence } from "../../../src/api/types";
import { Button, ErrorText, Loading, PageHeading, SelectionBox } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

export default function TrackingScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const catalogQuery = useQuery({
    queryKey: ["outcomes"],
    queryFn: listOutcomeCatalog,
  });
  const monitorsQuery = useQuery({
    queryKey: ["monitors", patientId],
    queryFn: () => listMonitors(patientId!),
    enabled: !!patientId,
  });

  useEffect(() => {
    const active = (monitorsQuery.data ?? [])
      .filter((m) => m.active && m.cadence !== "ADHOC")
      .map((m) => m.outcomeCode);
    if (active.length) setSelected(new Set(active));
  }, [monitorsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      const catalog = catalogQuery.data ?? [];
      const existing = monitorsQuery.data ?? [];
      const byCode = new Map(existing.map((m) => [m.outcomeCode, m]));
      const monitors = catalog
        .filter((c) => c.defaultCadence !== "ADHOC")
        .map((c) => {
          const prev = byCode.get(c.code);
          const on = selected.has(c.code);
          return {
            outcomeCode: c.code,
            cadence: (prev?.cadence ?? c.defaultCadence) as OutcomeCadence,
            weekday: prev?.weekday ?? c.defaultWeekday ?? null,
            dueDayOfMonth: prev?.dueDayOfMonth ?? c.defaultDueDay ?? null,
            dueTime: prev?.dueTime ?? c.defaultDueTime ?? null,
            active: on,
          };
        });
      // Keep ADHOC monitors untouched / inactive selection ignored
      for (const m of existing) {
        if (m.cadence === "ADHOC" && !monitors.some((x) => x.outcomeCode === m.outcomeCode)) {
          monitors.push({
            outcomeCode: m.outcomeCode,
            cadence: m.cadence,
            weekday: m.weekday ?? null,
            dueDayOfMonth: m.dueDayOfMonth ?? null,
            dueTime: m.dueTime ?? null,
            active: m.active,
          });
        }
      }
      return saveMonitors(patientId, monitors);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitors", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary", patientId] });
      router.replace("/(app)/(tabs)/home");
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const toggle = (code: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="O que acompanhar" onBack={() => router.back()} />
        <Text style={styles.hint}>Selecione uma criança primeiro.</Text>
        <Button label="Ir para crianças" onPress={() => router.replace("/(app)/(tabs)/children")} />
      </SafeAreaView>
    );
  }

  if (catalogQuery.isLoading || monitorsQuery.isLoading) return <Loading />;

  const options = (catalogQuery.data ?? []).filter((c) => c.defaultCadence !== "ADHOC");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="O que acompanhar"
        subtitle="Monitores da API (diário / semanal / mensal). Crise e intercorrência ficam sempre disponíveis como avulsos."
        onBack={() => router.back()}
      />
      <ErrorText>{error}</ErrorText>
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 100 }}>
        {options.map((opt) => {
          const on = selected.has(opt.code);
          return (
            <Pressable
              key={opt.code}
              style={[styles.row, on && styles.rowOn]}
              onPress={() => toggle(opt.code)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{opt.name}</Text>
                <Text style={styles.rowHint}>
                  {opt.defaultCadence}
                  {opt.description ? ` · ${opt.description}` : ""}
                </Text>
              </View>
              <SelectionBox checked={on} />
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={saveMutation.isPending ? "Salvando…" : "Salvar monitors"}
          onPress={() => saveMutation.mutate()}
          disabled={saveMutation.isPending || selected.size === 0}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  hint: { color: colors.muted, marginBottom: 16, fontSize: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    borderRadius: 16,
    padding: 14,
    backgroundColor: "#FAF8FF",
  },
  rowOn: { borderColor: "#9879F6", backgroundColor: "#F8F5FF" },
  rowTitle: { fontSize: 13, fontWeight: "700", color: colors.textStrong },
  rowHint: { fontSize: 10, color: "#948AAB", marginTop: 3, lineHeight: 15 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#F0EDF8",
    backgroundColor: "#FFFFFFEF",
  },
});
