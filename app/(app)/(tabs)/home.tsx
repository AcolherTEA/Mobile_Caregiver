import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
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

import { listConsultations } from "../../../src/api/consultations";
import { MAX_PAGE_SIZE, pageContent } from "../../../src/api/pagination";
import {
  getDiaryBoard,
  getDiaryCalendar,
  getWeekSummary,
} from "../../../src/api/diary";
import { listAdministrations, listMedications } from "../../../src/api/medications";
import type { Medication } from "../../../src/api/types";
import { getPatient } from "../../../src/api/patients";
import { Logo } from "../../../src/components/Logo";
import { getCaregiverUpdateSummary } from "../../../src/api/updates";
import { PageSkeleton } from "../../../src/components/Skeleton";
import { ScoreRing } from "../../../src/components/ScoreRing";
import { UnreadDot } from "../../../src/components/UnreadDot";
import { UpcomingConsultationsCarousel } from "../../../src/components/UpcomingConsultationsCarousel";
import { Avatar } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import { countUpcomingScheduled } from "../../../src/lib/agendaDayItems";
import {
  buildDaySlots,
  nowMinutesFortaleza,
  type DayDoseSlot,
} from "../../../src/lib/medicationDaySlots";
import { formatMedicationDose } from "../../../src/lib/medicationDose";
import { computeWeekPresenceScore } from "../../../src/lib/weekPresenceScore";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

type UpcomingDose = {
  key: string;
  medication: Medication;
  slot: DayDoseSlot;
};

