import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronRight, Plus } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { listMonitors } from "../../src/api/diary";
import { createPatient, listPatients } from "../../src/api/patients";
import type { PatientSex } from "../../src/api/types";
import {
  Avatar,
  BottomSheet,
  Button,
  DateField,
  ErrorText,
  Field,
  Loading,
  MunicipalityFields,
  OptionSelect,
  PageHeading,
  PhoneField,
} from "../../src/components/ui";
import {
  formatMunicipality,
  isValidMunicipality,
} from "../../src/data/brazilLocations";
import { dateBrToIso, phoneBrToDigits } from "../../src/lib/masks";
import { initials, needsCaregiverDemographics } from "../../src/local/careData";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const SEX_OPTIONS: Array<{ value: PatientSex; label: string }> = [
  { value: "FEMALE", label: "Feminino" },
  { value: "MALE", label: "Masculino" },
  { value: "INTERSEX", label: "Intersexo" },
  { value: "NOT_INFORMED", label: "Prefiro não informar" },
];

function resetCreateForm() {
  return {
    fullName: "",
    birthDate: "",
    uf: "",
    municipality: "",
    sex: "NOT_INFORMED" as PatientSex,
    emergencyName: "",
    emergencyPhone: "",
    emergencyRelation: "",
  };
}

