import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarClock, ChevronLeft, ChevronRight, Pill, Stethoscope } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { listCareEventOccurrences } from "../../src/api/careEvents";
import { listConsultations } from "../../src/api/consultations";
import { listMedications } from "../../src/api/medications";
import { MAX_PAGE_SIZE, pageContent } from "../../src/api/pagination";
import { getPatient } from "../../src/api/patients";
import { PageSkeleton } from "../../src/components/Skeleton";
import { ErrorText, Muted, PageHeading } from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import {
  AGENDA_PX_PER_HOUR,
  AGENDA_WEEKDAYS,
  AGENDA_WORK_END_HOUR,
  AGENDA_WORK_START_HOUR,
  formatDayHeading,
  formatTimeLabel,
  monthGrid,
  parseDateKey,
  startOfMonth,
  toDateKey,
} from "../../src/lib/agendaCalendar";
import {
  buildAgendaDayItems,
  countConsultationsByDay,
  type AgendaDayItem,
} from "../../src/lib/agendaDayItems";
import { usePatientStore } from "../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function monthBounds(viewMonth: Date) {
  const y = viewMonth.getFullYear();
  const m = viewMonth.getMonth();
  const from = toDateKey(new Date(y, m, 1));
  const to = toDateKey(new Date(y, m + 1, 0));
  return { from, to };
}

