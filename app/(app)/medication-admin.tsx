import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  createAdministration,
  listAdministrations,
  listMedications,
} from "../../src/api/medications";
import type { AdministrationStatus, Medication } from "../../src/api/types";
import {
  Button,
  ErrorText,
  Field,
  Loading,
  Muted,
  OptionSelect,
  PageHeading,
  SoftPanel,
} from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import { syncLocalRemindersFromApi } from "../../src/lib/notifications";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type Mode = "prescribed" | "adhoc";

type Slot = {
  key: string;
  medication: Medication;
  timeId?: string;
  timeLabel: string;
  plannedAtIso: string;
};

function statusLabel(status: AdministrationStatus) {
  switch (status) {
    case "AS_PLANNED":
      return "Conforme a prescrição";
    case "DIFFERENT":
      return "Não seguiu a prescrição";
    case "SKIPPED":
      return "Pulou esta administração";
    case "ADHOC":
      return "Avulsa";
    default:
      return status;
  }
}

/** Instante no fuso do servidor (America/Fortaleza, UTC−3) — evita dia errado no histórico. */
function combineDateAndTime(dateIso: string, timeHHmm: string) {
  const hhmm = (timeHHmm || "12:00").slice(0, 5);
  const safe = /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : "12:00";
  return `${dateIso}T${safe}:00-03:00`;
}