type TileTone = "default" | "incident" | "danger";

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
  tone?: TileTone;
  onPress: () => void;
  styles: ReturnType<typeof makeStyles>;
  colors: ThemeColors;
}) {
  const toneStyle =
    tone === "incident"
      ? {
          backgroundColor: colors.warningSoft,
          borderColor: colors.warningBorder,
        }
      : tone === "danger"
        ? {
            backgroundColor: colors.dangerSoft,
            borderColor: colors.dangerBorder,
          }
        : null;

  return (
    <Pressable
      style={({ pressed }) => [styles.tile, toneStyle, pressed && { opacity: 0.88 }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}, ${badge}` : title}
    >
      <View style={styles.tileTop}>
        <View
          style={[
            styles.iconChip,
            tone === "incident" && { backgroundColor: colors.warningSoft },
            tone === "danger" && { backgroundColor: colors.dangerSolid },
            tone === "default" && { backgroundColor: colors.primarySoft },
          ]}
        >
          {icon}
        </View>
        {badge != null && badge !== 0 ? (
          <View style={[styles.tileBadge, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.tileBadgeText, { color: colors.primary }]}>{badge}</Text>
          </View>
        ) : (
          <View style={{ width: 24 }} />
        )}
      </View>
      <Text style={styles.tileTitle} numberOfLines={3}>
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
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const accent = colors.primary;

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
  const today = localDate();
  const weekStart = mondayOf();
  const weekQuery = useQuery({
    queryKey: ["week-summary", patientId, weekStart],
    queryFn: () => getWeekSummary(patientId!, weekStart),
    enabled: !!patientId,
  });
  const calendarQuery = useQuery({
    queryKey: ["diary-calendar", patientId, weekStart, today],
    queryFn: () => getDiaryCalendar(patientId!, weekStart, today),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, weekStart, today],
    queryFn: () =>
      listAdministrations(patientId!, weekStart, today, { size: MAX_PAGE_SIZE }),
    enabled: !!patientId,
  });
  const consultationsQuery = useQuery({
    queryKey: ["consultations", patientId],
    queryFn: () => listConsultations(patientId!, { size: MAX_PAGE_SIZE }),
    enabled: !!patientId,
  });
  const updatesSummary = useQuery({
    queryKey: ["caregiver-updates-summary"],
    queryFn: getCaregiverUpdateSummary,
    staleTime: 30_000,
  });
  const hasUnreadUpdates = (updatesSummary.data?.totalUnread ?? 0) > 0;

  const activeMeds = useMemo(
    () => (medsQuery.data ?? []).filter((m) => m.active !== false),
    [medsQuery.data],
  );
  const weekAdmins = useMemo(
    () => pageContent(adminsQuery.data),
    [adminsQuery.data],
  );
  const consultations = useMemo(
    () => pageContent(consultationsQuery.data),
    [consultationsQuery.data],
  );
  const upcomingConsultations = useMemo(() => {
    const now = Date.now();
    const horizon = now + 30 * 24 * 60 * 60 * 1000;
    return consultations
      .filter((c) => {
        if (c.status !== "SCHEDULED" || !c.scheduledAt) return false;
        const t = new Date(c.scheduledAt).getTime();
        return t >= now - 60 * 60 * 1000 && t <= horizon;
      })
      .sort(
        (a, b) =>
          new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime(),
      );
  }, [consultations]);
  const agendaBadge = useMemo(
    () => countUpcomingScheduled(consultations, 7),
    [consultations],
  );

  const presence = useMemo(
    () =>
      computeWeekPresenceScore({
        calendarDays: calendarQuery.data?.days ?? [],
        medications: activeMeds,
        administrations: weekAdmins,
        weekStart,
        today,
        nowMin: nowMinutesFortaleza(),
        hasCareLoad:
          activeMeds.length > 0 ||
          (calendarQuery.data?.days ?? []).some((d) => (d.expectedDaily ?? 0) > 0),
      }),
    [calendarQuery.data, activeMeds, weekAdmins, weekStart, today],
  );

  const upcomingDoses = useMemo(() => {
    const open: UpcomingDose[] = [];
    for (const med of activeMeds) {
      const slots = buildDaySlots(med, weekAdmins, today);
      for (const slot of slots) {
        if (slot.status === "overdue" || slot.status === "pending") {
          open.push({ key: `${med.id}:${slot.key}`, medication: med, slot });
        }
      }
    }
    return open.sort((a, b) => {
      const rank = (s: DayDoseSlot["status"]) => (s === "overdue" ? 0 : 1);
      const byStatus = rank(a.slot.status) - rank(b.slot.status);
      if (byStatus !== 0) return byStatus;
      return a.slot.plannedMinutes - b.slot.plannedMinutes;
    });
  }, [activeMeds, weekAdmins, today]);

  const overdueDoses = upcomingDoses.filter((d) => d.slot.status === "overdue");
  const nextDoses = upcomingDoses.filter((d) => d.slot.status === "pending");
  const openDoseCount = upcomingDoses.length;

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

  if (
    patientQuery.isLoading ||
    diaryQuery.isLoading ||
    medsQuery.isLoading ||
    weekQuery.isLoading
  ) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <PageSkeleton variant="cards" />
      </SafeAreaView>
    );
  }

  const name = patientQuery.data?.fullName ?? "Criança";
  const isOpenFill = (status?: string) =>
    status !== "COMPLETE" && status !== "EVENT";

  const pendingDiary =
    diaryQuery.data?.items?.filter(
      (i) => i.cadence !== "ADHOC" && isOpenFill(i.fillStatus),
    ).length ?? 0;

  const weeklyPendingCount =
    diaryQuery.data?.items?.filter(
      (i) => i.cadence === "WEEKLY" && isOpenFill(i.fillStatus),
    ).length ?? 0;

  const week = weekQuery.data;
  const presenceScore = presence.percent;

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
            <Flame size={14} color={colors.warning} />
            <Text style={styles.streakText}>{week?.diaryCompletions ?? 0}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/(app)/(tabs)/profile")}
            accessibilityLabel="Perfil"
          >
            <View>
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
              <UnreadDot
                visible={hasUnreadUpdates}
                style={{ position: "absolute", top: 0, right: 0 }}
              />
            </View>
          </Pressable>
        </View>

        <Pressable
          style={styles.weekCard}
          onPress={() => router.push("/(app)/my-week")}
          accessibilityRole="button"
          accessibilityLabel="Sua semana"
        >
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

        <Pressable
          style={({ pressed }) => [styles.dailyCta, pressed && { opacity: 0.9 }]}
          onPress={() => router.push("/(app)/(tabs)/daily")}
          accessibilityRole="button"
          accessibilityLabel={
            pendingDiary > 0
              ? `Registro diário, ${pendingDiary} pendentes`
              : "Registro diário"
          }
        >
          <View style={styles.dailyCtaIcon}>
            <Moon size={20} color={colors.onPrimary} />
          </View>
          <Text style={styles.dailyCtaTitle}>
            {pendingDiary > 0
              ? `Registro diário · ${pendingDiary} pendente(s)`
              : "Registro diário"}
          </Text>
          {pendingDiary > 0 ? (
            <View style={styles.dailyCtaBadge}>
              <Text style={styles.dailyCtaBadgeText}>{pendingDiary}</Text>
            </View>
          ) : (
            <ChevronRight size={18} color={colors.onPrimary} />
          )}
        </Pressable>

        {weeklyPendingCount > 0 ? (
          <Pressable
            style={styles.weekQuestion}
            onPress={() => router.push("/(app)/weekly")}
            accessibilityRole="button"
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.wqTitle}>Desfechos semanais pendentes</Text>
            </View>
            <View style={styles.warningChip}>
              <Text style={styles.warningChipText}>{weeklyPendingCount}</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        ) : null}

        <UpcomingConsultationsCarousel consultations={upcomingConsultations} />

        <Text style={styles.sectionLabel}>Acompanhamento</Text>
        <View style={styles.grid}>
          <HomeTile
            styles={styles}
            title="Agenda"
            badge={agendaBadge || undefined}
            icon={<CalendarClock size={20} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/agenda")}
          />
          <HomeTile
            styles={styles}
            title="Medicações"
            badge={openDoseCount || activeMeds.length || undefined}
            icon={<Pill size={20} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/medications-today")}
          />
          <HomeTile
            styles={styles}
            title="Histórico"
            icon={<History size={20} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/(tabs)/history")}
          />
          <HomeTile
            styles={styles}
            title="Rede de cuidado"
            icon={<Users size={20} color={accent} />}
            colors={colors}
            onPress={() => router.push("/(app)/contacts")}
          />
        </View>

        <Text style={styles.sectionLabel}>Segurança</Text>
        <View style={styles.grid}>
          <HomeTile
            styles={styles}
            title="Intercorrência clínica"
            icon={<Thermometer size={20} color={colors.warning} />}
            tone="incident"
            colors={colors}
            onPress={() => router.push("/(app)/incident")}
          />
          <HomeTile
            styles={styles}
            title="Alerta de crise grave"
            icon={<TriangleAlert size={20} color={colors.onDanger} />}
            tone="danger"
            colors={colors}
            onPress={() => router.push("/(app)/crisis")}
          />
        </View>

        {activeMeds.length ? (
          <View style={styles.dosesSection}>
            <View style={styles.dosesHeader}>
              <Text style={styles.sectionLabelTight}>Próximas doses</Text>
              <Pressable
                onPress={() => router.push("/(app)/medications-today")}
                accessibilityRole="button"
                accessibilityLabel="Ver todas as medicações de hoje"
              >
                <Text style={styles.dosesLink}>Ver todas</Text>
              </Pressable>
            </View>

            {overdueDoses.length ? (
              <View style={styles.dosesGroup}>
                <View style={styles.dosesGroupTitle}>
                  <AlertCircle size={14} color={colors.danger} />
                  <Text style={[styles.dosesGroupLabel, { color: colors.danger }]}>
                    Atrasadas · {overdueDoses.length}
                  </Text>
                </View>
                {overdueDoses.map((item) => (
                  <DoseRow
                    key={item.key}
                    item={item}
                    styles={styles}
                    colors={colors}
                    today={today}
                  />
                ))}
              </View>
            ) : null}

            {nextDoses.length ? (
              <View style={styles.dosesGroup}>
                <View style={styles.dosesGroupTitle}>
                  <Clock3 size={14} color={colors.muted} />
                  <Text style={styles.dosesGroupLabel}>
                    Seguintes · {nextDoses.length}
                  </Text>
                </View>
                {nextDoses.slice(0, 4).map((item) => (
                  <DoseRow
                    key={item.key}
                    item={item}
                    styles={styles}
                    colors={colors}
                    today={today}
                  />
                ))}
                {nextDoses.length > 4 ? (
                  <Pressable
                    style={styles.moreDoses}
                    onPress={() => router.push("/(app)/medications-today")}
                  >
                    <Text style={styles.moreDosesText}>
                      +{nextDoses.length - 4} dose(s) ainda hoje
                    </Text>
                    <ChevronRight size={16} color={colors.primary} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {!openDoseCount ? (
              <View style={styles.dosesDone}>
                <CheckCircle2 size={18} color={colors.success} />
                <Text style={styles.dosesDoneText}>
                  Todas as doses de hoje registradas
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function DoseRow({
  item,
  styles,
  colors,
  today,
}: {
  item: UpcomingDose;
  styles: ReturnType<typeof makeStyles>;
  colors: ThemeColors;
  today: string;
}) {
  const { medication: med, slot } = item;
  const doseLabel = formatMedicationDose(med.dose, med.doseUnit);
  const late = slot.status === "overdue";
  return (
    <Pressable
      style={({ pressed }) => [styles.doseRow, late && styles.doseRowLate, pressed && { opacity: 0.9 }]}
      onPress={() =>
        router.push({
          pathname: "/(app)/medication-admin",
          params: {
            medicationId: med.id,
            ...(slot.timeId ? { medicationTimeId: slot.timeId } : {}),
            date: today,
          },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`${late ? "Registrar dose atrasada" : "Registrar dose"} de ${med.name} às ${slot.timeLabel}`}
    >
      <View style={styles.doseTimeChip}>
        <Text style={[styles.doseTime, late && { color: colors.danger }]}>{slot.timeLabel}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.doseName} numberOfLines={1}>
          {med.name}
          {doseLabel ? ` · ${doseLabel}` : ""}
        </Text>
        <Text style={[styles.doseMeta, late && { color: colors.danger }]}>
          {late ? "Atrasada" : "Ainda não administrada"}
        </Text>
      </View>
      <View style={[styles.doseBtn, late && styles.doseBtnLate]}>
        <Text style={[styles.doseBtnText, late && styles.doseBtnTextLate]}>Registrar</Text>
      </View>
    </Pressable>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: {
      paddingHorizontal: space.lg,
      paddingBottom: 32,
      paddingTop: space.screenTop,
    },
    homeTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 18,
    },
    childSwitch: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
    childName: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textStrong,
      flexShrink: 1,
    },
    streak: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: c.warningSoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.warningBorder,
    },
    streakText: { fontSize: 12, fontWeight: "700", color: c.warning },
    weekCard: {
      flexDirection: "row",
      gap: 14,
      alignItems: "center",
      backgroundColor: c.surfaceTint,
      borderRadius: radius.md,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: c.primaryBorder,
      ...elev,
    },
    weekTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textStrong,
      lineHeight: 20,
    },
    weekSub: { fontSize: 12.5, color: c.text, marginTop: 2, lineHeight: 17 },
    dailyCta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.primary,
      borderRadius: radius.md,
      paddingVertical: 14,
      paddingHorizontal: 14,
      marginBottom: 12,
      minHeight: 56,
    },
    dailyCtaIcon: {
      width: 36,
      height: 36,
      borderRadius: radius.sm,
      backgroundColor: isDark ? "rgba(5,38,43,0.2)" : "rgba(255,255,255,0.18)",
      alignItems: "center",
      justifyContent: "center",
    },
    dailyCtaTitle: {
      flex: 1,
      fontSize: 15,
      fontWeight: "700",
      color: c.onPrimary,
      lineHeight: 20,
    },
    dailyCtaBadge: {
      minWidth: 26,
      height: 26,
      borderRadius: 13,
      paddingHorizontal: 8,
      backgroundColor: isDark ? "rgba(5,38,43,0.25)" : "rgba(255,255,255,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    dailyCtaBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      color: c.onPrimary,
    },
    weekQuestion: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: c.line,
      ...elev,
    },
    wqTitle: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textStrong,
      lineHeight: 20,
    },
    warningChip: {
      minWidth: 24,
      height: 24,
      borderRadius: 12,
      paddingHorizontal: 7,
      backgroundColor: c.warningSoft,
      borderWidth: 1,
      borderColor: c.warningBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    warningChipText: {
      fontSize: 12,
      fontWeight: "700",
      color: c.warning,
    },
    sectionLabel: {
      marginTop: 8,
      marginBottom: 10,
      fontSize: 13,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: c.muted,
      lineHeight: 18,
    },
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
    tileTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    iconChip: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      alignItems: "center",
      justifyContent: "center",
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
      color: c.textStrong,
    },
    sectionLabelTight: {
      fontSize: 13,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: c.muted,
      lineHeight: 18,
    },
    dosesSection: {
      marginTop: 16,
      gap: 10,
    },
    dosesHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    dosesLink: { fontSize: 13, fontWeight: "700", color: c.primary },
    dosesGroup: { gap: 8 },
    dosesGroupTitle: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginBottom: 2,
    },
    dosesGroupLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: c.muted,
    },
    doseRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: radius.md,
      paddingVertical: 10,
      paddingHorizontal: 12,
      backgroundColor: c.card,
      ...elev,
    },
    doseRowLate: {
      borderColor: c.dangerBorder,
      backgroundColor: c.dangerSoft,
    },
    doseTimeChip: {
      minWidth: 52,
      alignItems: "center",
    },
    doseTime: {
      fontSize: 15,
      fontWeight: "800",
      color: c.textStrong,
      letterSpacing: -0.3,
    },
    doseName: {
      fontSize: 13,
      fontWeight: "700",
      color: c.textStrong,
      lineHeight: 18,
    },
    doseMeta: {
      fontSize: 11,
      color: c.muted,
      marginTop: 2,
      lineHeight: 14,
    },
    doseBtn: {
      borderRadius: radius.pill,
      paddingVertical: 10,
      paddingHorizontal: 12,
      backgroundColor: c.primary,
    },
    doseBtnLate: { backgroundColor: c.danger },
    doseBtnText: { color: c.onPrimary, fontSize: 12, fontWeight: "700" },
    doseBtnTextLate: { color: c.onDanger },
    moreDoses: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      paddingVertical: 8,
    },
    moreDosesText: { fontSize: 12, fontWeight: "600", color: c.primary },
    dosesDone: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: radius.md,
      padding: 14,
      backgroundColor: c.card,
    },
    dosesDoneText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: c.success,
      lineHeight: 18,
    },
  });
}
