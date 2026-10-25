import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Moon,
  Pill,
  Thermometer,
  TriangleAlert,
  Utensils,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard, listMonitors, listOutcomeCatalog } from "../../../src/api/diary";
import { ActionCard, Button, SoftPanel } from "../../../src/components/ui";
import { fillKind, fillStatusStyleFor, toneForOutcome, type FillKind } from "../../../src/outcomeVisuals";
import { usePatientStore } from "../../../src/stores/patientStore";
import { space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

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
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const config = fillStatusStyleFor(colors)[kind];
  const Icon =
    kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;

  return (
    <View
      style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}
      accessibilityLabel={config.label}
      accessibilityRole="image"
    >
      <Icon size={13} color={config.border} strokeWidth={2.6} />
    </View>
  );
}

export default function DailyScreen() {
  const { colors, softTone } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const fillStyles = useMemo(() => fillStatusStyleFor(colors), [colors]);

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
        <Button label="Crianças" onPress={() => router.push("/(app)/children")} />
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

  const dailyTiles = tiles.filter((t) => t.cadence === "DAILY");
  const weeklyTiles = tiles.filter((t) => t.cadence === "WEEKLY" || t.cadence === "MONTHLY");

  const todayLabel = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const renderTile = (tile: (typeof tiles)[number]) => {
    const Icon = iconFor(tile.outcomeCode, tile.outcomeName);
    const tone = toneForOutcome(
      "uiColor" in tile ? tile.uiColor : colorByCode.get(tile.outcomeCode),
      tile.outcomeCode,
      softTone,
    );
    const kind = fillKind(
      "fillStatus" in tile ? tile.fillStatus : undefined,
      "late" in tile ? Boolean(tile.late) : false,
    );
    return (
      <Pressable
        key={tile.outcomeCode}
        style={[
          styles.tile,
          {
            backgroundColor: tone.bg,
            borderColor: `${tone.fg}33`,
          },
        ]}
        onPress={() =>
          router.push({
            pathname: "/(app)/diary-fill",
            params: { outcomeCode: tile.outcomeCode },
          })
        }
        accessibilityHint={fillStyles[kind].label}
      >
        <View style={styles.tileTop}>
          <Icon size={22} color={tone.fg} />
          <StatusBadge kind={kind} />
        </View>
        <Text style={[styles.tileTitle, { color: tone.fg }]}>{tile.outcomeName}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.intro}>
          <View style={styles.introRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.h2}>O que aconteceu hoje?</Text>
            </View>
            <View style={styles.dateBadge} accessibilityLabel={todayLabel}>
              <Text style={styles.dateWeekday}>
                {new Date()
                  .toLocaleDateString("pt-BR", { weekday: "short" })
                  .replace(".", "")
                  .replace(/^./, (c) => c.toUpperCase())}
              </Text>
              <Text style={styles.dateDay}>{new Date().getDate()}</Text>
            </View>
          </View>
        </View>

        {dailyTiles.length ? (
          <>
            <Text style={styles.sectionFirst}>Diários</Text>
            <View style={styles.grid}>{dailyTiles.map(renderTile)}</View>
          </>
        ) : null}

        {dailyTiles.length && weeklyTiles.length ? (
          <View style={styles.cadenceDivider} accessibilityElementsHidden>
            <View style={styles.cadenceDividerLine} />
            <View style={styles.cadenceDividerJewel}>
              <View style={styles.cadenceDividerDot} />
            </View>
            <View style={styles.cadenceDividerLine} />
          </View>
        ) : null}

        {weeklyTiles.length ? (
          <>
            <Text style={dailyTiles.length ? styles.sectionBetween : styles.sectionFirst}>
              Semanais
            </Text>
            <View style={styles.grid}>{weeklyTiles.map(renderTile)}</View>
          </>
        ) : null}

        {!tiles.length ? (
          <SoftPanel style={{ marginTop: 12 }}>
            <Text style={styles.sub}>
              Ainda não há assuntos para acompanhar. Escolha o que faz sentido no dia a dia.
            </Text>
            <Button
              label="Escolher o que acompanhar"
              secondary
              onPress={() => router.push("/(app)/tracking")}
            />
          </SoftPanel>
        ) : null}

        <Text style={styles.section}>Medicações</Text>
        <View style={{ gap: 8 }}>
          <ActionCard
            title="Medicações prescritas"
            onPress={() => router.push("/(app)/medication-admin")}
            icon={<Pill size={20} color={colors.primary} />}
            chevron={<ChevronRight size={18} color={colors.muted} />}
          />
          <ActionCard
            title="Medicação avulsa"
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "MEDICATION_ADHOC", adhoc: "1" },
              })
            }
            icon={<FileText size={20} color={colors.blue} />}
            chevron={<ChevronRight size={18} color={colors.muted} />}
          />
        </View>

        <Text style={styles.section}>Quando algo sai do comum</Text>
        <View style={{ gap: 8 }}>
          <ActionCard
            tone="red"
            title="Registrar crise"
            onPress={() => router.push("/(app)/crisis-register")}
            icon={<TriangleAlert size={20} color="#fff" />}
          />
          <ActionCard
            tone="incident"
            title="Intercorrência clínica"
            onPress={() => router.push("/(app)/incident")}
            icon={<Thermometer size={20} color={colors.amberDark} />}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  scroll: {
    paddingHorizontal: space.lg,
    paddingBottom: 32,
    paddingTop: space.screenTop,
  },
  intro: { marginBottom: 16 },
  introRow: { flexDirection: "row", alignItems: "center" },
  h2: { fontSize: 22, fontWeight: "700", color: c.textStrong, letterSpacing: -0.4, lineHeight: 28 },
  sub: { fontSize: 13, color: c.muted, marginTop: 8, lineHeight: 19 },
  dateBadge: { alignItems: "center", minWidth: 48 },
  dateWeekday: {
    fontSize: 11,
    fontWeight: "700",
    color: c.primaryDark,
    letterSpacing: 0.2,
    lineHeight: 14,
  },
  dateDay: {
    fontSize: 32,
    fontWeight: "800",
    color: c.primary,
    letterSpacing: -1,
    lineHeight: 34,
  },
  section: {
    marginTop: 24,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "700",
    color: c.textStrong,
    lineHeight: 18,
  },
  sectionFirst: {
    marginTop: 4,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "700",
    color: c.textStrong,
    lineHeight: 18,
  },
  sectionBetween: {
    marginTop: 0,
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "700",
    color: c.textStrong,
    lineHeight: 18,
  },
  cadenceDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 16,
    paddingHorizontal: 4,
  },
  cadenceDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.line,
  },
  cadenceDividerJewel: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: c.primarySoft,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: "center",
    justifyContent: "center",
  },
  cadenceDividerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: c.primary,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "47.8%",
    minHeight: 104,
    borderRadius: 16,
    padding: 12,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: c.line,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tileTitle: {
    color: c.textStrong,
    fontWeight: "600",
    fontSize: 14,
    marginTop: 12,
    lineHeight: 18,
  },
});
}