export default function ChildrenScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const queryClient = useQueryClient();
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(resetCreateForm);
  const [error, setError] = useState<string | null>(null);

  const patientsQuery = useQuery({
    queryKey: ["patients"],
    queryFn: listPatients,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const birthIso = dateBrToIso(form.birthDate);
      if (!birthIso) {
        throw new Error("Data de nascimento inválida. Use DD/MM/AAAA.");
      }
      const phone = phoneBrToDigits(form.emergencyPhone);
      if (phone.length < 10) {
        throw new Error("Telefone do contato inválido.");
      }
      if (!isValidMunicipality(form.municipality, form.uf)) {
        throw new Error("Selecione um município válido para o estado.");
      }
      return createPatient({
        fullName: form.fullName.trim(),
        birthDate: birthIso,
        municipality: formatMunicipality(form.municipality, form.uf),
        sex: form.sex,
        emergencyContactName: form.emergencyName.trim(),
        emergencyContactPhone: phone,
        emergencyContactRelation: form.emergencyRelation.trim() || undefined,
        clinicalProfile: {
          diagnosisConfirmed: false,
          autismSupportLevel: "NOT_INFORMED",
        },
      });
    },
    onSuccess: async (patient) => {
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      setSelected(patient.id);
      setShowForm(false);
      setForm(resetCreateForm());
      // Depois dos dados básicos: perfil clínico (opcional) e em seguida os desfechos.
      router.replace({
        pathname: "/(app)/complete-profile",
        params: { patientId: patient.id, next: "tracking" },
      });
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const canCreate =
    form.fullName.trim().length > 1 &&
    !!dateBrToIso(form.birthDate) &&
    isValidMunicipality(form.municipality, form.uf) &&
    form.emergencyName.trim().length > 1 &&
    phoneBrToDigits(form.emergencyPhone).length >= 10;

  const continueWith = async (patientId: string) => {
    setSelected(patientId);
    const patient = (patientsQuery.data ?? []).find((p) => p.id === patientId);
    if (patient && needsCaregiverDemographics(patient)) {
      router.push({ pathname: "/(app)/complete-profile", params: { patientId } });
      return;
    }
    try {
      const monitors = await listMonitors(patientId);
      const active = monitors.some((m) => m.active && m.cadence !== "ADHOC");
      if (!active) {
        router.replace("/(app)/tracking");
        return;
      }
    } catch {
      router.replace("/(app)/tracking");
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
          <Text style={styles.empty}>
            Nenhuma criança ainda. Cadastre ou aguarde o convite do médico.
          </Text>
        }
        renderItem={({ item, index }) => {
          const active = item.id === selectedId;
          const needComplete = needsCaregiverDemographics(item);
          const ageHint =
            item.birthDate != null
              ? `${Math.max(0, new Date().getFullYear() - Number(String(item.birthDate).slice(0, 4)))} anos`
              : "idade não informada";
          return (
            <View style={[styles.childCard, active && styles.childActive]}>
              <Pressable
                onPress={() => setSelected(item.id)}
                style={styles.childMain}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Avatar
                  label={initials(item.fullName) || "?"}
                  tone={index % 2 ? "teal" : "primary"}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.childName}>{item.fullName}</Text>
                  <Text style={styles.childMeta}>
                    {ageHint}
                    {item.code ? ` · ${item.code}` : ""}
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
              <Pressable
                style={styles.manageBtn}
                onPress={() => {
                  setSelected(item.id);
                  router.push({
                    pathname: "/(app)/child-profile",
                    params: { patientId: item.id },
                  });
                }}
                accessibilityLabel={`Ver e editar ${item.fullName}`}
              >
                <Text style={styles.manageText}>Ficha</Text>
                <ChevronRight size={16} color={colors.primary} />
              </Pressable>
            </View>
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

      <BottomSheet
        visible={showForm}
        onClose={() => {
          setShowForm(false);
          setError(null);
        }}
        title="Nova criança"
      >
        <Text style={styles.sheetHint}>
          Preencha os dados básicos. Em seguida você pode complementar o perfil clínico e escolher o
          que acompanhar.
        </Text>
        <Field
          label="Nome completo"
          value={form.fullName}
          onChangeText={(fullName) => setForm((f) => ({ ...f, fullName }))}
          autoComplete="name"
        />
        <DateField
          label="Nascimento"
          value={form.birthDate}
          onChangeText={(birthDate) => setForm((f) => ({ ...f, birthDate }))}
        />
        <OptionSelect
          label="Sexo"
          value={form.sex}
          options={SEX_OPTIONS}
          onChange={(sex) => setForm((f) => ({ ...f, sex }))}
        />
        <MunicipalityFields
          uf={form.uf}
          municipality={form.municipality}
          onChangeUf={(uf) => setForm((f) => ({ ...f, uf }))}
          onChangeMunicipality={(municipality) => setForm((f) => ({ ...f, municipality }))}
          required
        />
        <Field
          label="Nome do contato de emergência"
          value={form.emergencyName}
          onChangeText={(emergencyName) => setForm((f) => ({ ...f, emergencyName }))}
          placeholder="Quem avisar em emergência"
        />
        <PhoneField
          label="Telefone do contato"
          value={form.emergencyPhone}
          onChangeText={(emergencyPhone) => setForm((f) => ({ ...f, emergencyPhone }))}
        />
        <Field
          label="Parentesco (opcional)"
          value={form.emergencyRelation}
          onChangeText={(emergencyRelation) => setForm((f) => ({ ...f, emergencyRelation }))}
          placeholder="Mãe, pai, avó…"
        />
        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: 16, marginBottom: 24 }}>
          <Button
            label={createMutation.isPending ? "Salvando…" : "Salvar e continuar"}
            onPress={() => {
              setError(null);
              if (!canCreate) {
                setError(
                  "Preencha nome, nascimento (DD/MM/AAAA), estado, município, contato e telefone.",
                );
                return;
              }
              createMutation.mutate();
            }}
            disabled={createMutation.isPending}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: space.lg,
      paddingTop: space.sm,
    },
    empty: { color: c.muted, fontSize: 12, textAlign: "center", marginTop: 40 },
    childCard: {
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 18,
      backgroundColor: c.card,
      overflow: "hidden",
    },
    childActive: { borderColor: c.primary, backgroundColor: c.primarySoft },
    childMain: {
      flexDirection: "row",
      gap: 13,
      alignItems: "center",
      padding: 16,
    },
    childName: { fontSize: 14, fontWeight: "700", color: c.textStrong },
    childMeta: { fontSize: 10, color: c.muted, marginTop: 2 },
    tag: {
      alignSelf: "flex-start",
      marginTop: 6,
      fontSize: 8,
      color: c.primary,
      paddingVertical: 3,
      paddingHorizontal: 6,
      backgroundColor: c.card,
      borderRadius: 5,
      overflow: "hidden",
    },
    check: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.primary,
    },
    manageBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 4,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    manageText: { fontSize: 12, fontWeight: "700", color: c.primary },
    addCard: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
      borderRadius: 18,
      padding: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 4,
    },
    addText: { color: c.primary, fontWeight: "600", fontSize: 13 },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      padding: 20,
      paddingBottom: 28,
      backgroundColor: c.tabBar,
      borderTopWidth: 1,
      borderTopColor: c.tabBarBorder,
    },
    sheetHint: { fontSize: 12, color: c.muted, marginBottom: 8, lineHeight: 18 },
  });
}
