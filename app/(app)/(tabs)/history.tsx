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
import type { DiaryCalendarDay, DiaryFillStatus } from "../../../src/api/types";
import { listAdministrations } from "../../../src/api/medications";
import { OptionSelect } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import {
  cadenceLabel,
  fillKind,
  fillStatusStyleFor,
  formatPeriod,
  toneForOutcome,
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

function dayCellStyle(day: DiaryCalendarDay | undefined, c: ThemeColors) {
  if (!day) return { bg: c.soft, fg: c.mutedSoft, border: c.line };
  const status = day.fillStatus as DiaryFillStatus;
  if (status === "COMPLETE") {
    return { bg: c.tealSoft, fg: c.tealDark, border: day.late ? c.red : c.teal };
  }
  if (status === "PARTIAL") {
    return { bg: c.amberSoft, fg: c.amberDark, border: day.late ? c.red : c.amber };
  }
  return { bg: c.redSoft, fg: c.red, border: c.red };
}

function StatusDot({ kind }: { kind: FillKind }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const style = fillStatusStyleFor(colors)[kind];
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

export default function HistoryScreen() {
  const { colors, softTone } = useTheme();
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
    queryKey: ["diary-history", patientId, tab, outcomeFilter],
    queryFn: () =>
      getDiaryHistory(patientId!, {
        from: calendarQuery.data?.patientSince,
        outcomeCode: outcomeFilter,
      }),
    enabled: !!patientId && (tab === "geral" || tab === "crises" || tab === "intercorrencias"),
  });

  const medsHistoryQuery = useQuery({
    queryKey: ["diary-history", patientId, "MEDICATION_*"],
    queryFn: async () => {
      const [adhoc, outcome, change] = await Promise.all([
        getDiaryHistory(patientId!, { outcomeCode: "MEDICATION_ADHOC" }),
        getDiaryHistory(patientId!, { outcomeCode: "MEDICATION_OUTCOME" }),
        getDiaryHistory(patientId!, { outcomeCode: "MEDICATION_CHANGE" }),
      ]);
      return {
        items: [...adhoc.items, ...outcome.items, ...change.items].sort((a, b) =>
          (b.savedAt ?? b.periodStart).localeCompare(a.savedAt ?? a.periodStart),
        ),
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
    queryFn: () => listAdministrations(patientId!, patientSince, today),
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
      tab === "meds" ? (medsHistoryQuery.data?.items ?? []) : (historyQuery.data?.items ?? []);
    const all = source.map((i) => {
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
  }, [historyQuery.data, medsHistoryQuery.data, q, tab, fillStyles]);

  const monthShort = focus
    .toLocaleDateString("pt-BR", { month: "short" })
    .replace(".", "")
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
            <Text style={styles.title}>Histórico</Text>
          </View>
          <Pressable
            style={styles.dateBadge}
            onPress={() => {
              setCursor({ year: focus.getFullYear(), month: focus.getMonth() });
              setCalOpen(true);
            }}
            accessibilityLabel="Abrir calendário"
            accessibilityRole="button"
          >
            <Text style={styles.dateDay}>{focus.getDate()}</Text>
            <Text style={styles.dateMonth}>{monthShort}</Text>
          </Pressable>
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

            {tab === "meds" ? (
              <Pressable
                style={styles.medCta}
                onPress={() => router.push({ pathname: "/(app)/medication-admin" })}
              >
                <Pill size={18} color={colors.primary} />
                <Text style={styles.medCtaText}>Registrar medicação prescrita ou avulsa</Text>
              </Pressable>
            ) : null}

            {historyRows.map((e) => {
              const tone = toneForOutcome(e.uiColor, e.outcomeCode, softTone);
              return (
                <Pressable
                  key={e.id}
                  style={[styles.card, { backgroundColor: tone.bg, borderColor: `${tone.fg}44` }]}
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/day",
                      params: { date: e.periodStart },
                    })
                  }
                >
                  <StatusDot kind={e.kind} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: tone.fg }]}>{e.title}</Text>
                    <Text style={styles.cardBody}>
                      {[e.cadence, e.statusLabel, e.late ? "com atraso" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                    {e.savedAt ? <Text style={styles.cardMeta}>{e.savedAt}</Text> : null}
                  </View>
                </Pressable>
              );
            })}

            {tab === "meds"
              ? (adminsQuery.data ?? []).map((a) => (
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
              <Text style={styles.empty}>Carregando registros…</Text>
            ) : (tab === "meds" ? medsHistoryQuery : historyQuery).isError ? (
              <Text style={styles.empty}>
                Não foi possível carregar o histórico. Confira se o servidor está atualizado.
              </Text>
            ) : !historyRows.length && !(tab === "meds" && adminsQuery.data?.length) ? (
              <Text style={styles.empty}>
                {tab === "geral"
                  ? "Ainda não há registros salvos neste período."
                  : tab === "crises"
                    ? "Nenhuma crise registrada ainda."
                    : tab === "intercorrencias"
                      ? "Nenhuma intercorrência registrada ainda."
                      : "Nenhuma medicação registrada ainda."}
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
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: colors.tealSoft, borderColor: colors.teal },
                  ]}
                />
                <Text style={styles.legendText}>Tudo</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: colors.amberSoft, borderColor: colors.amber },
                  ]}
                />
                <Text style={styles.legendText}>Parcial</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: colors.redSoft, borderColor: colors.red },
                  ]}
                />
                <Text style={styles.legendText}>Sem registro</Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: colors.card, borderColor: colors.red },
                  ]}
                />
                <Text style={styles.legendText}>Com atraso</Text>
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
                const tone = disabled
                  ? { bg: colors.soft, fg: colors.mutedSoft, border: "transparent" }
                  : dayCellStyle(day, colors);
                const selected = cell.iso === focusDate;
                return (
                  <Pressable
                    key={cell.iso}
                    disabled={disabled}
                    style={[
                      styles.dayCell,
                      styles.dayBtn,
                      { backgroundColor: tone.bg, borderColor: tone.border },
                      (cell.iso === today || selected) && styles.dayToday,
                    ]}
                    onPress={() => {
                      setFocusDate(cell.iso!);
                      setCalOpen(false);
                      router.push({ pathname: "/(app)/day", params: { date: cell.iso! } });
                    }}
                  >
                    <Text style={[styles.dayNum, { color: tone.fg }]}>{cell.dayNum}</Text>
                    {day?.late && !disabled ? <View style={styles.lateMark} /> : null}
                  </Pressable>
                );
              })}
            </View>
            {calendarQuery.isLoading ? (
              <Text style={styles.calHint}>Carregando…</Text>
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
  scroll: { padding: space.lg, paddingBottom: 32, paddingTop: 8 },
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
  dateBadge: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 56,
    paddingHorizontal: 4,
  },
  dateDay: {
    fontSize: 32,
    fontWeight: "800",
    color: c.primary,
    letterSpacing: -1,
    lineHeight: 34,
  },
  dateMonth: {
    fontSize: 11,
    fontWeight: "700",
    color: c.primaryDark,
    letterSpacing: 0.6,
    lineHeight: 14,
  },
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
  legendDot: { width: 12, height: 12, borderRadius: 4, borderWidth: 1.5 },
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
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  dayToday: { borderWidth: 2, borderColor: c.primary },
  dayNum: { fontSize: 12, fontWeight: "700" },
  lateMark: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: c.red,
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
    backgroundColor: c.soft,
  },
  statusDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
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

