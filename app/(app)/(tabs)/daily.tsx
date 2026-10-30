import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  CalendarDays,
  Check,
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

import { getDiaryBoard, listMonitors } from "../../../src/api/diary";
import { DateBadge } from "../../../src/components/DateBadge";
import { PageSkeleton } from "../../../src/components/Skeleton";
import { Button, SoftPanel } from "../../../src/components/ui";
import { fillKind, fillStatusStyleFor, type FillKind } from "../../../src/outcomeVisuals";
import { usePatientStore } from "../../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../../src/theme";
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
  const styles = useMemo(() => makeStyles(colors, false), [colors]);
  const config = fillStatusStyleFor(colors)[kind];
  const Icon =
    kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;

  return (
    <View
      style={[styles.badge, { borderColor: config.border, backgroundColor: config.bg }]}
      accessibilityLabel={config.label}
      accessibilityRole="image"
    >
      <Icon size={13} color={config.fg} strokeWidth={2.6} />
    </View>
  );
}

export default function DailyScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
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

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Text style={styles.h2}>Registro diário</Text>
        <Text style={styles.sub}>Escolha uma criança primeiro.</Text>
        <Button label="Crianças" onPress={() => router.push("/(app)/children")} />
      </SafeAreaView>
    );
  }

  if (diaryQuery.isLoading || monitorsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <PageSkeleton variant="cards" />
      </SafeAreaView>
    );
  }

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
          fillStatus: "PENDING" as const,
          late: false,
          cadence: m.cadence,
        }));

  const dailyTiles = tiles.filter((t) => t.cadence === "DAILY");
  const weeklyTiles = tiles.filter((t) => t.cadence === "WEEKLY" || t.cadence === "MONTHLY");

  const renderTile = (tile: (typeof tiles)[number]) => {
    const Icon = iconFor(tile.outcomeCode, tile.outcomeName);
    const kind = fillKind(
      "fillStatus" in tile ? tile.fillStatus : undefined,
      "late" in tile ? Boolean(tile.late) : false,
    );
    return (
      <Pressable
        key={tile.outcomeCode}
        style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88 }]}
        onPress={() =>
          router.push({
            pathname: "/(app)/diary-fill",
            params: { outcomeCode: tile.outcomeCode },
          })
        }
        accessibilityHint={fillStyles[kind].label}
      >
        <View style={styles.tileTop}>
          <View style={styles.iconChip}>
            <Icon size={20} color={colors.primary} />
          </View>
          <StatusBadge kind={kind} />
        </View>
        <Text style={styles.tileTitle}>{tile.outcomeName}</Text>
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
            <DateBadge />
          </View>
        </View>

        {dailyTiles.length ? (
          <>
            <Text style={styles.sectionFirst}>Diários</Text>
            <View style={styles.grid}>{dailyTiles.map(renderTile)}</View>
          </>
        ) : null}

        {dailyTiles.length && weeklyTiles.length ? (
          <View style={styles.cadenceGap} />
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
              Ainda não há assuntos periódicos para acompanhar. O médico define o plano na equipe
              de cuidado.
            </Text>
            <Button
              label="Ver o que acompanhar"
              secondary
              onPress={() => router.push("/(app)/tracking")}
            />
          </SoftPanel>
        ) : null}

        <Text style={styles.section}>Medicações</Text>
        <View style={styles.grid}>
          <Pressable
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88 }]}
            onPress={() => router.push("/(app)/medications-today")}
            accessibilityRole="button"
            accessibilityLabel="Medicações prescritas"
          >
            <View style={styles.tileTop}>
              <View style={styles.iconChip}>
                <Pill size={20} color={colors.primary} />
              </View>
            </View>
            <Text style={styles.tileTitle}>Medicações prescritas</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88 }]}
            onPress={() =>
              router.push({
                pathname: "/(app)/diary-fill",
                params: { outcomeCode: "MEDICATION_ADHOC", adhoc: "1" },
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Medicação avulsa"
          >
            <View style={styles.tileTop}>
              <View style={styles.iconChip}>
                <FileText size={20} color={colors.blue} />
              </View>
            </View>
            <Text style={styles.tileTitle}>Medicação avulsa</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>Quando algo sai do comum</Text>
        <View style={styles.grid}>
          <Pressable
            style={({ pressed }) => [styles.tile, styles.tileIncident, pressed && { opacity: 0.88 }]}
            onPress={() => router.push("/(app)/incident")}
            accessibilityRole="button"
            accessibilityLabel="Intercorrência clínica"
          >
            <View style={styles.tileTop}>
              <View style={[styles.iconChip, styles.incidentIconChip]}>
                <Thermometer size={20} color={colors.warning} />
              </View>
            </View>
            <Text style={styles.tileTitle}>Intercorrência clínica</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.tile, styles.tileCrisis, pressed && { opacity: 0.9 }]}
            onPress={() => router.push("/(app)/crisis-register")}
            accessibilityRole="button"
            accessibilityLabel="Registrar crise"
          >
            <View style={styles.tileTop}>
              <View style={styles.crisisIconChip}>
                <TriangleAlert size={20} color={colors.onDanger} />
              </View>
            </View>
            <Text style={styles.tileTitle}>Registrar crise</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  const sectionBase = {
    marginBottom: 10,
    fontSize: 13,
    fontWeight: "600" as const,
    letterSpacing: 0.4,
    color: c.muted,
    lineHeight: 18,
  };
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: {
      paddingHorizontal: space.lg,
      paddingBottom: 32,
      paddingTop: space.screenTop,
    },
    intro: { marginBottom: 16 },
    introRow: { flexDirection: "row", alignItems: "center" },
    h2: {
      fontSize: 22,
      fontWeight: "700",
      color: c.textStrong,
      letterSpacing: -0.4,
      lineHeight: 28,
    },
    sub: { fontSize: 13, color: c.text, marginTop: 8, lineHeight: 19 },
    section: { ...sectionBase, marginTop: 24 },
    sectionFirst: { ...sectionBase, marginTop: 4 },
    sectionBetween: { ...sectionBase, marginTop: 8 },
    cadenceGap: { height: 16 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    tile: {
      width: "47.5%",
      minHeight: 104,
      borderRadius: radius.md,
      padding: 12,
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      ...elev,
    },
    tileCrisis: {
      backgroundColor: c.dangerSoft,
      borderColor: c.dangerBorder,
    },
    tileIncident: {
      backgroundColor: c.warningSoft,
      borderColor: c.warningBorder,
    },
    tileTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    iconChip: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    incidentIconChip: {
      backgroundColor: c.warningSoft,
    },
    crisisIconChip: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: c.dangerSolid,
      alignItems: "center",
      justifyContent: "center",
    },
    badge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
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