function isValidDateKey(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export default function AgendaScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const params = useLocalSearchParams<{ date?: string }>();
  const todayKey = localDate();
  const paramDate = typeof params.date === "string" ? params.date : undefined;
  const initialKey = isValidDateKey(paramDate) ? paramDate : todayKey;

  const [viewMonth, setViewMonth] = useState(() => startOfMonth(parseDateKey(initialKey)));
  const [selectedKey, setSelectedKey] = useState(initialKey);
  const [showMeds, setShowMeds] = useState(false);

  useEffect(() => {
    if (!isValidDateKey(paramDate)) return;
    setSelectedKey(paramDate);
    setViewMonth(startOfMonth(parseDateKey(paramDate)));
  }, [paramDate]);

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });

  const consultationsQuery = useQuery({
    queryKey: ["consultations", patientId, "agenda"],
    queryFn: () => listConsultations(patientId!, { size: MAX_PAGE_SIZE }),
    enabled: !!patientId,
  });

  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId && showMeds,
  });

  const { from: monthFrom, to: monthTo } = useMemo(() => monthBounds(viewMonth), [viewMonth]);

  const careEventsQuery = useQuery({
    queryKey: ["care-event-occurrences", patientId, monthFrom, monthTo],
    queryFn: () => listCareEventOccurrences(patientId!, monthFrom, monthTo),
    enabled: !!patientId,
  });

  const consultations = useMemo(
    () =>
      pageContent(consultationsQuery.data).filter(
        (c) =>
          c.status === "SCHEDULED" ||
          c.status === "IN_PROGRESS" ||
          c.status === "COMPLETED",
      ),
    [consultationsQuery.data],
  );

  const countByDay = useMemo(
    () => countConsultationsByDay(consultations),
    [consultations],
  );

  const dayItems = useMemo(
    () =>
      buildAgendaDayItems({
        consultations,
        medications: medsQuery.data ?? [],
        careEvents: careEventsQuery.data ?? [],
        dateKey: selectedKey,
        showMeds,
      }),
    [consultations, medsQuery.data, careEventsQuery.data, selectedKey, showMeds],
  );

  const cells = monthGrid(viewMonth);
  const monthLabel = viewMonth.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  const dayTitle = formatDayHeading(selectedKey);

  const workStartMin = AGENDA_WORK_START_HOUR * 60;
  const workEndMin = AGENDA_WORK_END_HOUR * 60;
  const totalMin = workEndMin - workStartMin;
  const trackHeight = (totalMin / 60) * AGENDA_PX_PER_HOUR;

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Agenda" onBack={() => router.back()} />
        <Muted style={{ paddingHorizontal: space.lg }}>
          Selecione uma criança para ver a agenda.
        </Muted>
      </SafeAreaView>
    );
  }

  if (consultationsQuery.isLoading || patientQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Agenda" onBack={() => router.back()} />
        <PageSkeleton variant="cards" />
      </SafeAreaView>
    );
  }

  const childName = patientQuery.data?.fullName?.split(/\s+/)[0] ?? "Criança";
  const errorMsg = consultationsQuery.isError
    ? authErrorMessage(consultationsQuery.error) || "Não foi possível carregar a agenda."
    : null;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading title="Agenda" subtitle={childName} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {errorMsg ? <ErrorText>{errorMsg}</ErrorText> : null}

        <Pressable
          style={styles.manageEvents}
          onPress={() => router.push("/(app)/care-events")}
          accessibilityRole="button"
          accessibilityLabel="Gerenciar eventos de terapia e fisioterapia"
        >
          <Text style={styles.manageEventsText}>Eventos (terapia, fisio…)</Text>
          <Text style={styles.manageEventsHint}>Criar, marcar presença</Text>
        </Pressable>

        <View style={styles.panel}>
          <View style={styles.calHead}>
            <Pressable
              style={styles.monthNav}
              onPress={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
              }
              accessibilityLabel="Mês anterior"
            >
              <ChevronLeft size={22} color={colors.textStrong} />
            </Pressable>
            <Text style={styles.calMonth}>{monthLabel}</Text>
            <Pressable
              style={styles.monthNav}
              onPress={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
              }
              accessibilityLabel="Próximo mês"
            >
              <ChevronRight size={22} color={colors.textStrong} />
            </Pressable>
          </View>

          {selectedKey !== todayKey ? (
            <Pressable
              style={styles.todayChip}
              onPress={() => {
                setSelectedKey(todayKey);
                setViewMonth(startOfMonth(parseDateKey(todayKey)));
              }}
              accessibilityRole="button"
              accessibilityLabel="Ir para hoje"
            >
              <Text style={styles.todayChipText}>Hoje</Text>
            </Pressable>
          ) : null}

          <View style={styles.weekRow}>
            {AGENDA_WEEKDAYS.map((d) => (
              <Text key={d} style={styles.weekLabel}>
                {d}
              </Text>
            ))}
          </View>
          <View style={styles.grid}>
            {cells.map((day) => {
              const key = toDateKey(day);
              const inMonth = day.getMonth() === viewMonth.getMonth();
              const selected = key === selectedKey;
              const isToday = key === todayKey;
              const count = countByDay.get(key) ?? 0;
              return (
                <Pressable
                  key={key}
                  style={[
                    styles.dayCell,
                    selected && styles.daySelected,
                    isToday && !selected && styles.dayToday,
                  ]}
                  onPress={() => setSelectedKey(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${day.getDate()}${count ? `, ${count} consulta(s)` : ""}`}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      !inMonth && styles.dayMuted,
                      selected && styles.dayNumSelected,
                    ]}
                  >
                    {day.getDate()}
                  </Text>
                  {count > 0 ? (
                    <View style={[styles.dot, selected && styles.dotOnSelected]} />
                  ) : (
                    <View style={styles.dotSpacer} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.panel}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Mostrar medicações</Text>
              <Text style={styles.toggleHint}>Horários das doses prescritas no dia</Text>
            </View>
            <Switch
              value={showMeds}
              onValueChange={setShowMeds}
              trackColor={{ false: colors.line, true: colors.primarySoft }}
              thumbColor={showMeds ? colors.primary : colors.muted}
              accessibilityLabel="Mostrar ou ocultar medicações na agenda"
            />
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: colors.primarySoft }]} />
            <Text style={styles.legendText}>Consulta</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: colors.amberSoft }]} />
            <Text style={styles.legendText}>Evento</Text>
          </View>
          {showMeds ? (
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: colors.tealSoft }]} />
              <Text style={styles.legendText}>Medicação</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.dayHeading}>{dayTitle}</Text>

        <View style={styles.panel}>
          <View style={styles.timelineRow}>
            <View style={[styles.hourRail, { height: trackHeight }]}>
              {Array.from(
                { length: AGENDA_WORK_END_HOUR - AGENDA_WORK_START_HOUR + 1 },
                (_, i) => AGENDA_WORK_START_HOUR + i,
              ).map((h) => (
                <Text
                  key={h}
                  style={[
                    styles.hourLabel,
                    { top: ((h * 60 - workStartMin) / totalMin) * trackHeight - 7 },
                  ]}
                >
                  {String(h).padStart(2, "0")}:00
                </Text>
              ))}
            </View>
            <View style={[styles.track, { height: trackHeight }]}>
              {Array.from(
                { length: AGENDA_WORK_END_HOUR - AGENDA_WORK_START_HOUR },
                (_, i) => AGENDA_WORK_START_HOUR + i,
              ).map((h) => (
                <View
                  key={h}
                  style={[
                    styles.hourLine,
                    { top: ((h * 60 - workStartMin) / totalMin) * trackHeight },
                  ]}
                />
              ))}
              {dayItems.length === 0 ? (
                <View style={styles.emptyDay}>
                  <Muted>
                    {showMeds ? "Nada neste dia" : "Nenhuma consulta neste dia"}
                  </Muted>
                </View>
              ) : (
                dayItems.map((item, index) => (
                  <TimelineBlock
                    key={item.key}
                    item={item}
                    index={index}
                    styles={styles}
                    colors={colors}
                    workStartMin={workStartMin}
                    workEndMin={workEndMin}
                    totalMin={totalMin}
                    trackHeight={trackHeight}
                  />
                ))
              )}
            </View>
          </View>
        </View>

        {dayItems.length > 0 ? (
          <View style={styles.panel}>
            <Text style={styles.listHeading}>Neste dia</Text>
            {dayItems.map((item) => {
              const iconBg =
                item.kind === "consultation"
                  ? colors.primarySoft
                  : item.kind === "care_event"
                    ? colors.amberSoft
                    : colors.tealSoft;
              const iconColor =
                item.kind === "consultation"
                  ? colors.primary
                  : item.kind === "care_event"
                    ? colors.amberDark
                    : colors.teal;
              return (
                <View key={`list-${item.key}`} style={styles.listRow}>
                  <View style={[styles.listIcon, { backgroundColor: iconBg }]}>
                    {item.kind === "consultation" ? (
                      <CalendarClock size={16} color={iconColor} />
                    ) : item.kind === "care_event" ? (
                      <Stethoscope size={16} color={iconColor} />
                    ) : (
                      <Pill size={16} color={iconColor} />
                    )}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {item.subtitle ? (
                      <Text style={styles.listSub} numberOfLines={2}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.listTime}>{formatTimeLabel(item.startMin)}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function TimelineBlock({
  item,
  index,
  styles,
  colors,
  workStartMin,
  workEndMin,
  totalMin,
  trackHeight,
}: {
  item: AgendaDayItem;
  index: number;
  styles: ReturnType<typeof makeStyles>;
  colors: ThemeColors;
  workStartMin: number;
  workEndMin: number;
  totalMin: number;
  trackHeight: number;
}) {
  const startClamped = Math.max(item.startMin, workStartMin);
  const endClamped = Math.min(item.endMin, workEndMin);
  if (endClamped <= workStartMin || startClamped >= workEndMin) return null;

  const top = ((startClamped - workStartMin) / totalMin) * trackHeight;
  const rawH = ((endClamped - startClamped) / totalMin) * trackHeight;
  const height = Math.max(rawH, 28);
  const blockStyle =
    item.kind === "consultation"
      ? styles.blockConsult
      : item.kind === "care_event"
        ? styles.blockEvent
        : styles.blockMed;
  const iconColor =
    item.kind === "consultation"
      ? colors.primary
      : item.kind === "care_event"
        ? colors.amberDark
        : colors.teal;

  return (
    <View style={[styles.block, blockStyle, { top, height, zIndex: index + 1 }]}>
      <View style={styles.blockIcon}>
        {item.kind === "consultation" ? (
          <CalendarClock size={14} color={iconColor} />
        ) : item.kind === "care_event" ? (
          <Stethoscope size={14} color={iconColor} />
        ) : (
          <Pill size={14} color={iconColor} />
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.blockTitle} numberOfLines={1}>
          {item.title}
        </Text>
        {item.subtitle ? (
          <Text style={styles.blockSub} numberOfLines={2}>
            {item.subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { paddingHorizontal: space.lg, paddingBottom: 40, gap: space.md },
    panel: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      padding: space.md,
      ...elev,
    },
    manageEvents: {
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.amber,
      backgroundColor: c.amberSoft,
      padding: space.md,
      gap: 2,
    },
    manageEventsText: { fontSize: 15, fontWeight: "700", color: c.amberDark },
    manageEventsHint: { fontSize: 12, color: c.muted },
    calHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: space.sm,
    },
    monthNav: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    calMonth: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textStrong,
      textTransform: "capitalize",
    },
    todayChip: {
      alignSelf: "center",
      paddingHorizontal: 14,
      paddingVertical: 8,
      minHeight: 36,
      borderRadius: radius.md,
      backgroundColor: c.primarySoft,
      borderWidth: 1,
      borderColor: c.primaryBorder,
      marginBottom: space.sm,
    },
    todayChipText: { fontSize: 13, fontWeight: "700", color: c.primary },
    weekRow: { flexDirection: "row", marginBottom: 4 },
    weekLabel: {
      flex: 1,
      textAlign: "center",
      fontSize: 10,
      fontWeight: "700",
      color: c.muted,
    },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    dayCell: {
      width: `${100 / 7}%` as unknown as number,
      minHeight: 44,
      aspectRatio: 1,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      paddingVertical: 4,
    },
    daySelected: { backgroundColor: c.primary },
    dayToday: { borderWidth: 1.5, borderColor: c.primaryBorder },
    dayNum: { fontSize: 13, fontWeight: "600", color: c.textStrong },
    dayNumSelected: { color: c.onPrimary },
    dayMuted: { color: c.mutedSoft },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: c.primary,
      marginTop: 2,
    },
    dotOnSelected: { backgroundColor: c.onPrimary },
    dotSpacer: { height: 7 },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    toggleTitle: { fontSize: 14, fontWeight: "700", color: c.textStrong },
    toggleHint: { fontSize: 11, color: c.muted, marginTop: 2 },
    legendRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      paddingHorizontal: 2,
    },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendSwatch: {
      width: 12,
      height: 12,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: c.line,
    },
    legendText: { fontSize: 12, fontWeight: "600", color: c.muted },
    dayHeading: {
      fontSize: 14,
      fontWeight: "700",
      color: c.textStrong,
    },
    timelineRow: { flexDirection: "row", gap: 8 },
    hourRail: { width: 42, position: "relative" },
    hourLabel: {
      position: "absolute",
      right: 0,
      fontSize: 10,
      fontWeight: "600",
      color: c.muted,
      fontVariant: ["tabular-nums"],
    },
    track: {
      flex: 1,
      position: "relative",
      borderRadius: 14,
      backgroundColor: c.bg,
      borderWidth: 1,
      borderColor: c.line,
      overflow: "hidden",
    },
    hourLine: {
      position: "absolute",
      left: 0,
      right: 0,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    emptyDay: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      padding: space.lg,
    },
    block: {
      position: "absolute",
      left: 6,
      right: 6,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 6,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      overflow: "hidden",
    },
    blockConsult: {
      backgroundColor: c.primarySoft,
      borderWidth: 1,
      borderColor: c.primaryBorder,
    },
    blockMed: {
      backgroundColor: c.tealSoft,
      borderWidth: 1,
      borderColor: c.line,
    },
    blockEvent: {
      backgroundColor: c.amberSoft,
      borderWidth: 1,
      borderColor: c.warningBorder,
    },
    blockIcon: { marginTop: 2 },
    blockTitle: { fontSize: 12, fontWeight: "700", color: c.textStrong },
    blockSub: { fontSize: 10, color: c.muted, marginTop: 1 },
    listHeading: {
      fontSize: 13,
      fontWeight: "700",
      color: c.textStrong,
      marginBottom: space.sm,
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    listIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    listTitle: { fontSize: 14, fontWeight: "600", color: c.textStrong },
    listSub: { fontSize: 12, color: c.muted, marginTop: 2 },
    listTime: {
      fontSize: 12,
      fontWeight: "700",
      color: c.primary,
      fontVariant: ["tabular-nums"],
    },
  });
}
