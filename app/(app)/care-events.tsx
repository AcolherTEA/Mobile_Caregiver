import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  createCareEvent,
  deleteCareEvent,
  listCareEventOccurrences,
  listCareEvents,
  upsertCareEventOccurrence,
  type CareEventOccurrenceStatus,
  type CareEventRecurrence,
  type CareEventType,
} from "../../src/api/careEvents";
import { useToast } from "../../src/components/Toast";
import { Button, Field, OptionSelect, PageHeading } from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const TYPE_OPTIONS: Array<{ value: CareEventType; label: string }> = [
  { value: "THERAPY", label: "Terapia" },
  { value: "PHYSIO", label: "Fisioterapia" },
  { value: "OTHER", label: "Outro" },
];

const RECUR_OPTIONS: Array<{ value: CareEventRecurrence; label: string }> = [
  { value: "NONE", label: "Avulso (uma vez)" },
  { value: "WEEKDAYS", label: "Dias da semana" },
  { value: "EVERY_N_DAYS", label: "A cada N dias" },
];

const WEEKDAY_OPTIONS = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
  { value: 7, label: "Dom" },
];

function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function CareEventsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toast = useToast();
  const queryClient = useQueryClient();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const today = localDate();
  const to = addDays(today, 14);

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<CareEventType>("THERAPY");
  const [recurrence, setRecurrence] = useState<CareEventRecurrence>("WEEKDAYS");
  const [dueTime, setDueTime] = useState("14:00");
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [intervalDays, setIntervalDays] = useState("7");
  const [notes, setNotes] = useState("");

  const eventsQuery = useQuery({
    queryKey: ["care-events", patientId],
    queryFn: () => listCareEvents(patientId!),
    enabled: !!patientId,
  });
  const occQuery = useQuery({
    queryKey: ["care-event-occurrences", patientId, today, to],
    queryFn: () => listCareEventOccurrences(patientId!, today, to),
    enabled: !!patientId,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!patientId) throw new Error("Sem paciente");
      if (!title.trim()) throw new Error("Informe o título");
      if (!/^\d{2}:\d{2}$/.test(dueTime.trim())) throw new Error("Horário inválido (HH:MM)");
      const startAt = new Date(`${today}T${dueTime.trim()}:00`).toISOString();
      return createCareEvent(patientId, {
        title: title.trim(),
        eventType,
        notes: notes.trim() || undefined,
        startAt,
        dueTime: dueTime.trim(),
        recurrence,
        weekdays: recurrence === "WEEKDAYS" ? weekdays : undefined,
        intervalDays: recurrence === "EVERY_N_DAYS" ? Number(intervalDays) : undefined,
        active: true,
      });
    },
    onSuccess: async () => {
      setTitle("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["care-events", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["care-event-occurrences", patientId] });
      toast.success("Evento criado.");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  const markOccurrence = (
    eventId: string,
    scheduledAt: string,
    status: CareEventOccurrenceStatus,
  ) => {
    if (!patientId) return;
    void upsertCareEventOccurrence(patientId, eventId, scheduledAt, { status })
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: ["care-event-occurrences", patientId] });
        toast.success(status === "ATTENDED" ? "Comparecimento registrado." : "Falta registrada.");
      })
      .catch((err) => toast.error(authErrorMessage(err)));
  };

  const toggleWeekday = (d: number) => {
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Eventos da agenda" onBack={() => router.back()} />
        <Text style={styles.hint}>Escolha uma criança primeiro.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Eventos da agenda"
          subtitle="Terapias, fisioterapia e outros — com presença"
          onBack={() => router.back()}
        />

        <Text style={styles.section}>Novo evento</Text>
        <Field label="Título *" value={title} onChangeText={setTitle} placeholder="Ex.: ABA" />
        <OptionSelect label="Tipo" value={eventType} options={TYPE_OPTIONS} onChange={setEventType} />
        <OptionSelect
          label="Recorrência"
          value={recurrence}
          options={RECUR_OPTIONS}
          onChange={setRecurrence}
        />
        <Field label="Horário" value={dueTime} onChangeText={setDueTime} placeholder="14:00" />
        {recurrence === "WEEKDAYS" ? (
          <View style={styles.weekRow}>
            {WEEKDAY_OPTIONS.map((d) => {
              const on = weekdays.includes(d.value);
              return (
                <Pressable
                  key={d.value}
                  onPress={() => toggleWeekday(d.value)}
                  style={[styles.dayChip, on && styles.dayChipOn]}
                >
                  <Text style={[styles.dayChipText, on && styles.dayChipTextOn]}>{d.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {recurrence === "EVERY_N_DAYS" ? (
          <Field
            label="A cada quantos dias"
            value={intervalDays}
            onChangeText={setIntervalDays}
            keyboardType="number-pad"
          />
        ) : null}
        <Field label="Observações" value={notes} onChangeText={setNotes} />
        <Button
          label={createMutation.isPending ? "Salvando…" : "Salvar evento"}
          onPress={() => createMutation.mutate()}
          disabled={createMutation.isPending}
        />

        <Text style={styles.section}>Próximos 14 dias</Text>
        {(occQuery.data ?? []).length === 0 ? (
          <Text style={styles.hint}>Nenhum evento neste período.</Text>
        ) : (
          (occQuery.data ?? []).map((o) => (
            <View key={`${o.eventId}-${o.scheduledAt}`} style={styles.card}>
              <Text style={styles.cardTitle}>{o.title}</Text>
              <Text style={styles.cardMeta}>
                {new Date(o.effectiveAt).toLocaleString("pt-BR", {
                  weekday: "short",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
                · {o.status}
              </Text>
              {o.observation ? <Text style={styles.cardMeta}>{o.observation}</Text> : null}
              <View style={styles.rowActions}>
                <Pressable onPress={() => markOccurrence(o.eventId, o.scheduledAt, "ATTENDED")}>
                  <Text style={styles.link}>Compareceu</Text>
                </Pressable>
                <Pressable onPress={() => markOccurrence(o.eventId, o.scheduledAt, "MISSED")}>
                  <Text style={styles.link}>Faltou</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}

        <Text style={styles.section}>Séries cadastradas</Text>
        {(eventsQuery.data ?? []).map((e) => (
          <View key={e.id} style={styles.card}>
            <Text style={styles.cardTitle}>{e.title}</Text>
            <Text style={styles.cardMeta}>
              {e.eventType} · {e.recurrence}
              {e.dueTime ? ` · ${e.dueTime.slice(0, 5)}` : ""}
            </Text>
            <Pressable
              onPress={() =>
                Alert.alert("Remover evento", e.title, [
                  { text: "Cancelar", style: "cancel" },
                  {
                    text: "Remover",
                    style: "destructive",
                    onPress: () => {
                      void deleteCareEvent(patientId, e.id)
                        .then(async () => {
                          await queryClient.invalidateQueries({ queryKey: ["care-events", patientId] });
                          await queryClient.invalidateQueries({
                            queryKey: ["care-event-occurrences", patientId],
                          });
                          toast.success("Evento removido.");
                        })
                        .catch((err) => toast.error(authErrorMessage(err)));
                    },
                  },
                ])
              }
            >
              <Text style={[styles.link, { color: colors.danger }]}>Apagar</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { padding: space.lg, paddingBottom: 48, gap: 6 },
    section: {
      marginTop: 18,
      marginBottom: 6,
      fontWeight: "700",
      color: c.textStrong,
      fontSize: 15,
    },
    hint: { color: c.muted, marginVertical: 8 },
    weekRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 },
    dayChip: {
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    dayChipOn: { backgroundColor: c.primarySoft, borderColor: c.primary },
    dayChipText: { color: c.text, fontWeight: "600", fontSize: 12 },
    dayChipTextOn: { color: c.primary },
    card: {
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 12,
      padding: 12,
      marginBottom: 8,
      backgroundColor: c.card,
      gap: 4,
    },
    cardTitle: { fontWeight: "700", color: c.textStrong },
    cardMeta: { color: c.muted, fontSize: 13 },
    rowActions: { flexDirection: "row", gap: 16, marginTop: 6 },
    link: { color: c.primary, fontWeight: "700" },
  });
}
