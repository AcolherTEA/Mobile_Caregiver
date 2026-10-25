import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Check, Clock3, Paperclip, Search, TriangleAlert } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryHistory } from "../../../src/api/diary";
import { listAdministrations } from "../../../src/api/medications";
import { Chip, Eyebrow } from "../../../src/components/ui";
import {
  cadenceLabel,
  fillKind,
  fillStatusStyle,
  formatPeriod,
  toneForOutcome,
  type FillKind,
} from "../../../src/outcomeVisuals";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

type Tab = "app" | "meds" | "anexos";

function StatusDot({ kind }: { kind: FillKind }) {
  const style = fillStatusStyle[kind];
  const Icon = kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;
  return (
    <View
      style={[styles.statusDot, { backgroundColor: style.bg, borderColor: style.border }]}
      accessibilityLabel={style.label}
    >
      <Icon size={14} color={style.fg} strokeWidth={2.5} />
    </View>
  );
}

export default function HistoryScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const [tab, setTab] = useState<Tab>("app");
  const [q, setQ] = useState("");

  const historyQuery = useQuery({
    queryKey: ["diary-history", patientId],
    queryFn: () => getDiaryHistory(patientId!),
    enabled: !!patientId && tab === "app",
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId],
    queryFn: () => listAdministrations(patientId!),
    enabled: !!patientId && tab === "meds",
  });

  const rows = useMemo(() => {
    const all = (historyQuery.data?.items ?? []).map((i) => {
      const kind = fillKind(i.fillStatus, i.late);
      return {
        id: i.cycleId,
        title: i.outcomeName,
        outcomeCode: i.outcomeCode,
        uiColor: i.uiColor,
        period: formatPeriod(i.periodStart, i.periodEnd),
        cadence: cadenceLabel(i.cadence),
        kind,
        statusLabel: fillStatusStyle[kind].label,
      };
    });
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter(
      (r) =>
        r.title.toLowerCase().includes(needle) ||
        r.cadence.toLowerCase().includes(needle) ||
        r.statusLabel.toLowerCase().includes(needle) ||
        r.period.includes(needle),
    );
  }, [historyQuery.data, q]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Histórico</Text>
        <Text style={styles.sub}>Registros que você já salvou — dos mais recentes aos mais antigos.</Text>

        <View style={styles.chips}>
          <Chip label="Desfechos" selected={tab === "app"} onPress={() => setTab("app")} />
          <Chip label="Medicações" selected={tab === "meds"} onPress={() => setTab("meds")} />
          <Chip label="Anexos" selected={tab === "anexos"} onPress={() => setTab("anexos")} />
        </View>

        {tab === "app" ? (
          <>
            <View style={styles.search}>
              <Search size={16} color="#8E81AF" />
              <TextInput
                placeholder="Buscar…"
                placeholderTextColor="#9D96B3"
                value={q}
                onChangeText={setQ}
                style={styles.searchInput}
              />
            </View>
            {rows.map((e) => {
              const tone = toneForOutcome(e.uiColor, e.outcomeCode);
              return (
                <Pressable
                  key={e.id}
                  style={[styles.card, { backgroundColor: tone.bg, borderColor: `${tone.fg}44` }]}
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/(tabs)/diary-fill",
                      params: { outcomeCode: e.outcomeCode },
                    })
                  }
                >
                  <StatusDot kind={e.kind} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: tone.fg }]}>{e.title}</Text>
                    <Text style={styles.cardBody}>
                      {e.period}
                      {e.cadence ? ` · ${e.cadence}` : ""}
                      {` · ${e.statusLabel}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {historyQuery.isLoading ? (
              <Text style={styles.empty}>Carregando registros…</Text>
            ) : historyQuery.isError ? (
              <Text style={styles.empty}>
                Não foi possível carregar o histórico. Confira se o servidor está atualizado e tente
                de novo.
              </Text>
            ) : !rows.length ? (
              <Text style={styles.empty}>
                Ainda não há registros salvos. Quando você preencher algo em Registro, ele aparece
                aqui.
              </Text>
            ) : null}
          </>
        ) : null}

        {tab === "meds" ? (
          <>
            <Eyebrow style={{ marginTop: 8 }}>Administrações</Eyebrow>
            {(adminsQuery.data ?? []).map((a) => (
              <View key={a.id} style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{a.medicationName ?? a.medicationId}</Text>
                  <Text style={styles.cardBody}>
                    {a.status === "AS_PLANNED"
                      ? "Conforme o plano"
                      : a.status === "SKIPPED"
                        ? "Não administrado"
                        : a.status === "DIFFERENT"
                          ? "Dose diferente"
                          : "Avulso"}
                    {" · "}
                    {a.administeredAt ?? a.plannedAt ?? ""}
                  </Text>
                </View>
              </View>
            ))}
            {!adminsQuery.data?.length ? (
              <Text style={styles.empty}>Nenhuma dose registrada.</Text>
            ) : null}
          </>
        ) : null}

        {tab === "anexos" ? (
          <Pressable style={styles.attachCta} onPress={() => router.push("/(app)/(tabs)/attach")}>
            <Paperclip size={18} color={colors.primary} />
            <Text style={styles.attachText}>Abrir anexos</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: space.lg, paddingBottom: 40 },
  title: { fontSize: 19, fontWeight: "700", color: colors.text },
  sub: { fontSize: 12, color: colors.muted, marginTop: 4, marginBottom: 12, lineHeight: 17 },
  chips: { flexDirection: "row", gap: 7, marginBottom: 8 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FAF8FF",
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    paddingHorizontal: 13,
    marginTop: 10,
    marginBottom: 12,
  },
  searchInput: { flex: 1, paddingVertical: 14, fontSize: 13, color: colors.text },
  card: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    borderRadius: 17,
    padding: 14,
    marginBottom: 10,
    backgroundColor: "#FAF8FF",
  },
  statusDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontSize: 13, fontWeight: "700", color: "#25213B" },
  cardBody: { fontSize: 11, color: "#7E729B", marginTop: 4, lineHeight: 15 },
  empty: { textAlign: "center", color: "#9C8FB2", marginTop: 30, fontSize: 12, lineHeight: 18, paddingHorizontal: 12 },
  attachCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    marginTop: 12,
  },
  attachText: { color: colors.primary, fontWeight: "600", fontSize: 13 },
});
