import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Check, Clock3, TriangleAlert } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard } from "../../src/api/diary";
import { pageContent } from "../../src/api/pagination";
import { listAdministrations } from "../../src/api/medications";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Button, PageHeading, SoftPanel } from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import {
  cadenceLabel,
  fillKind,
  fillStatusStyleFor,
  type FillKind,
} from "../../src/outcomeVisuals";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function StatusBadge({ kind }: { kind: FillKind }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const config = fillStatusStyleFor(colors)[kind];
  const Icon = kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;
  return (
    <View style={[styles.badge, { borderColor: config.border }]}>
      <Icon size={13} color={config.border} strokeWidth={2.6} />
    </View>
  );
}

function formatDayTitle(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  return date.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function DayScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const fillStyles = useMemo(() => fillStatusStyleFor(colors), [colors]);

  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const date = dateParam || localDate();
  const isToday = date === localDate();

  const diaryQuery = useQuery({
    queryKey: ["diary", patientId, date],
    queryFn: () => getDiaryBoard(patientId!, date),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, date],
    queryFn: () => listAdministrations(patientId!, date, date),
    enabled: !!patientId,
  });

  const items = (diaryQuery.data?.items ?? []).filter((i) => i.cadence !== "ADHOC");
  const pending = items.filter((i) => i.fillStatus !== "COMPLETE");
  const lateCount = items.filter((i) => i.late).length;

  if (diaryQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading
          title={isToday ? "Resumo de hoje" : "Histórico do dia"}
          subtitle={formatDayTitle(date).replace(/^./, (c) => c.toUpperCase())}
          onBack={() => router.back()}
        />
        <PageSkeleton variant="diary" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title={isToday ? "Resumo de hoje" : "Histórico do dia"}
        subtitle={formatDayTitle(date).replace(/^./, (c) => c.toUpperCase())}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <SoftPanel style={styles.summary}>
          <Text style={styles.summaryText}>
            {pending.length
              ? `${pending.length} desfecho(s) para completar neste dia`
              : items.length
                ? "Todos os desfechos diários deste dia estão completos"
                : "Nenhum desfecho monitorado neste dia"}
            {lateCount ? ` · ${lateCount} com registro em atraso` : ""}
          </Text>
          <Text style={styles.hint}>
            A data do dia é a que o registro se refere. Se você salvar depois, o atraso fica
            marcado (created/updated vs. data do dia).
          </Text>
        </SoftPanel>

        {items.map((tile) => {
          const kind = fillKind(tile.fillStatus, tile.late);
          return (
            <Pressable
              key={tile.outcomeCode}
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: "/(app)/diary-fill",
                  params: { outcomeCode: tile.outcomeCode, date },
                })
              }
            >
              <StatusBadge kind={kind} />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{tile.outcomeName}</Text>
                <Text style={styles.cardBody}>
                  {cadenceLabel(tile.cadence)} · {fillStyles[kind].label}
                  {tile.late ? " · com atraso" : ""}
                </Text>
              </View>
              <Text style={styles.action}>
                {tile.fillStatus === "COMPLETE" ? "Revisar" : "Preencher"}
              </Text>
            </Pressable>
          );
        })}

        {diaryQuery.isError ? (
          <Text style={styles.empty}>Não foi possível carregar o diário deste dia.</Text>
        ) : null}

        <Text style={styles.section}>Medicações deste dia</Text>
        {pageContent(adminsQuery.data).map((a) => (
          <View key={a.id} style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{a.medicationName ?? "Medicação"}</Text>
              <Text style={styles.cardBody}>
                {a.status === "AS_PLANNED"
                  ? "Conforme o plano"
                  : a.status === "SKIPPED"
                    ? "Pulou"
                    : a.status === "DIFFERENT"
                      ? "Diferente da prescrição"
                      : "Avulsa"}
                {a.actualDose ? ` · ${a.actualDose}` : ""}
                {" · "}
                {a.administeredAt
                  ? new Date(a.administeredAt).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : ""}
              </Text>
            </View>
          </View>
        ))}
        {!pageContent(adminsQuery.data).length ? (
          <Text style={styles.emptySmall}>Nenhuma dose registrada neste dia.</Text>
        ) : null}

        <View style={{ gap: 10, marginTop: 8 }}>
          <Button
            label="Registrar medicação"
            onPress={() =>
              router.push({ pathname: "/(app)/medications-today", params: { date } })
            }
          />
          <Button
            label="Medicação avulsa (desfecho)"
            secondary
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "MEDICATION_ADHOC", adhoc: "1", date },
              })
            }
          />
          <Button
            label="Registrar crise neste dia"
            secondary
            tone="red"
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "CRISIS", adhoc: "1", date },
              })
            }
          />
          <Button
            label="Intercorrência neste dia"
            secondary
            tone="amber"
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "INTERCURRENCE", adhoc: "1", date },
              })
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg, paddingHorizontal: space.lg, paddingTop: space.sm },
  scroll: { gap: 10, paddingBottom: 40 },
  summary: { gap: 6 },
  summaryText: { fontSize: 13, fontWeight: "600", color: c.textStrong, lineHeight: 18 },
  hint: { fontSize: 11, color: c.muted, lineHeight: 15 },
  card: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 13,
    borderColor: c.line,
    backgroundColor: c.card,
  },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.soft,
  },
  cardTitle: { fontSize: 13, fontWeight: "700", color: c.textStrong },
  cardBody: { fontSize: 11, color: c.muted, marginTop: 3 },
  action: { fontSize: 11, fontWeight: "700", color: c.primary },
  section: {
    marginTop: 12,
    marginBottom: 2,
    fontSize: 13,
    fontWeight: "700",
    color: c.textStrong,
  },
  empty: { textAlign: "center", color: c.muted, marginVertical: 16, fontSize: 12 },
  emptySmall: { fontSize: 11, color: c.muted, marginBottom: 4 },
});
}

