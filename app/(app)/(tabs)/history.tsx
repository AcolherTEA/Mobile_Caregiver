import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Paperclip,
  Pill,
  Search,
  TriangleAlert,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryCalendar, getDiaryHistory } from "../../../src/api/diary";
import { MAX_PAGE_SIZE, pageContent } from "../../../src/api/pagination";
import type { DiaryCalendarDay, DiaryFillStatus } from "../../../src/api/types";
import { listAdministrations } from "../../../src/api/medications";
import { DateBadge } from "../../../src/components/DateBadge";
import { Skeleton } from "../../../src/components/Skeleton";
import { OptionSelect } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import {
  cadenceLabel,
  fillKind,
  fillStatusStyleFor,
  formatPeriod,
  type FillKind,
} from "../../../src/outcomeVisuals";
import { usePatientStore } from "../../../src/stores/patientStore";
import { space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

type Tab = "geral" | "crises" | "intercorrencias" | "meds" | "anexos";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

function monthBounds(year: number, month: number) {
  const from = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const last = new Date(year, month + 1, 0).getDate();
  const to = `${year}-${String(month + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

function parseIso(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function dayStatusDot(day: DiaryCalendarDay | undefined, c: ThemeColors) {
  if (!day) return null;
  const status = day.fillStatus as DiaryFillStatus;
  if (status === "COMPLETE") return day.late ? c.red : c.teal;
  if (status === "PARTIAL") return day.late ? c.red : c.amber;
  return c.red;
}

function StatusDot({ kind }: { kind: FillKind }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const style = fillStatusStyleFor(colors)[kind];
  const Icon = kind === "complete" ? Check : kind === "partial" ? TriangleAlert : Clock3;
  return (
    <View
      style={[styles.statusDot, { borderColor: style.border }]}
      accessibilityLabel={style.label}
    >
      <Icon size={14} color={style.border} strokeWidth={2.5} />
    </View>
  );
}

function formatSavedAt(iso?: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function coversDate(periodStart: string, periodEnd: string, focus: string) {
  return periodStart <= focus && periodEnd >= focus;
}

function fortalezaDateKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function formatFocusLabel(iso: string) {
  const d = parseIso(iso);
  return d.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export default function HistoryScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const fillStyles = useMemo(() => fillStatusStyleFor(colors), [colors]);

  const patientId = usePatientStore((s) => s.selectedPatientId);
  const today = localDate();
  const todayDate = parseIso(today);
  const [cursor, setCursor] = useState(() => ({
    year: todayDate.getFullYear(),
    month: todayDate.getMonth(),
  }));
  const [tab, setTab] = useState<Tab>("geral");
  const [q, setQ] = useState("");
  const [calOpen, setCalOpen] = useState(false);
  const [focusDate, setFocusDate] = useState(today);

  const bounds = monthBounds(cursor.year, cursor.month);
  const focus = parseIso(focusDate);

  const calendarQuery = useQuery({
    queryKey: ["diary-calendar", patientId, bounds.from, bounds.to],
    queryFn: () => getDiaryCalendar(patientId!, bounds.from, bounds.to),
    enabled: !!patientId,
  });

  const outcomeFilter =
    tab === "crises" ? "CRISIS" : tab === "intercorrencias" ? "INTERCURRENCE" : undefined;

  const historyQuery = useQuery({
    queryKey: ["diary-history", patientId, tab, outcomeFilter, bounds.from, bounds.to],
    queryFn: () =>
      getDiaryHistory(patientId!, {
        from: bounds.from,
        to: bounds.to,
        outcomeCode: outcomeFilter,
        size: MAX_PAGE_SIZE,
      }),
    enabled: !!patientId && (tab === "geral" || tab === "crises" || tab === "intercorrencias"),
  });

  const medsHistoryQuery = useQuery({
    queryKey: ["diary-history", patientId, "MEDICATION_*", bounds.from, bounds.to],
    queryFn: async () => {
      const range = { from: bounds.from, to: bounds.to };
      const [adhoc, outcome, change] = await Promise.all([
        getDiaryHistory(patientId!, { ...range, outcomeCode: "MEDICATION_ADHOC", size: MAX_PAGE_SIZE }),
        getDiaryHistory(patientId!, { ...range, outcomeCode: "MEDICATION_OUTCOME", size: MAX_PAGE_SIZE }),
        getDiaryHistory(patientId!, { ...range, outcomeCode: "MEDICATION_CHANGE", size: MAX_PAGE_SIZE }),
      ]);
      const content = [
        ...pageContent(adhoc),
        ...pageContent(outcome),
        ...pageContent(change),
      ].sort((a, b) =>
        (b.savedAt ?? b.periodStart).localeCompare(a.savedAt ?? a.periodStart),
      );
      return {
        content,
        page: 0,
        size: content.length,
        totalElements: content.length,
        totalPages: 1,
        hasNext: false,
      };
    },
    enabled: !!patientId && tab === "meds",
  });

  const byDate = useMemo(() => {
    const map = new Map<string, DiaryCalendarDay>();
    for (const day of calendarQuery.data?.days ?? []) map.set(day.date, day);
    return map;
  }, [calendarQuery.data]);

  const patientSince = calendarQuery.data?.patientSince ?? bounds.from;

  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, "history", patientSince],
    queryFn: () =>
      listAdministrations(patientId!, patientSince, today, { size: MAX_PAGE_SIZE }),
    enabled: !!patientId && tab === "meds",
  });
  const sinceDate = parseIso(patientSince);
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const canPrev = (() => {
    const prev = new Date(cursor.year, cursor.month, 1);
    prev.setMonth(prev.getMonth() - 1);
    return prev >= new Date(sinceDate.getFullYear(), sinceDate.getMonth(), 1);
  })();
  const canNext = (() => {
    const next = new Date(cursor.year, cursor.month, 1);
    next.setMonth(next.getMonth() + 1);
    return next <= new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
  })();

  const gridDays = useMemo(() => {
    const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ iso, dayNum: d });
    }
    return cells;
  }, [cursor]);

  const historyRows = useMemo(() => {
    const source =
      tab === "meds"
        ? pageContent(medsHistoryQuery.data)
        : pageContent(historyQuery.data);
    const all = source
      .filter((i) => coversDate(i.periodStart, i.periodEnd, focusDate))
      .map((i) => {
        const kind = fillKind(i.fillStatus, i.late);
        return {
          id: i.cycleId,
          title: i.outcomeName,
          outcomeCode: i.outcomeCode,
          uiColor: i.uiColor,
          period: formatPeriod(i.periodStart, i.periodEnd),
          periodStart: i.periodStart,
          cadence: cadenceLabel(i.cadence),
          kind,
          late: i.late,
          statusLabel: fillStyles[kind].label,
          savedAt: formatSavedAt(i.savedAt),
        };
      });
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter(
      (r) =>
        r.title.toLowerCase().includes(needle) ||
        r.cadence.toLowerCase().includes(needle) ||
        r.statusLabel.toLowerCase().includes(needle) ||
        r.period.includes(needle) ||
        r.outcomeCode.toLowerCase().includes(needle),
    );
  }, [historyQuery.data, medsHistoryQuery.data, q, tab, fillStyles, focusDate]);

  const dayAdmins = useMemo(() => {
    return pageContent(adminsQuery.data).filter((a) => {
      const when = a.administeredAt || a.plannedAt;
      return when ? fortalezaDateKey(when) === focusDate : false;
    });
  }, [adminsQuery.data, focusDate]);

  const focusIsToday = focusDate === today;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
            <Text style={styles.title}>Histórico</Text>
          </View>
          <DateBadge
            date={focus}
            accessibilityLabel="Abrir calendário"
            onPress={() => {
              setCursor({ year: focus.getFullYear(), month: focus.getMonth() });
              setCalOpen(true);
            }}
          />
        </View>

        <OptionSelect
          label="Filtrar histórico"
          value={tab}
          options={[
            { value: "geral", label: "Geral" },
            { value: "crises", label: "Crises" },
            { value: "intercorrencias", label: "Intercorrências" },
            { value: "meds", label: "Medicações" },
            { value: "anexos", label: "Anexos" },
          ]}
          onChange={setTab}
        />

        {tab === "geral" || tab === "crises" || tab === "intercorrencias" || tab === "meds" ? (
          <>
            <View style={styles.search}>
              <Search size={16} color={colors.muted} />
              <TextInput
                placeholder="Buscar…"
                placeholderTextColor={colors.mutedSoft}
                value={q}
                onChangeText={setQ}
                style={styles.searchInput}
              />
            </View>

            <View style={styles.dayFilterRow}>
              <Text style={styles.dayFilterText}>
                {focusIsToday
                  ? "Registros de hoje"
                  : `Registros de ${formatFocusLabel(focusDate)}`}
              </Text>
              {!focusIsToday ? (
                <Pressable
                  onPress={() => {
                    setFocusDate(today);
                    setCursor({
                      year: todayDate.getFullYear(),
                      month: todayDate.getMonth(),
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar para hoje"
                >
                  <Text style={styles.dayFilterAction}>Hoje</Text>
                </Pressable>
              ) : null}
            </View>

            {tab === "meds" ? (
              <Pressable
                style={styles.medCta}
                onPress={() => router.push({ pathname: "/(app)/medications-today" })}
              >
                <Pill size={18} color={colors.primary} />
                <Text style={styles.medCtaText}>Registrar medicação prescrita ou avulsa</Text>
              </Pressable>
            ) : null}

            {historyRows.map((e) => (
              <Pressable
                key={e.id}
                style={styles.card}
                onPress={() =>
                  router.push({
                    pathname: "/(app)/day",
                    params: { date: e.periodStart },
                  })
                }
              >
                <StatusDot kind={e.kind} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{e.title}</Text>
                  <Text style={styles.cardBody}>
                    {[e.cadence, e.statusLabel, e.late ? "com atraso" : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  {e.savedAt ? <Text style={styles.cardMeta}>{e.savedAt}</Text> : null}
                </View>
              </Pressable>
            ))}

            {tab === "meds"
              ? dayAdmins.map((a) => (
                  <View key={a.id} style={styles.card}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{a.medicationName ?? a.medicationId}</Text>
                      <Text style={styles.cardBody}>
                        {a.status === "AS_PLANNED"
                          ? "Conforme o plano"
                          : a.status === "SKIPPED"
                            ? "Pulou administração"
                            : a.status === "DIFFERENT"
                              ? "Não seguiu a prescrição"
                              : "Avulsa"}
                        {" · "}
                        {a.administeredAt
                          ? new Date(a.administeredAt).toLocaleString("pt-BR")
                          : a.plannedAt ?? ""}
                        {a.actualDose ? ` · dose: ${a.actualDose}` : ""}
                      </Text>
                    </View>
                  </View>
                ))
              : null}

            {(tab === "meds" ? medsHistoryQuery : historyQuery).isLoading ? (
              <View style={{ gap: 12, marginTop: 8 }}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} height={64} radius={16} />
                ))}
              </View>
            ) : (tab === "meds" ? medsHistoryQuery : historyQuery).isError ? (
              <Text style={styles.empty}>
                Não foi possível carregar o histórico. Confira se o servidor está atualizado.
              </Text>
            ) : !historyRows.length && !(tab === "meds" && dayAdmins.length) ? (
              <Text style={styles.empty}>
                {tab === "geral"
                  ? focusIsToday
                    ? "Ainda não há registros salvos hoje."
                    : "Nenhum registro neste dia."
                  : tab === "crises"
                    ? "Nenhuma crise registrada neste dia."
                    : tab === "intercorrencias"
                      ? "Nenhuma intercorrência registrada neste dia."
                      : "Nenhuma medicação registrada neste dia."}
              </Text>
            ) : null}
          </>
        ) : null}

        {tab === "anexos" ? (
          <Pressable style={styles.attachCta} onPress={() => router.push("/(app)/attach")}>
            <Paperclip size={18} color={colors.primary} />
            <Text style={styles.attachText}>Abrir anexos</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal
        visible={calOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCalOpen(false)}
            accessibilityLabel="Fechar calendário"
          />
          <View style={styles.modalCard}>
            <View style={styles.monthNav}>
              <Pressable
                onPress={() => {
                  if (!canPrev) return;
                  setCursor((c) => {
                    const d = new Date(c.year, c.month - 1, 1);
                    return { year: d.getFullYear(), month: d.getMonth() };
                  });
                }}
                disabled={!canPrev}
                style={[styles.navBtn, !canPrev && styles.navBtnDisabled]}
                accessibilityLabel="Mês anterior"
              >
                <ChevronLeft size={18} color={canPrev ? colors.primary : colors.mutedSoft} />
              </Pressable>
              <Text style={styles.monthLabel}>
                {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
              </Text>
              <Pressable
                onPress={() => {
                  if (!canNext) return;
                  setCursor((c) => {
                    const d = new Date(c.year, c.month + 1, 1);
                    return { year: d.getFullYear(), month: d.getMonth() };
                  });
                }}
                disabled={!canNext}
                style={[styles.navBtn, !canNext && styles.navBtnDisabled]}
                accessibilityLabel="Próximo mês"
              >
                <ChevronRight size={18} color={canNext ? colors.primary : colors.mutedSoft} />
              </Pressable>
            </View>

            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.teal }]} />
                <Text style={styles.legendText}>Tudo</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.amber }]} />
                <Text style={styles.legendText}>Parcial</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.red }]} />
                <Text style={styles.legendText}>Sem registro / atraso</Text>
              </View>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((w, i) => (
                <Text key={`${w}-${i}`} style={styles.weekHead}>
                  {w}
                </Text>
              ))}
            </View>
            <View style={styles.daysGrid}>
              {gridDays.map((cell, idx) => {
                if (!cell.iso || cell.dayNum == null) {
                  return <View key={`e-${idx}`} style={styles.dayCell} />;
                }
                const beforeSince = cell.iso < patientSince;
                const afterToday = cell.iso > today;
                const disabled = beforeSince || afterToday;
                const day = byDate.get(cell.iso);
                const selected = cell.iso === focusDate;
                const isTodayCell = cell.iso === today;
                const statusColor = disabled ? null : dayStatusDot(day, colors);
                return (
                  <Pressable
                    key={cell.iso}
                    disabled={disabled}
                    style={[
                      styles.dayCell,
                      styles.dayBtn,
                      disabled && styles.dayBtnDisabled,
                      isTodayCell && !selected && styles.dayToday,
                      selected && styles.daySelected,
                    ]}
                    onPress={() => {
                      setFocusDate(cell.iso!);
                      setCalOpen(false);
                      router.push({ pathname: "/(app)/day", params: { date: cell.iso! } });
                    }}
                  >
                    {statusColor ? (
                      <View
                        style={[styles.statusMark, { backgroundColor: statusColor }]}
                        accessibilityLabel={
                          day?.fillStatus === "COMPLETE"
                            ? "Completo"
                            : day?.fillStatus === "PARTIAL"
                              ? "Parcial"
                              : "Pendente"
                        }
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.dayNum,
                        { color: disabled ? colors.mutedSoft : colors.textStrong },
                      ]}
                    >
                      {cell.dayNum}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {calendarQuery.isLoading ? (
              <Skeleton height={14} width="85%" radius={999} style={{ marginTop: 8 }} />
            ) : (
              <Text style={styles.calHint}>
                Desde {formatPeriod(patientSince)} · toque em um dia para ver e completar
              </Text>
            )}
            <Pressable style={styles.modalClose} onPress={() => setCalOpen(false)}>
              <Text style={styles.modalCloseText}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: c.text,
    lineHeight: 30,
    paddingTop: 2,
    overflow: "visible",
  },
  sub: { fontSize: 12, color: c.muted, marginTop: 4, lineHeight: 17 },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.primarySoft,
  },
  navBtnDisabled: { opacity: 0.45 },
  monthLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: c.textStrong,
    textTransform: "capitalize",
  },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 10, color: c.muted },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekHead: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: c.muted,
  },
  daysGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.28%", aspectRatio: 1, padding: 2 },
  dayBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.card,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  dayBtnDisabled: {
    backgroundColor: c.soft,
    borderColor: "transparent",
  },
  dayToday: { borderWidth: 1.5, borderColor: c.primary },
  daySelected: { borderWidth: 2, borderColor: c.textStrong, backgroundColor: c.primarySoft },
  dayNum: { fontSize: 13, fontWeight: "700" },
  dayFilterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10,
    marginTop: 4,
  },
  dayFilterText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: c.textStrong,
    textTransform: "capitalize",
  },
  dayFilterAction: { fontSize: 13, fontWeight: "700", color: c.primary },
  statusMark: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  calHint: { fontSize: 10, color: c.muted, marginTop: 8, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: c.overlay,
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: c.card,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1.5,
    borderColor: c.line,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  modalClose: {
    marginTop: 14,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: c.primarySoft,
  },
  modalCloseText: { color: c.primary, fontWeight: "700", fontSize: 13 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: c.soft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.line,
    paddingHorizontal: 12,
    marginTop: 12,
    marginBottom: 12,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 14, color: c.text },
  medCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.primarySoft,
    marginBottom: 12,
  },
  medCtaText: { color: c.primary, fontWeight: "600", fontSize: 13, flex: 1 },
  card: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    backgroundColor: c.card,
  },
  statusDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.soft,
  },
  cardTitle: { fontSize: 14, fontWeight: "600", color: c.textStrong, lineHeight: 18 },
  cardBody: { fontSize: 12, color: c.muted, marginTop: 2, lineHeight: 16 },
  cardMeta: { fontSize: 11, color: c.mutedSoft, marginTop: 2, lineHeight: 14 },
  empty: {
    textAlign: "center",
    color: c.muted,
    marginTop: 30,
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 12,
  },
  attachCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: c.inputBorder,
    marginTop: 12,
  },
  attachText: { color: c.primary, fontWeight: "600", fontSize: 13 },
});
}

