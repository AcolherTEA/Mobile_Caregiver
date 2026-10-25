import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  CalendarDays,
  Check,
  Clock3,
  FileText,
  Moon,
  Thermometer,
  TriangleAlert,
  Utensils,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard, listMonitors, listOutcomeCatalog } from "../../../src/api/diary";
import { ActionCard, Button, SoftPanel } from "../../../src/components/ui";
import { fillKind, fillStatusStyle, toneForOutcome, type FillKind } from "../../../src/outcomeVisuals";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

function iconFor(code: string, name: string) {
  const key = `${code} ${name}`.toUpperCase();
  if (key.includes("SLEEP") || key.includes("SONO")) return Moon;
  if (key.includes("FEED") || key.includes("FOOD") || key.includes("ALIMENT")) return Utensils;
  if (key.includes("THERAPY") || key.includes("TERAP")) return CalendarDays;
  if (key.includes("CRISIS") || key.includes("CRISE")) return TriangleAlert;
  if (key.includes("INTERCUR") || key.includes("CLINIC")) return Thermometer;
  return FileText;
}

function StatusBadge({ kind }: { kind: FillKind }) {
  const config = fillStatusStyle[kind];
  const Icon =
    kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;

  return (
    <View
      style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}
      accessibilityLabel={config.label}
      accessibilityRole="image"
    >
      <Icon size={13} color={config.fg} strokeWidth={2.6} />
    </View>
  );
}

export default function DailyScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);

  const diaryQuery = useQuery({
    queryKey: ["diary", patientId],
    queryFn: () => getDiaryBoard(patientId!),
    enabled: !!patientId,
  });
  const monitorsQuery = useQuery({
    queryKey: ["monitors", patientId],
    queryFn: () => listMonitors(patientId!),
    enabled: !!patientId,
  });
  const catalogQuery = useQuery({
    queryKey: ["outcomes"],
    queryFn: () => listOutcomeCatalog(),
    enabled: !!patientId,
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Text style={styles.h2}>Registro diário</Text>
        <Text style={styles.sub}>Escolha uma criança primeiro.</Text>
        <Button label="Crianças" onPress={() => router.push("/(app)/(tabs)/children")} />
      </SafeAreaView>
    );
  }

  const colorByCode = new Map(
    (catalogQuery.data ?? []).map((o) => [o.code, o.uiColor ?? undefined]),
  );
  const scheduled = (diaryQuery.data?.items ?? []).filter((i) => i.cadence !== "ADHOC");
  const fromMonitors = (monitorsQuery.data ?? []).filter(
    (m) => m.active && m.cadence !== "ADHOC",
  );
  const tiles =
    scheduled.length > 0
      ? scheduled
      : fromMonitors.map((m) => ({
          outcomeCode: m.outcomeCode,
          outcomeName: m.outcomeName ?? m.outcomeCode,
          uiColor: colorByCode.get(m.outcomeCode),
          fillStatus: "PENDING" as const,
          late: false,
          cadence: m.cadence,
        }));

  const todayLabel = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <Text style={styles.h2}>O que aconteceu hoje?</Text>
          <Text style={styles.sub}>
            {todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)}. Toque em um assunto — ele
            abre já na primeira pergunta.
          </Text>
        </View>

        <View style={styles.grid}>
          {tiles.map((tile) => {
            const Icon = iconFor(tile.outcomeCode, tile.outcomeName);
            const tone = toneForOutcome(
              "uiColor" in tile ? tile.uiColor : colorByCode.get(tile.outcomeCode),
              tile.outcomeCode,
            );
            const kind = fillKind(
              "fillStatus" in tile ? tile.fillStatus : undefined,
              "late" in tile ? Boolean(tile.late) : false,
            );
            return (
              <Pressable
                key={tile.outcomeCode}
                style={[styles.tile, { backgroundColor: tone.bg }]}
                onPress={() =>
                  router.push({
                    pathname: "/(app)/(tabs)/diary-fill",
                    params: { outcomeCode: tile.outcomeCode },
                  })
                }
                accessibilityHint={fillStatusStyle[kind].label}
              >
                <View style={styles.tileTop}>
                  <Icon size={22} color={tone.fg} />
                  <StatusBadge kind={kind} />
                </View>
                <Text style={styles.tileTitle}>{tile.outcomeName}</Text>
              </Pressable>
            );
          })}
        </View>

        {!tiles.length ? (
          <SoftPanel style={{ marginTop: 12 }}>
            <Text style={styles.sub}>
              Ainda não há assuntos para acompanhar. Escolha o que faz sentido no dia a dia.
            </Text>
            <Button
              label="Escolher o que acompanhar"
              secondary
              onPress={() => router.push("/(app)/(tabs)/tracking")}
            />
          </SoftPanel>
        ) : null}

        <Text style={styles.section}>Quando algo sai do comum</Text>
        <View style={{ gap: 10 }}>
          <ActionCard
            tone="red"
            title="Crise"
            subtitle="Avisar a rede agora ou registrar depois"
            onPress={() => router.push("/(app)/(tabs)/crisis")}
            icon={<TriangleAlert size={21} color="#fff" />}
          />
          <ActionCard
            tone="incident"
            title="Intercorrência clínica"
            subtitle="Febre, queda, vômito…"
            onPress={() => router.push("/(app)/(tabs)/incident")}
            icon={<Thermometer size={21} color="#A56A00" />}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    paddingHorizontal: space.lg,
    paddingBottom: 48,
    paddingTop: space.screenTop + 4,
  },
  intro: { marginBottom: 18 },
  h2: { fontSize: 22, fontWeight: "700", color: colors.textStrong, letterSpacing: -0.4 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 8, lineHeight: 19 },
  section: {
    marginTop: 28,
    marginBottom: 12,
    fontSize: 13,
    fontWeight: "700",
    color: colors.textStrong,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    width: "47.5%",
    minHeight: 124,
    borderRadius: 18,
    padding: 14,
    justifyContent: "space-between",
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: { color: "#211934", fontWeight: "700", fontSize: 15, marginTop: 18, lineHeight: 20 },
});
