import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import { listMonitors } from "../../../src/api/diary";
import { createPatient, listPatients } from "../../../src/api/patients";
import {
  Avatar,
  BottomSheet,
  Button,
  ErrorText,
  Field,
  Loading,
  PageHeading,
} from "../../../src/components/ui";
import { initials, needsCaregiverDemographics } from "../../../src/local/careData";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

export default function ChildrenScreen() {
  const queryClient = useQueryClient();
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const patientsQuery = useQuery({
    queryKey: ["patients"],
    queryFn: listPatients,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createPatient({
        fullName,
        birthDate: "2018-01-01",
        municipality: "Fortaleza",
        sex: "NOT_INFORMED",
        emergencyContactName: "Cuidador",
        emergencyContactPhone: "85999999999",
        clinicalProfile: {
          diagnosisConfirmed: false,
          autismSupportLevel: "NOT_INFORMED",
        },
      }),
    onSuccess: async (patient) => {
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      setSelected(patient.id);
      setShowForm(false);
      setFullName("");
      router.replace("/(app)/(tabs)/tracking");
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const continueWith = async (patientId: string) => {
    setSelected(patientId);
    const patient = (patientsQuery.data ?? []).find((p) => p.id === patientId);
    if (patient && needsCaregiverDemographics(patient)) {
      router.push({ pathname: "/(app)/(tabs)/complete-profile", params: { patientId } });
      return;
    }
    try {
      const monitors = await listMonitors(patientId);
      const active = monitors.some((m) => m.active && m.cadence !== "ADHOC");
      if (!active) {
        router.replace("/(app)/(tabs)/tracking");
        return;
      }
    } catch {
      router.replace("/(app)/(tabs)/tracking");
      return;
    }
    router.replace("/(app)/(tabs)/home");
  };

  useEffect(() => {
    if (!selectedId && (patientsQuery.data?.length ?? 0) === 1) {
      setSelected(patientsQuery.data![0].id);
    }
  }, [patientsQuery.data, selectedId, setSelected]);

  if (patientsQuery.isLoading) return <Loading />;

  const selected = (patientsQuery.data ?? []).find((p) => p.id === selectedId);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="Quem você cuida?"
        subtitle="Escolha a criança para continuar. O médico pode ter enviado o convite."
      />
      <ErrorText>{error ?? (patientsQuery.error ? authErrorMessage(patientsQuery.error) : null)}</ErrorText>

      <FlatList
        data={patientsQuery.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 120 }}
        ListEmptyComponent={
          <Text style={styles.empty}>Nenhuma criança ainda. Cadastre ou aguarde o convite do médico.</Text>
        }
        renderItem={({ item, index }) => {
          const active = item.id === selectedId;
          const needComplete = needsCaregiverDemographics(item);
          const ageHint =
            item.birthDate != null
              ? `${Math.max(0, new Date().getFullYear() - Number(String(item.birthDate).slice(0, 4)))} anos`
              : "idade não informada";
          return (
            <Pressable
              onPress={() => setSelected(item.id)}
              style={[styles.childCard, active && styles.childActive]}
            >
              <Avatar label={initials(item.fullName) || "?"} tone={index % 2 ? "teal" : "purple"} />
              <View style={{ flex: 1 }}>
                <Text style={styles.childName}>{item.fullName}</Text>
                <Text style={styles.childMeta}>
                  {ageHint}
                  {needComplete ? " · completar cadastro" : ""}
                </Text>
                {needComplete ? (
                  <Text style={styles.tag}>Cadastro pendente</Text>
                ) : (
                  <Text style={styles.tag}>Pronto para acompanhar</Text>
                )}
              </View>
              {active ? <View style={styles.check} /> : null}
            </Pressable>
          );
        }}
        ListFooterComponent={
          <Pressable style={styles.addCard} onPress={() => setShowForm(true)}>
            <Plus size={22} color={colors.primary} />
            <Text style={styles.addText}>Adicionar criança</Text>
          </Pressable>
        }
      />

      <View style={styles.footer}>
        <Button
          label={
            selected
              ? `Continuar com ${selected.fullName.split(" ")[0]}`
              : "Escolha uma criança"
          }
          onPress={() => selectedId && continueWith(selectedId)}
          disabled={!selectedId}
        />
      </View>

      <BottomSheet visible={showForm} onClose={() => setShowForm(false)} title="Nova criança">
        <Text style={styles.sheetHint}>Informe o nome. Depois você escolhe o que acompanhar.</Text>
        <Field label="Nome" value={fullName} onChangeText={setFullName} />
        <View style={{ marginTop: 16 }}>
          <Button
            label={createMutation.isPending ? "Salvando…" : "Salvar"}
            onPress={() => createMutation.mutate()}
            disabled={!fullName.trim() || createMutation.isPending}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  empty: { color: colors.muted, fontSize: 12, textAlign: "center", marginTop: 40 },
  childCard: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    flexDirection: "row",
    gap: 13,
    alignItems: "center",
    padding: 16,
    backgroundColor: "#fff",
  },
  childActive: { borderColor: "#8860FF", backgroundColor: "#F7F4FF" },
  childName: { fontSize: 14, fontWeight: "700", color: colors.textStrong },
  childMeta: { fontSize: 10, color: "#837C99", marginTop: 2 },
  tag: {
    alignSelf: "flex-start",
    marginTop: 6,
    fontSize: 8,
    color: colors.primary,
    paddingVertical: 3,
    paddingHorizontal: 6,
    backgroundColor: "#EEE7FF",
    borderRadius: 5,
    overflow: "hidden",
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  addCard: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.line,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  addText: { color: colors.primary, fontWeight: "600", fontSize: 13 },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 20,
    paddingBottom: 28,
    backgroundColor: "#FFFFFFEF",
    borderTopWidth: 1,
    borderTopColor: "#F0EDF8",
  },
  sheetHint: { fontSize: 11, color: colors.muted, marginBottom: 8, lineHeight: 18 },
});
