import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  createCareReminder,
  createCareReminderType,
  deleteCareReminder,
  listCareReminders,
  listCareReminderTypes,
  updateCareReminder,
  type CareReminder,
} from "../../src/api/careReminders";
import { listConsultations } from "../../src/api/consultations";
import {
  createMedication,
  deleteMedication,
  listMedications,
  updateMedication,
  type SaveMedicationBody,
} from "../../src/api/medications";
import type {
  DoseUnit,
  Medication,
  MedicationScheduleMode,
  PeriodOfDay,
} from "../../src/api/types";
import {
  Button,
  Card,
  ErrorText,
  Field,
  Loading,
  Muted,
  OptionSelect,
  PageHeading,
} from "../../src/components/ui";
import { syncLocalRemindersFromApi } from "../../src/lib/notifications";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function normalizeTime(value: string) {
  const t = value.length === 5 ? `${value}:00` : value;
  return t.slice(0, 8);
}

const DOSE_UNITS: Array<{ code: DoseUnit; label: string }> = [
  { code: "ML", label: "ml" },
  { code: "MG", label: "mg" },
  { code: "G", label: "g" },
  { code: "MCG", label: "mcg" },
  { code: "DROP", label: "gotas" },
  { code: "CAPSULE", label: "cápsulas" },
  { code: "TABLET", label: "comprimidos" },
  { code: "SACHET", label: "sachês" },
  { code: "IU", label: "UI" },
  { code: "PUFF", label: "jatos" },
  { code: "OTHER", label: "outra" },
];

function unitLabel(code?: DoseUnit | null) {
  return DOSE_UNITS.find((u) => u.code === code)?.label ?? "";
}

function parseDose(dose?: string | null, unit?: DoseUnit | null) {
  if (!dose) return { amount: "", unit: unit ?? ("ML" as DoseUnit) };
  const known = DOSE_UNITS.map((u) => u.label).join("|");
  const re = new RegExp(`^(.*?)\\s*(${known})\\s*$`, "i");
  const m = dose.trim().match(re);
  if (m) {
    const found = DOSE_UNITS.find((u) => u.label.toLowerCase() === m[2].toLowerCase());
    return { amount: m[1].trim(), unit: unit ?? found?.code ?? ("OTHER" as DoseUnit) };
  }
  return { amount: dose.trim(), unit: unit ?? ("ML" as DoseUnit) };
}

function slotTime(s: { time?: string; dueTime?: string }) {
  return (s.dueTime ?? s.time ?? "").slice(0, 5);
}

function modeLabel(mode?: MedicationScheduleMode | null) {
  switch (mode) {
    case "EVERY_N_HOURS":
      return "De X em X horas";
    case "TIMES_PER_DAY":
      return "X vezes ao dia";
    case "PERIODS_OF_DAY":
      return "Manhã / tarde / noite";
    default:
      return "Horários fixos";
  }
}

const PERIOD_OPTIONS: Array<{ code: PeriodOfDay; label: string }> = [
  { code: "MORNING", label: "Manhã" },
  { code: "AFTERNOON", label: "Tarde" },
  { code: "EVENING", label: "Entardecer" },
  { code: "NIGHT", label: "Noite" },
];