export default function MedicationAdminScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const {
    date: dateParam,
    medicationId,
    medicationTimeId,
    patientId: patientParam,
  } = useLocalSearchParams<{
    date?: string;
    medicationId?: string;
    medicationTimeId?: string;
    patientId?: string;
  }>();
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = (typeof patientParam === "string" ? patientParam : null) || selectedId;
  useEffect(() => {
    if (patientId && patientId !== selectedId) setSelected(patientId);
  }, [patientId, selectedId, setSelected]);
  const queryClient = useQueryClient();
  const date = dateParam || localDate();

  const [mode, setMode] = useState<Mode>("prescribed");
  const [selectedKey, setSelectedKey] = useState<string | null>(
    medicationId && medicationTimeId ? `${medicationId}:${medicationTimeId}` : medicationId ?? null,
  );
  const [status, setStatus] = useState<AdministrationStatus>("AS_PLANNED");
  const [actualDose, setActualDose] = useState("");
  const [actualNotes, setActualNotes] = useState("");
  const [givenTime, setGivenTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  });
  const [onTime, setOnTime] = useState(true);
  const [adhocName, setAdhocName] = useState("");
  const [adhocDose, setAdhocDose] = useState("");
  const [error, setError] = useState<string | null>(null);

  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, date],
    queryFn: () => listAdministrations(patientId!, date, date),
    enabled: !!patientId,
  });

  const slots: Slot[] = useMemo(() => {
    const active = (medsQuery.data ?? []).filter((m) => m.active !== false);
    const out: Slot[] = [];
    for (const med of active) {
      // Intervalo adaptativo: um slot alinhado a nextDueAt (não slots fixos do dia).
      if (med.scheduleMode === "EVERY_N_HOURS") {
        const dueIso = med.nextDueAt ?? null;
        let timeLabel = `A cada ${med.intervalHours ?? "?"}h`;
        let plannedAtIso = combineDateAndTime(date, "12:00");
        if (dueIso) {
          plannedAtIso = dueIso;
          const localLabel = new Date(dueIso).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Fortaleza",
          });
          timeLabel = `Próxima · ${localLabel} (a cada ${med.intervalHours ?? "?"}h)`;
        }
        out.push({
          key: med.id,
          medication: med,
          timeLabel,
          plannedAtIso,
        });
        continue;
      }
      const schedule = med.schedule?.length
        ? med.schedule
        : (med.times ?? []).map((t, i) => ({ id: `legacy-${i}`, time: t, dueTime: t }));
      if (!schedule.length) {
        out.push({
          key: med.id,
          medication: med,
          timeLabel: "Sem horário fixo",
          plannedAtIso: combineDateAndTime(date, "12:00"),
        });
        continue;
      }
      for (const t of schedule) {
        const hhmm = (t.dueTime ?? t.time ?? "").slice(0, 5);
        out.push({
          key: `${med.id}:${t.id}`,
          medication: med,
          timeId: t.id.startsWith("legacy-") ? undefined : t.id,
          timeLabel: hhmm || t.time || "—",
          plannedAtIso: combineDateAndTime(date, hhmm || "12:00"),
        });
      }
    }
    return out;
  }, [medsQuery.data, date]);

  const selected = slots.find((s) => s.key === selectedKey) ?? slots[0] ?? null;

  const alreadyDone = useMemo(() => {
    if (!selected) return false;
    return (adminsQuery.data ?? []).some(
      (a) =>
        a.medicationId === selected.medication.id &&
        (selected.timeId ? a.plannedTimeId === selected.timeId : true),
    );
  }, [adminsQuery.data, selected]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      if (mode === "adhoc") {
        if (!adhocName.trim()) throw new Error("Informe o nome da medicação avulsa");
        return createAdministration(patientId, {
          administeredAt: combineDateAndTime(date, givenTime),
          status: "ADHOC",
          medicationName: adhocName.trim(),
          medicationDose: adhocDose.trim() || null,
          actualDose: actualDose.trim() || adhocDose.trim() || null,
          actualNotes: actualNotes.trim() || null,
          varianceFlags: onTime ? ["ON_TIME"] : ["LATE"],
        });
      }
      if (!selected) throw new Error("Escolha uma medicação prescrita");
      const flags: string[] = [];
      if (status === "DIFFERENT") flags.push("OFF_PRESCRIPTION");
      if (status !== "SKIPPED") flags.push(onTime ? "ON_TIME" : "LATE");
      if (actualDose.trim() && actualDose.trim() !== (selected.medication.dose ?? "").trim()) {
        flags.push("DOSE");
      }
      return createAdministration(patientId, {
        medicationId: selected.medication.id,
        plannedTimeId: selected.timeId ?? null,
        plannedAt: selected.plannedAtIso,
        administeredAt:
          status === "SKIPPED"
            ? selected.plannedAtIso
            : combineDateAndTime(date, givenTime),
        status,
        actualDose: status === "SKIPPED" ? null : actualDose.trim() || selected.medication.dose || null,
        actualNotes: actualNotes.trim() || null,
        varianceFlags: flags,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["administrations", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["week-summary", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary-history", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      void syncLocalRemindersFromApi();
      setError(null);
      if (router.canGoBack()) router.back();
      else router.replace("/(app)/(tabs)/history");
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe}>
        <Muted>Escolha uma criança primeiro.</Muted>
      </SafeAreaView>
    );
  }
  if (medsQuery.isLoading) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Registrar medicação"
          subtitle={`Dia ${date.split("-").reverse().join("/")} · prescrita ou avulsa`}
          onBack={() => router.back()}
        />

        <OptionSelect
          label="Tipo de registro"
          value={mode}
          options={[
            { value: "prescribed", label: "Medicação prescrita" },
            { value: "adhoc", label: "Medicação avulsa" },
          ]}
          onChange={(next) => {
            setMode(next);
            setStatus(next === "adhoc" ? "ADHOC" : "AS_PLANNED");
          }}
        />

        <ErrorText>{error}</ErrorText>

        {mode === "prescribed" ? (
          <>
            {!slots.length ? (
              <SoftPanel>
                <Text style={styles.hint}>
                  Nenhuma medicação prescrita ativa. Cadastre em Lembretes ou registre uma avulsa.
                </Text>
                <Button label="Abrir lembretes" secondary onPress={() => router.push("/(app)/reminders")} />
              </SoftPanel>
            ) : (
              <OptionSelect
                label="Qual dose / horário"
                placeholder="Escolher medicação…"
                value={selected?.key}
                options={slots.map((slot) => {
                  const done = (adminsQuery.data ?? []).some(
                    (a) =>
                      a.medicationId === slot.medication.id &&
                      (slot.timeId ? a.plannedTimeId === slot.timeId : true),
                  );
                  return {
                    value: slot.key,
                    label: `${slot.medication.name} · ${slot.timeLabel}`,
                    hint: [
                      slot.medication.dose,
                      done ? "já registrada" : null,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  };
                })}
                onChange={setSelectedKey}
              />
            )}

            {selected ? (
              <SoftPanel style={{ gap: 10, marginTop: 4 }}>
                <OptionSelect
                  label="Como foi esta administração?"
                  value={status === "ADHOC" ? "AS_PLANNED" : status}
                  options={[
                    { value: "AS_PLANNED", label: "Deu conforme a prescrição" },
                    { value: "DIFFERENT", label: "Não seguiu a prescrição" },
                    { value: "SKIPPED", label: "Pulou / não administrado" },
                  ]}
                  onChange={(v) => setStatus(v)}
                />

                {status !== "SKIPPED" ? (
                  <>
                    <Field
                      label="Quanto foi administrado"
                      value={actualDose}
                      onChangeText={setActualDose}
                      placeholder={selected.medication.dose ?? "Dose"}
                    />
                    <Field
                      label="Horário em que foi dada (HH:MM)"
                      value={givenTime}
                      onChangeText={setGivenTime}
                      placeholder="14:30"
                    />
                    <OptionSelect
                      label="Pontualidade"
                      value={onTime ? "on" : "late"}
                      options={[
                        { value: "on", label: "Na hora certa" },
                        { value: "late", label: "Fora do horário previsto" },
                      ]}
                      onChange={(v) => setOnTime(v === "on")}
                    />
                  </>
                ) : null}

                <Field
                  label="Observação (opcional)"
                  value={actualNotes}
                  onChangeText={setActualNotes}
                  placeholder="Motivo, reação…"
                />
                {alreadyDone ? (
                  <Muted>Já há registro para este horário hoje.</Muted>
                ) : null}
              </SoftPanel>
            ) : null}
          </>
        ) : (
          <SoftPanel style={{ gap: 10 }}>
            <Text style={styles.blockTitle}>Medicação avulsa</Text>
            <Text style={styles.hint}>
              Zero, uma ou várias por dia — não é obrigatória. Também existe o desfecho
              &quot;Medicação avulsa&quot; no diário para o histórico clínico.
            </Text>
            <Field
              label="Nome da medicação"
              value={adhocName}
              onChangeText={setAdhocName}
              placeholder="Ex.: Dipirona"
            />
            <Field
              label="Dose"
              value={adhocDose}
              onChangeText={setAdhocDose}
              placeholder="Ex.: 10 gotas"
            />
            <Field
              label="Quanto foi administrado"
              value={actualDose}
              onChangeText={setActualDose}
              placeholder="Se diferente da dose acima"
            />
            <Field
              label="Horário (HH:MM)"
              value={givenTime}
              onChangeText={setGivenTime}
              placeholder="14:30"
            />
            <OptionSelect
              label="Pontualidade"
              value={onTime ? "on" : "late"}
              options={[
                { value: "on", label: "Na hora desejada" },
                { value: "late", label: "Com atraso" },
              ]}
              onChange={(v) => setOnTime(v === "on")}
            />
            <Field
              label="Motivo / observação"
              value={actualNotes}
              onChangeText={setActualNotes}
              placeholder="Por que foi dada avulsa"
            />
            <Button
              label="Também abrir desfecho Medicação avulsa"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/(app)/diary-fill",
                  params: { outcomeCode: "MEDICATION_ADHOC", adhoc: "1", date },
                })
              }
            />
          </SoftPanel>
        )}

        {(adminsQuery.data ?? []).length ? (
          <View style={{ marginTop: 8, gap: 8 }}>
            <Text style={styles.blockTitle}>Já registrado neste dia</Text>
            {(adminsQuery.data ?? []).map((a) => (
              <View key={a.id} style={styles.doneRow}>
                <Text style={styles.slotTitle}>{a.medicationName ?? "Medicação"}</Text>
                <Text style={styles.slotSub}>
                  {statusLabel(a.status)}
                  {a.actualDose ? ` · ${a.actualDose}` : ""}
                  {" · "}
                  {a.administeredAt
                    ? new Date(a.administeredAt).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <Button
          label={saveMutation.isPending ? "Salvando…" : "Salvar administração"}
          onPress={() => {
            if (mode === "prescribed" && alreadyDone) {
              setError("Já existe registro para este horário hoje.");
              return;
            }
            saveMutation.mutate();
          }}
          disabled={
            saveMutation.isPending
            || (mode === "prescribed" && (!selected || alreadyDone))
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  scroll: {
    paddingHorizontal: space.lg,
    paddingTop: space.screenTop,
    paddingBottom: 40,
    gap: 12,
  },
  hint: { fontSize: 12, color: c.muted, lineHeight: 17 },
  blockTitle: { fontSize: 14, fontWeight: "700", color: c.textStrong },
  slotTitle: { fontSize: 13, fontWeight: "700", color: c.textStrong },
  slotSub: { fontSize: 11, color: c.muted, marginTop: 3 },
  doneRow: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    padding: 11,
    backgroundColor: c.card,
  },
});
}

