import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import {
  ChevronRight,
  Flame,
  History,
  Moon,
  Pill,
  TriangleAlert,
  Thermometer,
  Users,
} from "lucide-react-native";
import { useCallback, useMemo, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard, getWeekSummary } from "../../../src/api/diary";
import { listAdministrations, listMedications } from "../../../src/api/medications";
import { getPatient } from "../../../src/api/patients";
import { Logo } from "../../../src/components/Logo";
import { ScoreRing } from "../../../src/components/ScoreRing";
import { Avatar } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

type HomeTileTone = "default" | "primary" | "incident" | "red";

function HomeTile({
  title,
  icon,
  badge,
  tone = "default",
  onPress,
  styles,
  colors,
}: {
  title: string;
  icon: ReactNode;
  badge?: string | number;
  tone?: HomeTileTone;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
  colors: ThemeColors;
}) {
  const toneStyle =
    tone === "primary"
      ? { backgroundColor: colors.primarySoft, borderColor: colors.line }
      : tone === "incident"
        ? { backgroundColor: colors.amberSoft, borderColor: colors.line }
        : tone === "red"
          ? { backgroundColor: colors.redSoft, borderColor: colors.line }
          : null;
  const titleColor = colors.textStrong;
  const badgeBg = colors.soft;
  const badgeFg = tone === "red" ? colors.red : colors.primary;

  return (
    <Pressable
      style={[styles.tile, toneStyle]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}, ${badge}` : title}
    >
      <View style={styles.tileTop}>
        {icon}
        {badge != null && badge !== 0 ? (
          <View style={[styles.tileBadge, { backgroundColor: badgeBg }]}>
            <Text style={[styles.tileBadgeText, { color: badgeFg }]}>{badge}</Text>
          </View>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>
      <Text style={[styles.tileTitle, { color: titleColor }]} numberOfLines={3}>
        {title}
      </Text>
    </Pressable>
  );
}

function mondayOf(date = new Date()) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const accent = isDark ? colors.primaryDark : colors.primary;

  const patientId = usePatientStore((s) => s.selectedPatientId);
  const user = useAuthStore((s) => s.session?.user);

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });
  const diaryQuery = useQuery({
    queryKey: ["diary", patientId],
    queryFn: () => getDiaryBoard(patientId!),
    enabled: !!patientId,
  });
  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });
  const weekQuery = useQuery({
    queryKey: ["week-summary", patientId],
    queryFn: () => getWeekSummary(patientId!, mondayOf()),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, localDate()],
    queryFn: () => listAdministrations(patientId!, localDate(), localDate()),
    enabled: !!patientId,
  });

  const activeMeds = (medsQuery.data ?? []).filter((m) => m.active !== false);
  const firstMed = activeMeds[0];
  const medGivenToday = useMemo(() => {
    if (!firstMed) return false;
    return (adminsQuery.data ?? []).some(
      (a) => a.medicationId === firstMed.id && a.status !== "SKIPPED",
    );
  }, [adminsQuery.data, firstMed]);

  // Só redireciona com a aba em foco — home permanece montada no Tabs e
  // replace contínuo sem foco estoura a fila do Expo Router ("Maximum update depth").
  useFocusEffect(
    useCallback(() => {
      if (!patientId) {
        router.replace("/(app)/children");
        return;
      }
      const p = patientQuery.data;
      if (p && (p.profileStatus === "PENDING_CAREGIVER" || (p.missingFields?.length ?? 0) > 0)) {
        router.replace({ pathname: "/(app)/complete-profile", params: { patientId } });
      }
    }, [patientId, patientQuery.data]),
  );

  if (!patientId) return null;

  const name = patientQuery.data?.fullName ?? "Criança";
  const isOpenFill = (status?: string) =>
    status !== "COMPLETE" && status !== "EVENT";

  const pendingDiary =
    diaryQuery.data?.items?.filter(
      (i) => i.cadence !== "ADHOC" && isOpenFill(i.fillStatus),
    ).length ?? 0;

  const week = weekQuery.data;
  const presenceScore = week
    ? Math.min(
        100,
        Math.round(
          ((week.diaryCompletions + week.administrations) / Math.max(1, 14)) * 100,
        ),
      )
    : 0;

  const weeklyPending = (diaryQuery.data?.items ?? []).some(
    (i) => i.cadence === "WEEKLY" && isOpenFill(i.fillStatus),
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.homeTop}>
          <Pressable style={styles.childSwitch} onPress={() => router.push("/(app)/children")}>
            <Logo size={30} />
            <Text style={styles.childName}>{name}</Text>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>
          <View style={styles.streak}>
            <Flame size={14} color="#E5970A" />
            <Text style={styles.streakText}>{week?.diaryCompletions ?? 0}</Text>
          </View>
          <Pressable onPress={() => router.push("/(app)/(tabs)/profile")}>
            <Avatar
              label={(user?.fullName ?? "U")
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
              size={36}
              round
            />
          </Pressable>
        </View>

        <Pressable style={styles.weekCard} onPress={() => router.push("/(app)/my-week")}>
          <ScoreRing percent={presenceScore} size={64} strokeWidth={5} />
          <View style={{ flex: 1 }}>
            <Text style={styles.weekTitle}>Sua semana</Text>
            <Text style={styles.weekSub}>
              {week
                ? `${week.diaryCompletions} desfechos · ${week.administrations} doses · ${presenceScore}%`
                : "Resumo da presença"}
            </Text>
          </View>
        </Pressable>

        {weeklyPending ? (
          <Pressable style={styles.weekQuestion} onPress={() => router.push("/(app)/weekly")}>
            <View style={{ flex: 1 }}>
              <Text style={styles.wqTitle}>Desfechos semanais pendentes</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        ) : null}

        <View style={styles.grid}>
          <HomeTile
            styles={styles}
            title="Registro diário"
            badge={pendingDiary > 0 ? `${pendingDiary}` : undefined}
            icon={<Moon size={22} color={accent} />}
            tone="primary"
            colors={colors}
            onPress={() => router.push("/(app)/(tabs)/daily")}
          />
          <HomeTile
            styles={styles}
            title="Lembretes"
            badge={activeMeds.length || undefined}
            icon={<Pill size={22} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/reminders")}
          />
          <HomeTile
            styles={styles}
            title="Histórico"
            icon={<History size={22} color={colors.tealDark} />}
            colors={colors}
            onPress={() => router.push("/(app)/(tabs)/history")}
          />
          <HomeTile
            styles={styles}
            title="Rede de cuidado"
            icon={<Users size={22} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/contacts")}
          />
          <HomeTile
            styles={styles}
            title="Intercorrência clínica"
            icon={<Thermometer size={22} color={colors.amberDark} />}
            tone="incident"
            colors={colors}
            onPress={() => router.push("/(app)/incident")}
          />
          <HomeTile
            styles={styles}
            title="Alerta de crise"
            icon={<TriangleAlert size={22} color={colors.red} />}
            tone="red"
            colors={colors}
            onPress={() => router.push("/(app)/crisis")}
          />
        </View>

        {firstMed ? (
          <Pressable
            style={styles.medMini}
            onPress={() => router.push("/(app)/medication-admin")}
          >
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.medName}>
                {firstMed.name}
                {firstMed.dose ? ` · ${firstMed.dose}` : ""}
              </Text>
            </View>
            <View style={[styles.medDone, medGivenToday && { backgroundColor: colors.teal }]}>
              <Text style={styles.medDoneText}>
                {medGivenToday ? "Administrado ✓" : "Registrar"}
              </Text>
            </View>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  scroll: { paddingHorizontal: space.lg, paddingBottom: 32, paddingTop: space.screenTop },
  homeTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 18 },
  childSwitch: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  childName: { fontSize: 15, fontWeight: "700", color: c.textStrong, flexShrink: 1 },
  streak: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: c.amberSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakText: { fontSize: 12, fontWeight: "700", color: c.amberDark },
  weekCard: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
    backgroundColor: c.softBrand,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  weekTitle: { fontSize: 15, fontWeight: "700", color: c.textStrong, lineHeight: 20 },
  weekSub: { fontSize: 12, color: c.muted, marginTop: 2, lineHeight: 16 },
  weekQuestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: c.primarySoft,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: c.line,
  },
  wqTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: c.textStrong,
    letterSpacing: -0.3,
    lineHeight: 22,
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
    backgroundColor: c.card,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  tileBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  tileBadgeText: { fontSize: 11, fontWeight: "700" },
  tileTitle: {
    fontWeight: "600",
    fontSize: 14,
    marginTop: 12,
    lineHeight: 18,
  },
  medMini: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: c.blueSoft,
    borderRadius: 17,
    padding: 12,
    marginTop: 13,
  },
  medName: { fontSize: 12, fontWeight: "700", color: c.textStrong },
  medDone: {
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 13,
    backgroundColor: c.blue,
  },
  medDoneText: { color: c.card, fontSize: 12, fontWeight: "700" },
});
}