export default function RemindersScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [typeId, setTypeId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [doseAmount, setDoseAmount] = useState("");
  const [doseUnit, setDoseUnit] = useState<DoseUnit>("ML");
  const [time, setTime] = useState("08:00");
  const [extraTimes, setExtraTimes] = useState("");
  const [scheduleMode, setScheduleMode] = useState<MedicationScheduleMode>("EVERY_N_HOURS");
  const [intervalHours, setIntervalHours] = useState("8");
  const [timesPerDay, setTimesPerDay] = useState("2");
  const [periods, setPeriods] = useState<PeriodOfDay[]>(["MORNING", "NIGHT"]);
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [editingReminder, setEditingReminder] = useState<CareReminder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const typesQuery = useQuery({ queryKey: ["care-reminder-types"], queryFn: listCareReminderTypes });
  const remindersQuery = useQuery({
    queryKey: ["care-reminders", patientId],
    queryFn: () => listCareReminders(patientId!),
    enabled: !!patientId,
  });
  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });
  const consultationsQuery = useQuery({
    queryKey: ["consultations", patientId],
    queryFn: () => listConsultations(patientId!),
    enabled: !!patientId,
  });

  const types = typesQuery.data ?? [];
  const upcomingConsultations = useMemo(() => {
    const now = Date.now();
    return (consultationsQuery.data ?? [])
      .filter(
        (c) =>
          (c.status === "SCHEDULED" || c.status === "IN_PROGRESS") &&
          (!c.scheduledAt || new Date(c.scheduledAt).getTime() >= now - 24 * 60 * 60 * 1000),
      )
      .sort((a, b) => {
        const ta = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0;
        const tb = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0;
        return ta - tb;
      });
  }, [consultationsQuery.data]);
  const selectedType = useMemo(
    () => types.find((t) => t.id === typeId) ?? types[0],
    [types, typeId],
  );
  const isMedication = selectedType?.code === "MEDICATION";

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["care-reminders", patientId] });
    await queryClient.invalidateQueries({ queryKey: ["care-reminder-types"] });
    await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
    await queryClient.invalidateQueries({ queryKey: ["administrations", patientId] });
  };

  const resetForm = () => {
    setEditingMed(null);
    setEditingReminder(null);
    setTitle("");
    setNotes("");
    setDoseAmount("");
    setDoseUnit("ML");
    setTime("08:00");
    setExtraTimes("");
    setScheduleMode("EVERY_N_HOURS");
    setIntervalHours("8");
    setTimesPerDay("2");
    setPeriods(["MORNING", "NIGHT"]);
    setError(null);
  };

  const buildMedBody = (): SaveMedicationBody => {
    const anchor = normalizeTime(time);
    const fixedExtras = extraTimes
      .split(/[,;\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map(normalizeTime);
    const amount = doseAmount.trim();
    const dose =
      amount && doseUnit !== "OTHER"
        ? `${amount} ${unitLabel(doseUnit)}`
        : amount || undefined;
    const base: SaveMedicationBody = {
      name: title.trim(),
      dose,
      doseUnit: amount ? doseUnit : null,
      scheduleMode,
      anchorTime: anchor,
      active: editingMed?.active ?? true,
    };
    if (scheduleMode === "EVERY_N_HOURS") {
      return { ...base, intervalHours: Number(intervalHours) || 8, times: [anchor] };
    }
    if (scheduleMode === "TIMES_PER_DAY") {
      const n = Number(timesPerDay) || 2;
      const times = fixedExtras.length === n ? fixedExtras : [anchor, ...fixedExtras].slice(0, n);
      return { ...base, timesPerDay: n, times: times.length ? times : [anchor] };
    }
    if (scheduleMode === "PERIODS_OF_DAY") {
      return { ...base, periods, times: fixedExtras.length ? fixedExtras : [anchor] };
    }
    const times = [anchor, ...fixedExtras.filter((t) => t !== anchor)];
    return { ...base, scheduleMode: "FIXED_TIMES", times };
  };

  const createTypeMutation = useMutation({
    mutationFn: () =>
      createCareReminderType({
        code: customCode.trim().toUpperCase().replace(/\s+/g, "_"),
        name: customName.trim(),
      }),
    onSuccess: async (t) => {
      setCustomCode("");
      setCustomName("");
      await invalidate();
      setTypeId(t.id);
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const saveMedMutation = useMutation({
    mutationFn: async () => {
      const body = buildMedBody();
      if (editingMed) return updateMedication(patientId!, editingMed.id, body);
      return createMedication(patientId!, body);
    },
    onSuccess: async () => {
      resetForm();
      await invalidate();
      void syncLocalRemindersFromApi();
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const saveReminderMutation = useMutation({
    mutationFn: async () => {
      const body = {
        typeId: selectedType!.id,
        title: title.trim(),
        notes: notes.trim() || null,
        dueTime: normalizeTime(time).slice(0, 8),
        active: true,
      };
      if (editingReminder) {
        return updateCareReminder(patientId!, editingReminder.id, body);
      }
      return createCareReminder(patientId!, body);
    },
    onSuccess: async () => {
      resetForm();
      await invalidate();
      void syncLocalRemindersFromApi();
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const loadMedForEdit = (med: Medication) => {
    setEditingReminder(null);
    setEditingMed(med);
    setTypeId(types.find((t) => t.code === "MEDICATION")?.id ?? null);
    setTitle(med.name);
    const parsed = parseDose(med.dose, med.doseUnit);
    setDoseAmount(parsed.amount);
    setDoseUnit(parsed.unit);
    setScheduleMode(med.scheduleMode ?? "FIXED_TIMES");
    setIntervalHours(String(med.intervalHours ?? 8));
    setTimesPerDay(String(med.timesPerDay ?? 2));
    setPeriods(med.periods?.length ? med.periods : ["MORNING", "NIGHT"]);
    const first =
      med.anchorTime?.slice(0, 5) ||
      slotTime(med.schedule?.[0] ?? {}) ||
      med.times?.[0]?.slice(0, 5) ||
      "08:00";
    setTime(first);
    const rest = (med.times ?? [])
      .map((t) => t.slice(0, 5))
      .filter((t) => t !== first)
      .join(", ");
    setExtraTimes(rest);
  };

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safeEmpty} edges={["top", "left", "right"]}>
        <Muted>Selecione uma criança.</Muted>
        <Button label="Crianças" onPress={() => router.push("/(app)/children")} />
      </SafeAreaView>
    );
  }
  if (typesQuery.isLoading || medsQuery.isLoading || remindersQuery.isLoading) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Lembretes"
          subtitle="Medicação prescrita com frequência tipada · demais em care-reminders"
          onBack={() => router.back()}
        />
        <ErrorText>{error}</ErrorText>

        {upcomingConsultations.length > 0 ? (
          <>
            <Text style={styles.section}>Consultas médicas</Text>
            {upcomingConsultations.map((c) => (
              <Card key={c.id} style={{ gap: 6 }}>
                <Text style={styles.typeTag}>
                  {c.status === "IN_PROGRESS" ? "Em andamento" : "Agendada"}
                </Text>
                <Text style={styles.name}>{c.title?.trim() || "Consulta médica"}</Text>
                <Text style={styles.meta}>
                  {c.scheduledAt
                    ? new Date(c.scheduledAt).toLocaleString("pt-BR", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : "—"}
                  {c.physicianName ? ` · Dr(a). ${c.physicianName}` : ""}
                </Text>
                {c.careSite ? (
                  <Text style={styles.meta}>
                    Local:{" "}
                    {[
                      c.careSite.organizationName,
                      c.careSite.name,
                      c.careSite.addressLine,
                      [c.careSite.city, c.careSite.state].filter(Boolean).join("/"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                ) : null}
                {c.recommendations ? (
                  <Text style={styles.meta}>Orientações: {c.recommendations}</Text>
                ) : null}
              </Card>
            ))}
          </>
        ) : null}

        {(medsQuery.data ?? []).map((med) => (
          <Card key={med.id} style={{ gap: 8 }}>
            <Text style={styles.typeTag}>Medicação · {modeLabel(med.scheduleMode)}</Text>
            <Text style={styles.name}>
              {med.name}
              {med.dose ? ` · ${med.dose}` : ""}
            </Text>
            <Text style={styles.meta}>
              {med.scheduleMode === "EVERY_N_HOURS"
                ? `A cada ${med.intervalHours ?? "?"}h · âncora ${med.anchorTime?.slice(0, 5) ?? "—"}`
                : null}
              {med.scheduleMode === "TIMES_PER_DAY"
                ? `${med.timesPerDay ?? "?"}×/dia`
                : null}
              {med.scheduleMode !== "EVERY_N_HOURS" ? (
                <>
                  {med.scheduleMode === "TIMES_PER_DAY" ? " · " : ""}
                  Horários:{" "}
                  {(med.schedule ?? []).map((s) => slotTime(s)).filter(Boolean).join(", ") ||
                    (med.times ?? []).map((t) => t.slice(0, 5)).join(", ") ||
                    "—"}
                </>
              ) : null}
              {med.nextDueAt
                ? ` · próxima: ${new Date(med.nextDueAt).toLocaleString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                  })}`
                : null}
            </Text>
            <View style={styles.row}>
              <Button
                label="Registrar dose"
                onPress={() =>
                  router.push({
                    pathname: "/(app)/medication-admin",
                    params: { medicationId: med.id },
                  })
                }
              />
              <Button label="Editar" secondary onPress={() => loadMedForEdit(med)} />
              <Button
                label="Apagar"
                secondary
                onPress={() =>
                  Alert.alert("Remover", med.name, [
                    { text: "Cancelar", style: "cancel" },
                    {
                      text: "Remover",
                      style: "destructive",
                      onPress: async () => {
                        await deleteMedication(patientId, med.id);
                        await invalidate();
                        void syncLocalRemindersFromApi();
                      },
                    },
                  ])
                }
              />
            </View>
          </Card>
        ))}

        {(remindersQuery.data ?? [])
          .filter((r) => r.typeCode !== "MEDICATION")
          .map((item) => (
            <Card key={item.id} style={{ gap: 8 }}>
              <Text style={styles.typeTag}>{item.typeName}</Text>
              <Text style={styles.name}>{item.title}</Text>
              <Text style={styles.meta}>
                {String(item.dueTime).slice(0, 5)}
                {item.notes ? ` · ${item.notes}` : ""}
              </Text>
              <View style={styles.row}>
                <Button
                  label="Editar"
                  secondary
                  onPress={() => {
                    setEditingMed(null);
                    setEditingReminder(item);
                    setTypeId(item.typeId);
                    setTitle(item.title);
                    setNotes(item.notes ?? "");
                    setTime(String(item.dueTime).slice(0, 5));
                  }}
                />
                <Button
                  label="Apagar"
                  secondary
                  onPress={() =>
                    Alert.alert("Remover", item.title, [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Remover",
                        style: "destructive",
                        onPress: async () => {
                          await deleteCareReminder(patientId, item.id);
                          await invalidate();
                          void syncLocalRemindersFromApi();
                        },
                      },
                    ])
                  }
                />
              </View>
            </Card>
          ))}

        <Text style={styles.section}>
          {editingMed || editingReminder ? "Editar" : "Novo lembrete"}
        </Text>
        <OptionSelect
          label="Tipo"
          placeholder="Escolher tipo…"
          value={(typeId ?? types[0]?.id) as string | undefined}
          options={types.map((t) => ({ value: t.id, label: t.name, hint: t.code }))}
          onChange={(id) => setTypeId(id)}
        />

        <Field
          label="Novo tipo (por conta)"
          value={customName}
          onChangeText={setCustomName}
          placeholder="Ex.: Fisioterapia"
        />
        <Field
          label="Código do tipo (A-Z_)"
          value={customCode}
          onChangeText={setCustomCode}
          autoCapitalize="characters"
          placeholder="FISIOTERAPIA"
        />
        <Button
          label="Adicionar tipo"
          secondary
          onPress={() => createTypeMutation.mutate()}
          disabled={!customName.trim() || !customCode.trim()}
        />

        <Field
          label={isMedication ? "Nome" : "Título"}
          value={title}
          onChangeText={setTitle}
        />
        {isMedication ? (
          <>
            <Field
              label="Quantidade da dose"
              value={doseAmount}
              onChangeText={setDoseAmount}
              placeholder="Ex.: 15"
              keyboardType="decimal-pad"
            />
            <OptionSelect
              label="Unidade"
              placeholder="Escolher unidade…"
              value={doseUnit}
              options={DOSE_UNITS.map((u) => ({ value: u.code, label: u.label }))}
              onChange={setDoseUnit}
            />
            <OptionSelect
              label="Frequência"
              placeholder="Como tomar…"
              value={scheduleMode}
              options={[
                {
                  value: "EVERY_N_HOURS",
                  label: "De X em X horas",
                  hint: "Próximo alerta a partir da dose real",
                },
                {
                  value: "TIMES_PER_DAY",
                  label: "X vezes ao dia",
                  hint: "Horários fixos no dia",
                },
                {
                  value: "PERIODS_OF_DAY",
                  label: "Manhã / tarde / noite",
                  hint: "Por período do dia",
                },
                {
                  value: "FIXED_TIMES",
                  label: "Horários fixos",
                  hint: "Você escolhe cada horário",
                },
              ]}
              onChange={setScheduleMode}
            />

            <Field
              label={
                scheduleMode === "EVERY_N_HOURS"
                  ? "Horário da 1ª dose (HH:MM)"
                  : scheduleMode === "TIMES_PER_DAY"
                    ? "Horário da 1ª dose (HH:MM)"
                    : "Horário (HH:MM)"
              }
              value={time}
              onChangeText={setTime}
              autoCapitalize="none"
              placeholder="08:00"
            />

            {scheduleMode === "EVERY_N_HOURS" ? (
              <>
                <Field
                  label="Intervalo em horas"
                  value={intervalHours}
                  onChangeText={setIntervalHours}
                  keyboardType="number-pad"
                  placeholder="8"
                />
                <Muted>
                  Os alertas seguem a 1ª dose; depois cada lembrete conta a partir da hora em que a
                  dose anterior foi realmente dada.
                </Muted>
              </>
            ) : null}

            {scheduleMode === "TIMES_PER_DAY" ? (
              <>
                <Field
                  label="Quantas vezes por dia"
                  value={timesPerDay}
                  onChangeText={setTimesPerDay}
                  keyboardType="number-pad"
                  placeholder="2"
                />
                <Field
                  label="Horários extras (opcional, separados por vírgula)"
                  value={extraTimes}
                  onChangeText={setExtraTimes}
                  placeholder="20:00"
                  autoCapitalize="none"
                />
                <Muted>
                  Se não informar todos os horários, o app espalha as doses a partir da 1ª.
                </Muted>
              </>
            ) : null}

            {scheduleMode === "PERIODS_OF_DAY" ? (
              <>
                <OptionSelect
                  label="Períodos do dia"
                  placeholder="Escolher períodos…"
                  multiple
                  values={periods}
                  options={PERIOD_OPTIONS.map((p) => ({ value: p.code, label: p.label }))}
                  onChangeMany={setPeriods}
                />
                <Field
                  label="Horários concretos (opcional)"
                  value={extraTimes}
                  onChangeText={setExtraTimes}
                  placeholder="08:00, 20:00"
                  autoCapitalize="none"
                />
              </>
            ) : null}

            {scheduleMode === "FIXED_TIMES" ? (
              <Field
                label="Outros horários (vírgula)"
                value={extraTimes}
                onChangeText={setExtraTimes}
                placeholder="14:00, 20:00"
                autoCapitalize="none"
              />
            ) : null}
          </>
        ) : (
          <>
            <Field label="Observação" value={notes} onChangeText={setNotes} />
            <Field
              label="Horário (HH:MM)"
              value={time}
              onChangeText={setTime}
              autoCapitalize="none"
            />
          </>
        )}

        <Button
          label={
            saveMedMutation.isPending || saveReminderMutation.isPending
              ? "Salvando…"
              : isMedication
                ? "Salvar medicação"
                : "Salvar lembrete"
          }
          onPress={() => {
            if (!title.trim()) {
              setError("Informe um título.");
              return;
            }
            if (isMedication && scheduleMode === "PERIODS_OF_DAY" && !periods.length) {
              setError("Escolha ao menos um período do dia.");
              return;
            }
            if (isMedication) saveMedMutation.mutate();
            else saveReminderMutation.mutate();
          }}
          disabled={!title.trim()}
        />
        {editingMed || editingReminder ? (
          <Button label="Cancelar" secondary onPress={resetForm} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  safeEmpty: { flex: 1, padding: space.lg, gap: 12, backgroundColor: c.bg },
  screen: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: 40,
    gap: space.md,
  },
  name: { fontWeight: "700", color: c.text, fontSize: 16 },
  meta: { color: c.muted, fontSize: 12, lineHeight: 17 },
  typeTag: {
    fontSize: 10,
    fontWeight: "700",
    color: c.primary,
    textTransform: "uppercase",
  },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  section: { fontWeight: "800", color: c.primary, marginTop: 8, fontSize: 15 },
});
}

