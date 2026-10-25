import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { listMonitors, listOutcomeCatalog, saveMonitors } from "../../src/api/diary";
import { syncLocalRemindersFromApi } from "../../src/lib/notifications";
import type { OutcomeCadence } from "../../src/api/types";
import { Button, ErrorText, Loading, PageHeading, SelectionBox } from "../../src/components/ui";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function TrackingScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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
      // Obrigatórios (crise / intercorrência) e demais ADHOC ativos
      for (const c of catalog.filter((x) => x.mandatory || x.defaultCadence === "ADHOC")) {
        if (monitors.some((x) => x.outcomeCode === c.code)) continue;
        const prev = byCode.get(c.code);
        monitors.push({
          outcomeCode: c.code,
          cadence: (prev?.cadence ?? c.defaultCadence) as OutcomeCadence,
          weekday: prev?.weekday ?? c.defaultWeekday ?? null,
          dueDayOfMonth: prev?.dueDayOfMonth ?? c.defaultDueDay ?? null,
          dueTime: prev?.dueTime ?? c.defaultDueTime ?? null,
          active: c.mandatory ? true : (prev?.active ?? false),
        });
      }
      return saveMonitors(patientId, monitors);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["monitors", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary", patientId] });
      void syncLocalRemindersFromApi();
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
        <Button label="Ir para crianças" onPress={() => router.replace("/(app)/children")} />
      </SafeAreaView>
    );
  }

  if (catalogQuery.isLoading || monitorsQuery.isLoading) return <Loading />;

  const options = (catalogQuery.data ?? []).filter((c) => c.defaultCadence !== "ADHOC");
  const mandatory = (catalogQuery.data ?? []).filter((c) => c.mandatory);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="O que acompanhar"
        subtitle="Escolha o acompanhamento do dia a dia. Crise e intercorrência são obrigatórias em todo perfil."
        onBack={() => router.back()}
      />
      <ErrorText>{error}</ErrorText>
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 100 }}>
        {mandatory.length ? (
          <>
            <Text style={styles.section}>Sempre no perfil</Text>
            {mandatory.map((opt) => (
              <View key={opt.code} style={[styles.row, styles.rowLocked]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{opt.name}</Text>
                  <Text style={styles.rowHint}>Obrigatório · disponível quando precisar</Text>
                </View>
                <SelectionBox checked />
              </View>
            ))}
            <Text style={styles.section}>Escolher o que acompanhar</Text>
          </>
        ) : null}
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

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  hint: { color: c.muted, marginBottom: 16, fontSize: 12 },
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
  rowOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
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

