import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import {
  createCareReminder,
  createCareReminderType,
  deleteCareReminder,
  listCareReminders,
  listCareReminderTypes,
  updateCareReminder,
  type CareReminder,
} from "../../../src/api/careReminders";
import {
  createAdministration,
  createMedication,
  deleteMedication,
  listMedications,
  updateMedication,
} from "../../../src/api/medications";
import type { Medication } from "../../../src/api/types";
import { Button, Card, Chip, ErrorText, Field, Loading, Muted, PageHeading } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

function normalizeTime(value: string) {
  const t = value.length === 5 ? `${value}:00` : value;
  return t.slice(0, 8);
}

export default function RemindersScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [typeId, setTypeId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [dose, setDose] = useState("");
  const [time, setTime] = useState("08:00");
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

  const types = typesQuery.data ?? [];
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
    setDose("");
    setTime("08:00");
    setError(null);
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
      if (editingMed) {
        return updateMedication(patientId!, editingMed.id, {
          name: title,
          dose,
          times: [normalizeTime(time)],
          active: editingMed.active ?? true,
        });
      }
      return createMedication(patientId!, {
        name: title,
        dose,
        times: [normalizeTime(time)],
      });
    },
    onSuccess: async () => {
      resetForm();
      await invalidate();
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
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const adminMutation = useMutation({
    mutationFn: (med: Medication) =>
      createAdministration(patientId!, {
        medicationId: med.id,
        plannedTimeId: med.schedule?.[0]?.id,
        administeredAt: new Date().toISOString(),
        status: "AS_PLANNED",
      }),
    onSuccess: invalidate,
    onError: (err) => setError(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safeEmpty} edges={["top", "left", "right"]}>
        <Muted>Selecione uma criança.</Muted>
        <Button label="Crianças" onPress={() => router.push("/(app)/(tabs)/children")} />
      </SafeAreaView>
    );
  }
  if (typesQuery.isLoading || medsQuery.isLoading || remindersQuery.isLoading) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Lembretes"
          subtitle="Tipados na API · medicação usa /medications; demais em care-reminders"
          onBack={() => router.back()}
        />
        <ErrorText>{error}</ErrorText>

        {(medsQuery.data ?? []).map((med) => (
          <Card key={med.id} style={{ gap: 8 }}>
            <Text style={styles.typeTag}>Medicação</Text>
            <Text style={styles.name}>
              {med.name}
              {med.dose ? ` · ${med.dose}` : ""}
            </Text>
            <Text style={styles.meta}>
              Horários:{" "}
              {(med.schedule ?? []).map((s) => s.time?.slice(0, 5)).join(", ") ||
                (med.times ?? []).map((t) => t.slice(0, 5)).join(", ") ||
                "—"}
            </Text>
            <View style={styles.row}>
              <Button label="Administrado" onPress={() => adminMutation.mutate(med)} />
              <Button
                label="Editar"
                secondary
                onPress={() => {
                  setEditingReminder(null);
                  setEditingMed(med);
                  setTypeId(types.find((t) => t.code === "MEDICATION")?.id ?? null);
                  setTitle(med.name);
                  setDose(med.dose ?? "");
                  setTime(
                    med.schedule?.[0]?.time?.slice(0, 5) ||
                      med.times?.[0]?.slice(0, 5) ||
                      "08:00",
                  );
                }}
              />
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
        <Text style={styles.typeLabel}>Tipo</Text>
        <View style={styles.chips}>
          {types.map((t) => (
            <Chip
              key={t.id}
              label={t.name}
              selected={(typeId ?? types[0]?.id) === t.id}
              onPress={() => setTypeId(t.id)}
            />
          ))}
        </View>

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
          <Field label="Dose" value={dose} onChangeText={setDose} />
        ) : (
          <Field label="Observação" value={notes} onChangeText={setNotes} />
        )}
        <Field label="Horário (HH:MM)" value={time} onChangeText={setTime} autoCapitalize="none" />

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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  safeEmpty: { flex: 1, padding: space.lg, gap: 12, backgroundColor: colors.bg },
  screen: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: 40,
    gap: space.md,
  },
  name: { fontWeight: "700", color: colors.text, fontSize: 16 },
  meta: { color: colors.muted, fontSize: 12 },
  typeTag: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.primary,
    textTransform: "uppercase",
  },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  section: { fontWeight: "800", color: colors.primary, marginTop: 8, fontSize: 15 },
  typeLabel: { fontSize: 11, color: "#6F688E", fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
