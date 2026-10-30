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
import { MAX_PAGE_SIZE, pageContent } from "../../src/api/pagination";
import { PageSkeleton } from "../../src/components/Skeleton";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  Card,
  Field,
  Muted,
  OptionSelect,
  PageHeading,
  TimeField,
} from "../../src/components/ui";
import { syncLocalRemindersFromApi } from "../../src/lib/notifications";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function normalizeTime(value: string) {
  const t = value.length === 5 ? `${value}:00` : value;
  return t.slice(0, 8);
}

/** Lembretes de cuidado (não prescritivos). Prescrições só o médico cadastra. */
export default function RemindersScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const toast = useToast();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [typeId, setTypeId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [time, setTime] = useState("08:00");
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [editingReminder, setEditingReminder] = useState<CareReminder | null>(null);

  const typesQuery = useQuery({ queryKey: ["care-reminder-types"], queryFn: listCareReminderTypes });
  const remindersQuery = useQuery({
    queryKey: ["care-reminders", patientId],
    queryFn: () => listCareReminders(patientId!),
    enabled: !!patientId,
  });
  const consultationsQuery = useQuery({
    queryKey: ["consultations", patientId],
    queryFn: () => listConsultations(patientId!, { size: MAX_PAGE_SIZE }),
    enabled: !!patientId,
  });

  const types = useMemo(
    () => (typesQuery.data ?? []).filter((t) => t.code !== "MEDICATION"),
    [typesQuery.data],
  );
  const upcomingConsultations = useMemo(() => {
    const now = Date.now();
    return pageContent(consultationsQuery.data)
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

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["care-reminders", patientId] });
    await queryClient.invalidateQueries({ queryKey: ["care-reminder-types"] });
  };

  const resetForm = () => {
    setEditingReminder(null);
    setTitle("");
    setNotes("");
    setTime("08:00");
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
      if (t.code !== "MEDICATION") setTypeId(t.id);
    },
    onError: (err) => toast.error(authErrorMessage(err)),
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
      toast.success("Aviso salvo.");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safeEmpty} edges={["top", "left", "right"]}>
        <Muted>Selecione uma criança.</Muted>
        <Button label="Crianças" onPress={() => router.push("/(app)/children")} />
      </SafeAreaView>
    );
  }
  if (typesQuery.isLoading || remindersQuery.isLoading) {
    return (
      <PageSkeleton variant="list" title="Lembretes" onBack={() => router.back()} />
    );
  }

  const careReminders = (remindersQuery.data ?? []).filter((r) => r.typeCode !== "MEDICATION");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Lembretes"
          subtitle="Consultas e avisos do dia a dia · medicações prescritas pelo médico"
          onBack={() => router.back()}
        />
        <Button
          label="Medicações prescritas (doses de hoje)"
          onPress={() => router.push("/(app)/medications-today")}
        />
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

        <Text style={styles.section}>Avisos e cuidados</Text>
        {!careReminders.length ? (
          <Muted>Nenhum lembrete de cuidado cadastrado.</Muted>
        ) : (
          careReminders.map((item) => (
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
          ))
        )}

        <Text style={styles.section}>{editingReminder ? "Editar aviso" : "Novo aviso"}</Text>
        {types.length ? (
          <OptionSelect
            label="Tipo"
            placeholder="Escolher tipo…"
            value={(typeId ?? types[0]?.id) as string | undefined}
            options={types.map((t) => ({ value: t.id, label: t.name, hint: t.code }))}
            onChange={(id) => setTypeId(id)}
          />
        ) : (
          <Muted>Crie um tipo abaixo para organizar os avisos.</Muted>
        )}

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

        <Field label="Título" value={title} onChangeText={setTitle} />
        <Field label="Observação" value={notes} onChangeText={setNotes} />
        <TimeField label="Horário" value={time} onChange={setTime} />

        <Button
          label={saveReminderMutation.isPending ? "Salvando…" : "Salvar aviso"}
          onPress={() => {
            if (!title.trim()) {
              toast.error("Informe um título.");
              return;
            }
            if (!selectedType) {
              toast.error("Escolha ou crie um tipo de aviso.");
              return;
            }
            saveReminderMutation.mutate();
          }}
          disabled={!title.trim() || !selectedType}
        />
        {editingReminder ? (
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
