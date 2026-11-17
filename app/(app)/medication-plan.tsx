import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  createMedication,
  deleteMedication,
  listMedications,
  updateMedication,
} from "../../src/api/medications";
import type { MedicationScheduleMode } from "../../src/api/types";
import { useToast } from "../../src/components/Toast";
import { Button, Field, OptionSelect, PageHeading } from "../../src/components/ui";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const MODE_OPTIONS: Array<{ value: MedicationScheduleMode; label: string }> = [
  { value: "FIXED_TIMES", label: "Horários fixos" },
  { value: "EVERY_N_HOURS", label: "A cada N horas" },
  { value: "TIMES_PER_DAY", label: "Vezes ao dia" },
];

function normalizeTime(raw: string) {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function parseTimes(csv: string): string[] {
  return csv
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      if (/^\d{1,2}:\d{2}$/.test(t)) {
        const [h, m] = t.split(":");
        return `${h.padStart(2, "0")}:${m}`;
      }
      return t;
    });
}

export default function MedicationPlanScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toast = useToast();
  const queryClient = useQueryClient();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const { medicationId } = useLocalSearchParams<{ medicationId?: string }>();
  const editing = typeof medicationId === "string" && medicationId.length > 0;

  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });

  const existing = useMemo(
    () => (medsQuery.data ?? []).find((m) => m.id === medicationId),
    [medsQuery.data, medicationId],
  );

  const [name, setName] = useState("");
  const [dose, setDose] = useState("");
  const [notes, setNotes] = useState("");
  const [active, setActive] = useState(true);
  const [scheduleMode, setScheduleMode] = useState<MedicationScheduleMode>("FIXED_TIMES");
  const [timesCsv, setTimesCsv] = useState("08:00, 20:00");
  const [intervalHours, setIntervalHours] = useState("8");
  const [anchorTime, setAnchorTime] = useState("08:00");
  const [timesPerDay, setTimesPerDay] = useState("2");

  useEffect(() => {
    if (!existing) return;
    setName(existing.name ?? "");
    setDose(existing.dose ?? "");
    setNotes(existing.notes ?? "");
    setActive(existing.active !== false);
    setScheduleMode(existing.scheduleMode ?? "FIXED_TIMES");
    const times = (existing.times?.length ? existing.times : existing.schedule?.map((s) => s.dueTime || s.time).filter(Boolean)) as string[];
    if (times?.length) setTimesCsv(times.join(", "));
    if (existing.intervalHours != null) setIntervalHours(String(existing.intervalHours));
    if (existing.anchorTime) setAnchorTime(existing.anchorTime.slice(0, 5));
    if (existing.timesPerDay != null) setTimesPerDay(String(existing.timesPerDay));
  }, [existing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      if (name.trim().length < 1) throw new Error("Informe o nome da medicação.");
      const body: Parameters<typeof createMedication>[1] = {
        name: name.trim(),
        dose: dose.trim() || undefined,
        notes: notes.trim() || undefined,
        active,
        courseType: "CONTINUOUS",
        scheduleMode,
      };
      if (scheduleMode === "FIXED_TIMES") {
        const times = parseTimes(timesCsv);
        if (!times.length) throw new Error("Informe ao menos um horário (ex.: 08:00, 20:00).");
        body.times = times;
      } else if (scheduleMode === "EVERY_N_HOURS") {
        const hours = Number(intervalHours);
        if (!Number.isFinite(hours) || hours < 1) throw new Error("Intervalo em horas inválido.");
        body.intervalHours = hours;
        body.anchorTime = normalizeTime(anchorTime);
        if (!/^\d{2}:\d{2}$/.test(body.anchorTime)) {
          throw new Error("Horário âncora inválido (use HH:MM).");
        }
      } else if (scheduleMode === "TIMES_PER_DAY") {
        const n = Number(timesPerDay);
        if (!Number.isFinite(n) || n < 1 || n > 12) throw new Error("Vezes ao dia inválido (1–12).");
        body.timesPerDay = n;
      }
      if (editing) {
        return updateMedication(patientId, medicationId!, body);
      }
      return createMedication(patientId, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      toast.success(editing ? "Plano atualizado." : "Medicação adicionada.");
      router.back();
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!patientId || !medicationId) throw new Error("Sem medicação");
      return deleteMedication(patientId, medicationId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      toast.success("Medicação removida do plano.");
      router.back();
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Plano de medicação" onBack={() => router.back()} />
        <Text style={styles.hint}>Escolha uma criança primeiro.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title={editing ? "Editar medicação" : "Nova medicação"}
          subtitle="Alterações ficam registradas para o médico ver."
          onBack={() => router.back()}
        />

        <Field label="Nome *" value={name} onChangeText={setName} placeholder="Ex.: Risperidona" />
        <Field label="Dose padrão" value={dose} onChangeText={setDose} placeholder="Ex.: 1 ml" />
        <Field label="Observações" value={notes} onChangeText={setNotes} />

        <OptionSelect
          label="Esquema"
          value={scheduleMode}
          options={MODE_OPTIONS}
          onChange={setScheduleMode}
        />

        {scheduleMode === "FIXED_TIMES" ? (
          <Field
            label="Horários (separados por vírgula)"
            value={timesCsv}
            onChangeText={setTimesCsv}
            placeholder="08:00, 20:00"
          />
        ) : null}
        {scheduleMode === "EVERY_N_HOURS" ? (
          <>
            <Field
              label="A cada quantas horas"
              value={intervalHours}
              onChangeText={setIntervalHours}
              keyboardType="number-pad"
            />
            <Field
              label="Horário âncora"
              value={anchorTime}
              onChangeText={(t) => setAnchorTime(normalizeTime(t))}
              placeholder="08:00"
              keyboardType="number-pad"
            />
          </>
        ) : null}
        {scheduleMode === "TIMES_PER_DAY" ? (
          <Field
            label="Vezes ao dia"
            value={timesPerDay}
            onChangeText={setTimesPerDay}
            keyboardType="number-pad"
          />
        ) : null}

        {editing ? (
          <OptionSelect
            label="Status"
            value={active ? "yes" : "no"}
            options={[
              { value: "yes", label: "Ativa (continuar)" },
              { value: "no", label: "Pausada / parar" },
            ]}
            onChange={(v) => setActive(v === "yes")}
          />
        ) : null}

        <View style={{ marginTop: 16, gap: 10 }}>
          <Button
            label={saveMutation.isPending ? "Salvando…" : "Salvar plano"}
            onPress={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
          />
          {editing ? (
            <Button
              label="Remover do plano"
              secondary
              onPress={() =>
                Alert.alert("Remover medicação", existing?.name ?? "Esta medicação", [
                  { text: "Cancelar", style: "cancel" },
                  {
                    text: "Remover",
                    style: "destructive",
                    onPress: () => deleteMutation.mutate(),
                  },
                ])
              }
              disabled={deleteMutation.isPending}
            />
          ) : null}
          {editing && active ? (
            <Pressable
              onPress={() => {
                setActive(false);
                toast.success("Marcado para pausar — toque em Salvar plano.");
              }}
            >
              <Text style={styles.link}>Marcar como pausada</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    scroll: { padding: space.lg, paddingBottom: 48, gap: 4 },
    hint: { color: colors.muted, padding: space.lg },
    link: { color: colors.primary, fontWeight: "600", textAlign: "center", marginTop: 4 },
  });
}
