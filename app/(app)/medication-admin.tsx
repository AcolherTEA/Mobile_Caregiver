import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { pageContent } from "../../src/api/pagination";
import {
  createAdministration,
  listAdministrations,
  listMedications,
  updateAdministration,
  updateMedication,
  type SaveAdministrationBody,
} from "../../src/api/medications";
import type { Administration, AdministrationStatus, Medication } from "../../src/api/types";
import { PageSkeleton } from "../../src/components/Skeleton";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  Field,
  Muted,
  OptionSelect,
  PageHeading,
  SoftPanel,
  TimeField,
} from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import { dosesEquivalent, formatMedicationDose } from "../../src/lib/medicationDose";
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
    administrationId: administrationIdParam,
  } = useLocalSearchParams<{
    date?: string;
    medicationId?: string;
    medicationTimeId?: string;
    patientId?: string;
    administrationId?: string;
  }>();
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = (typeof patientParam === "string" ? patientParam : null) || selectedId;
  useEffect(() => {
    if (patientId && patientId !== selectedId) setSelected(patientId);
  }, [patientId, selectedId, setSelected]);
  const queryClient = useQueryClient();
  const date = dateParam || localDate();
  const editingId =
    typeof administrationIdParam === "string" && administrationIdParam
      ? administrationIdParam
      : null;

  const [mode, setMode] = useState<Mode>("prescribed");
  // Prefiro não fixar selectedKey no mount: intervalo usa `${id}:next`, não só `id`.
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const prefSlotApplied = useRef(false);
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
  const [hydratedEdit, setHydratedEdit] = useState(false);
  const toast = useToast();

  const needsActualDose = mode === "prescribed" && status === "DIFFERENT";
  const needsGivenTime = mode === "prescribed" && status !== "SKIPPED" && !onTime;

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

  const editingAdmin: Administration | null = useMemo(() => {
    if (!editingId) return null;
    return pageContent(adminsQuery.data).find((a) => a.id === editingId) ?? null;
  }, [adminsQuery.data, editingId]);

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
          // MED-001: chave distinta da medicação — “próxima” não é “já dada hoje”.
          key: `${med.id}:next`,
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

  // Deep link da home (dose atrasada / seguinte): casar medicationId com a chave real do slot.
  useEffect(() => {
    if (editingId || prefSlotApplied.current || !slots.length) return;
    if (!medicationId) {
      prefSlotApplied.current = true;
      return;
    }
    const preferred = medicationTimeId
      ? slots.find(
          (s) => s.medication.id === medicationId && s.timeId === medicationTimeId,
        )
      : slots.find((s) => s.medication.id === medicationId);
    if (preferred) {
      setSelectedKey(preferred.key);
      // Dose já vencida (nextDueAt no passado): abrir como atrasada.
      if (
        preferred.medication.scheduleMode === "EVERY_N_HOURS" &&
        preferred.medication.nextDueAt &&
        new Date(preferred.medication.nextDueAt).getTime() < Date.now() - 5 * 60 * 1000
      ) {
        setOnTime(false);
      }
    }
    prefSlotApplied.current = true;
  }, [slots, medicationId, medicationTimeId, editingId]);

  useEffect(() => {
    if (!editingAdmin || hydratedEdit) return;
    if (editingAdmin.status === "ADHOC") {
      setMode("adhoc");
      setStatus("ADHOC");
      setAdhocName(editingAdmin.medicationName ?? "");
      setAdhocDose(editingAdmin.medicationDose ?? "");
      setActualDose(editingAdmin.actualDose ?? "");
    } else {
      setMode("prescribed");
      setStatus(editingAdmin.status);
      const medId = editingAdmin.medicationId;
      const timeId = editingAdmin.plannedTimeId;
      if (medId && timeId) setSelectedKey(`${medId}:${timeId}`);
      else if (medId) setSelectedKey(`${medId}:next`);
      setActualDose(editingAdmin.actualDose ?? "");
    }
    const late = editingAdmin.varianceFlags?.includes("LATE") ?? false;
    setOnTime(!late);
    setActualNotes(editingAdmin.actualNotes ?? "");
    if (editingAdmin.administeredAt) {
      setGivenTime(
        new Date(editingAdmin.administeredAt).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "America/Fortaleza",
        }),
      );
    }
    setHydratedEdit(true);
  }, [editingAdmin, hydratedEdit]);

  const alreadyDone = useMemo(() => {
    if (!selected || editingId) return false;
    // MED-001: intervalo — o slot `:next` nunca bloqueia por outra dose do dia.
    if (selected.medication.scheduleMode === "EVERY_N_HOURS") {
      return false;
    }
    const admins = pageContent(adminsQuery.data);
    return admins.some((a) => {
      if (a.medicationId !== selected.medication.id) return false;
      if (selected.timeId) return a.plannedTimeId === selected.timeId;
      if (!a.plannedAt) return false;
      const planned = new Date(a.plannedAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Fortaleza",
      });
      return planned === selected.timeLabel;
    });
  }, [adminsQuery.data, selected, editingId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      let body: SaveAdministrationBody;
      if (mode === "adhoc") {
        if (!adhocName.trim()) throw new Error("Informe o nome da medicação avulsa");
        if (!givenTime.trim() || !/^\d{2}:\d{2}$/.test(givenTime.trim())) {
          throw new Error("Informe o horário em que foi administrada (HH:MM)");
        }
        body = {
          administeredAt: combineDateAndTime(date, givenTime),
          status: "ADHOC",
          medicationName: adhocName.trim(),
          medicationDose: adhocDose.trim() || null,
          actualDose: actualDose.trim() || adhocDose.trim() || null,
          actualNotes: actualNotes.trim() || null,
          varianceFlags: onTime ? ["ON_TIME"] : ["LATE"],
        };
      } else {
        if (!selected) throw new Error("Escolha uma medicação prescrita");
        if (status === "DIFFERENT" && !actualDose.trim()) {
          throw new Error("Informe a dose que foi realmente administrada");
        }
        if (
          status === "DIFFERENT" &&
          dosesEquivalent(
            actualDose,
            selected.medication.dose,
            selected.medication.doseUnit,
          )
        ) {
          throw new Error(
            "O valor informado é igual ao prescrito; desmarque a opção de diferente.",
          );
        }
        if (status !== "SKIPPED" && !onTime) {
          if (!givenTime.trim() || !/^\d{2}:\d{2}$/.test(givenTime.trim())) {
            throw new Error("Informe o horário em que a dose foi administrada (HH:MM)");
          }
        }
        const administeredAt =
          status === "SKIPPED"
            ? selected.plannedAtIso
            : onTime
              ? selected.plannedAtIso
              : combineDateAndTime(date, givenTime);
        const resolvedDose =
          status === "SKIPPED"
            ? null
            : status === "DIFFERENT"
              ? actualDose.trim()
              : selected.medication.dose || null;
        const flags: string[] = [];
        if (status === "DIFFERENT") {
          flags.push("OFF_PRESCRIPTION");
          if (
            actualDose.trim() &&
            !dosesEquivalent(
              actualDose,
              selected.medication.dose,
              selected.medication.doseUnit,
            )
          ) {
            flags.push("DOSE");
          }
        }
        if (status !== "SKIPPED") flags.push(onTime ? "ON_TIME" : "LATE");
        body = {
          medicationId: selected.medication.id,
          plannedTimeId: selected.timeId ?? null,
          plannedAt: selected.plannedAtIso,
          administeredAt,
          status,
          actualDose: resolvedDose,
          actualNotes: actualNotes.trim() || null,
          varianceFlags: flags,
        };
      }
      if (editingId) return updateAdministration(patientId, editingId, body);
      return createAdministration(patientId, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["administrations", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["week-summary", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary-calendar", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary-history", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
      void syncLocalRemindersFromApi();
      toast.success("Administração registrada.");

      const offerAdopt =
        mode === "prescribed" &&
        status === "DIFFERENT" &&
        !!selected &&
        !!actualDose.trim() &&
        !dosesEquivalent(
          actualDose,
          selected.medication.dose,
          selected.medication.doseUnit,
        );

      const finish = () => {
        if (router.canGoBack()) router.back();
        else router.replace("/(app)/(tabs)/history");
      };

      if (!offerAdopt || !patientId || !selected) {
        finish();
        return;
      }

      const newDose = actualDose.trim();
      Alert.alert(
        "Nova dose padrão?",
        `Definir "${newDose}" como dose padrão de ${selected.medication.name} nas próximas administrações?`,
        [
          { text: "Não", style: "cancel", onPress: finish },
          {
            text: "Sim, definir",
            onPress: () => {
              void (async () => {
                try {
                  const med = selected.medication;
                  await updateMedication(patientId, med.id, {
                    name: med.name,
                    dose: newDose,
                    doseUnit: med.doseUnit ?? undefined,
                    notes: med.notes ?? undefined,
                    active: med.active !== false,
                    courseType: med.courseType ?? "CONTINUOUS",
                    durationDays: med.durationDays ?? undefined,
                    scheduleMode: med.scheduleMode,
                    timesPerDay: med.timesPerDay ?? undefined,
                    intervalHours: med.intervalHours ?? undefined,
                    anchorTime: med.anchorTime ?? undefined,
                    periods: med.periods,
                    times: med.times?.length
                      ? med.times
                      : med.schedule
                          ?.map((s) => s.dueTime || s.time)
                          .filter((t): t is string => !!t),
                  });
                  await queryClient.invalidateQueries({ queryKey: ["medications", patientId] });
                  toast.success("Dose padrão atualizada.");
                } catch (err) {
                  toast.error(authErrorMessage(err));
                } finally {
                  finish();
                }
              })();
            },
          },
        ],
      );
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe}>
        <Muted>Escolha uma criança primeiro.</Muted>
      </SafeAreaView>
    );
  }
  if (medsQuery.isLoading) {
    return (
      <PageSkeleton
        variant="form"
        title={editingId ? "Corrigir administração" : "Registrar medicação"}
        onBack={() => router.back()}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title={editingId ? "Corrigir administração" : "Registrar medicação"}
          subtitle={`Dia ${date.split("-").reverse().join("/")} · prescrita ou avulsa`}
          onBack={() => router.back()}
        />

        {editingId ? (
          <Muted>Você está editando um registro de hoje. Salve para corrigir o erro.</Muted>
        ) : null}

        <OptionSelect
          label="Tipo de registro"
          value={mode}
          options={[
            { value: "prescribed", label: "Medicação prescrita" },
            { value: "adhoc", label: "Medicação avulsa" },
          ]}
          onChange={(next) => {
            if (editingId) return;
            setMode(next);
            setStatus(next === "adhoc" ? "ADHOC" : "AS_PLANNED");
          }}
        />

        {mode === "prescribed" ? (
          <>
            {!slots.length ? (
              <SoftPanel>
                <Text style={styles.hint}>
                  Nenhuma medicação prescrita ativa. O médico cadastra as prescritas; você pode
                  registrar uma avulsa.
                </Text>
                <Button
                  label="Ver doses de hoje"
                  secondary
                  onPress={() => router.push("/(app)/medications-today")}
                />
              </SoftPanel>
            ) : (
              <OptionSelect
                label="Qual dose / horário"
                placeholder="Escolher medicação…"
                value={selected?.key}
                options={slots.map((slot) => {
                  const done =
                    slot.medication.scheduleMode !== "EVERY_N_HOURS" &&
                    pageContent(adminsQuery.data).some((a) => {
                      if (a.medicationId !== slot.medication.id) return false;
                      if (slot.timeId) return a.plannedTimeId === slot.timeId;
                      if (!a.plannedAt) return false;
                      const planned = new Date(a.plannedAt).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "America/Fortaleza",
                      });
                      return planned === slot.timeLabel;
                    });
                  return {
                    value: slot.key,
                    label: `${slot.medication.name} · ${slot.timeLabel}`,
                    hint: [
                      formatMedicationDose(slot.medication.dose, slot.medication.doseUnit),
                      done ? "já registrada" : null,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  };
                })}
                onChange={(key) => {
                  if (editingId) return;
                  setSelectedKey(key);
                }}
              />
            )}

            {selected ? (
              <SoftPanel style={{ gap: 10, marginTop: 4 }}>
                <Muted>
                  Prescrito:{" "}
                  {formatMedicationDose(selected.medication.dose, selected.medication.doseUnit) ||
                    "dose não informada"}{" "}
                  · horário {selected.timeLabel}
                </Muted>
                <OptionSelect
                  label="Como foi esta administração?"
                  value={status === "ADHOC" ? "AS_PLANNED" : status}
                  options={[
                    { value: "AS_PLANNED", label: "Administrada conforme a prescrição" },
                    { value: "DIFFERENT", label: "Dose diferente / não seguiu" },
                    { value: "SKIPPED", label: "Pulou / não administrado" },
                  ]}
                  onChange={(v) => {
                    setStatus(v);
                    if (v === "DIFFERENT" && !actualDose.trim()) {
                      setActualDose(selected.medication.dose ?? "");
                    }
                    if (v === "AS_PLANNED") setActualDose("");
                  }}
                />

                {status !== "SKIPPED" ? (
                  <OptionSelect
                    label="Pontualidade"
                    value={onTime ? "on" : "late"}
                    options={[
                      { value: "on", label: "Na hora certa" },
                      { value: "late", label: "Fora do horário previsto" },
                    ]}
                    onChange={(v) => setOnTime(v === "on")}
                  />
                ) : null}

                {needsActualDose ? (
                  <Field
                    label="Dose que foi administrada"
                    value={actualDose}
                    onChangeText={setActualDose}
                    placeholder={
                      formatMedicationDose(
                        selected.medication.dose,
                        selected.medication.doseUnit,
                      ) || "Ex.: 2 gotas"
                    }
                  />
                ) : null}

                {needsGivenTime ? (
                  <TimeField
                    label="Horário em que foi administrada"
                    value={givenTime}
                    onChange={setGivenTime}
                  />
                ) : null}

                {status === "AS_PLANNED" && onTime ? (
                  <Muted>
                    Sem campos extras: vamos registrar a dose prescrita no horário previsto.
                  </Muted>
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
            <TimeField
              label="Horário"
              value={givenTime}
              onChange={setGivenTime}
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
              placeholder="Por que foi administrada avulsa"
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

        {!editingId && pageContent(adminsQuery.data).length ? (
          <View style={{ marginTop: 8, gap: 8 }}>
            <Text style={styles.blockTitle}>Já registrado neste dia</Text>
            {pageContent(adminsQuery.data).map((a) => (
              <View key={a.id} style={styles.doneRow}>
                <View style={{ flex: 1 }}>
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
                <Button
                  label="Corrigir"
                  secondary
                  onPress={() =>
                    router.push({
                      pathname: "/(app)/medication-admin",
                      params: {
                        administrationId: a.id,
                        date,
                        ...(a.medicationId ? { medicationId: a.medicationId } : {}),
                        ...(a.plannedTimeId ? { medicationTimeId: a.plannedTimeId } : {}),
                      },
                    })
                  }
                />
              </View>
            ))}
          </View>
        ) : null}

        <Button
          label={
            saveMutation.isPending
              ? "Salvando…"
              : editingId
                ? "Salvar correção"
                : "Salvar administração"
          }
          onPress={() => {
            if (mode === "prescribed" && alreadyDone) {
              toast.error("Já existe registro para este horário hoje.");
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
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 12,
    padding: 11,
    backgroundColor: c.card,
  },
});
}

