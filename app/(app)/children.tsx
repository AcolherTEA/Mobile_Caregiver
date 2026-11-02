import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { Bell, ChevronRight, Plus } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { listMonitors } from "../../src/api/diary";
import { MAX_PAGE_SIZE, pageContent } from "../../src/api/pagination";
import { createPatient, listPatients } from "../../src/api/patients";
import type { PatientSex } from "../../src/api/types";
import { getCaregiverUpdateSummary } from "../../src/api/updates";
import { useToast } from "../../src/components/Toast";
import { PageSkeleton } from "../../src/components/Skeleton";
import { UnreadDot } from "../../src/components/UnreadDot";
import {
  Avatar,
  BottomSheet,
  Button,
  DateField,
  ErrorText,
  Field,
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
    emergencyEmail: "",
  };
}

export default function ChildrenScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const toast = useToast();
  const queryClient = useQueryClient();
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(resetCreateForm);

  const patientsQuery = useQuery({
    queryKey: ["patients"],
    queryFn: () => listPatients({ size: MAX_PAGE_SIZE }),
  });

  const updatesSummary = useQuery({
    queryKey: ["caregiver-updates-summary"],
    queryFn: getCaregiverUpdateSummary,
  });

  useFocusEffect(
    useCallback(() => {
      void updatesSummary.refetch();
    }, [updatesSummary.refetch]),
  );

  const totalUnread = updatesSummary.data?.totalUnread ?? 0;
  const unreadByPatient = updatesSummary.data?.byPatientId ?? {};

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
        emergencyContactEmail: form.emergencyEmail.trim() || undefined,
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
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  const canCreate =
    form.fullName.trim().length > 1 &&
    !!dateBrToIso(form.birthDate) &&
    isValidMunicipality(form.municipality, form.uf) &&
    form.emergencyName.trim().length > 1 &&
    phoneBrToDigits(form.emergencyPhone).length >= 10;

  const continueWith = async (patientId: string) => {
    setSelected(patientId);
    const patient = pageContent(patientsQuery.data).find((p) => p.id === patientId);
    if (patient && needsCaregiverDemographics(patient)) {
      router.push({ pathname: "/(app)/complete-profile", params: { patientId } });
      return;
    }
    try {
      const monitors = await listMonitors(patientId);
      const active = monitors.some((m) => m.active && m.cadence !== "ADHOC");
      if (!active) {
        router.replace({ pathname: "/(app)/tracking", params: { next: "tracking" } });
        return;
      }
    } catch {
      router.replace({ pathname: "/(app)/tracking", params: { next: "tracking" } });
      return;
    }
    router.replace("/(app)/(tabs)/home");
  };

  useEffect(() => {
    const patients = pageContent(patientsQuery.data);
    if (!selectedId && patients.length === 1) {
      setSelected(patients[0].id);
    }
  }, [patientsQuery.data, selectedId, setSelected]);

  if (patientsQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading
          title="Crianças"
          subtitle="Escolha a criança para continuar. O médico pode ter enviado o convite."
        />
        <PageSkeleton variant="list" />
      </SafeAreaView>
    );
  }

  const patientRows = pageContent(patientsQuery.data);
  const searchNorm = search.trim().toLowerCase();
  const filteredRows = searchNorm
    ? patientRows.filter((p) => p.fullName.toLowerCase().includes(searchNorm))
    : patientRows;
  const selected = patientRows.find((p) => p.id === selectedId);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="Crianças"
        subtitle="Escolha a criança para continuar. O médico pode ter enviado o convite."
      />
      <ErrorText>{patientsQuery.error ? authErrorMessage(patientsQuery.error) : null}</ErrorText>

      <Pressable
        style={styles.updatesBtn}
        onPress={() => router.push("/(app)/updates")}
        accessibilityRole="button"
        accessibilityLabel="Atualizações"
      >
        <View style={styles.updatesIconWrap}>
          <Bell size={18} color={colors.primary} />
          <UnreadDot visible={totalUnread > 0} style={styles.updatesDot} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.updatesTitle}>Atualizações</Text>
          <Text style={styles.updatesHint}>
            Consultas e mudanças no perfil clínico
          </Text>
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>

      <Pressable
        style={styles.addCard}
        onPress={() => setShowForm(true)}
        accessibilityRole="button"
        accessibilityLabel="Adicionar criança"
      >
        <Plus size={22} color={colors.primary} />
        <Text style={styles.addText}>Adicionar criança</Text>
      </Pressable>

      <Text style={styles.sectionLabel}>Minhas crianças</Text>
      <Field
        label="Buscar pelo nome"
        value={search}
        onChangeText={setSearch}
        placeholder="Digite o nome"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <FlatList
        data={filteredRows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 120, paddingTop: 8 }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {patientRows.length === 0
              ? "Nenhuma criança ainda. Cadastre ou aguarde o convite do médico."
              : "Nenhuma criança com esse nome."}
          </Text>
        }
        renderItem={({ item, index }) => {
          const active = item.id === selectedId;
          const needComplete = needsCaregiverDemographics(item);
          const childUnread = (unreadByPatient[item.id] ?? 0) > 0;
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
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    if (childUnread) {
                      router.push({
                        pathname: "/(app)/updates",
                        params: { patientId: item.id },
                      });
                    } else {
                      setSelected(item.id);
                    }
                  }}
                  accessibilityLabel={
                    childUnread
                      ? `Atualizações de ${item.fullName}`
                      : undefined
                  }
                >
                  <Avatar
                    label={initials(item.fullName) || "?"}
                    tone={index % 2 ? "teal" : "primary"}
                  />
                  <UnreadDot visible={childUnread} style={styles.childDot} />
                </Pressable>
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
              <View style={styles.manageRow}>
                {childUnread ? (
                  <Pressable
                    style={styles.updatesLink}
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/updates",
                        params: { patientId: item.id },
                      })
                    }
                    accessibilityLabel={`Ver atualizações de ${item.fullName}`}
                  >
                    <Bell size={14} color={colors.danger} />
                    <Text style={styles.updatesLinkText}>Novidades</Text>
                  </Pressable>
                ) : (
                  <View />
                )}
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
            </View>
          );
        }}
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
        onClose={() => setShowForm(false)}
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
          label="E-mail do contato (opcional)"
          value={form.emergencyEmail}
          onChangeText={(emergencyEmail) => setForm((f) => ({ ...f, emergencyEmail }))}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="Para aviso por e-mail na crise"
        />
        <Field
          label="Parentesco (opcional)"
          value={form.emergencyRelation}
          onChangeText={(emergencyRelation) => setForm((f) => ({ ...f, emergencyRelation }))}
          placeholder="Mãe, pai, avó…"
        />
        <View style={{ marginTop: 16, marginBottom: 24 }}>
          <Button
            label={createMutation.isPending ? "Salvando…" : "Salvar e continuar"}
            onPress={() => {
              if (!canCreate) {
                toast.error(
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
    manageRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
      paddingLeft: 16,
    },
    updatesLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 10,
    },
    updatesLinkText: { fontSize: 12, fontWeight: "700", color: c.danger },
    manageBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 4,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    manageText: { fontSize: 12, fontWeight: "700", color: c.primary },
    updatesBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      marginBottom: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
    },
    updatesIconWrap: { position: "relative", padding: 2 },
    updatesDot: { position: "absolute", top: 0, right: 0 },
    updatesTitle: { fontSize: 14, fontWeight: "700", color: c.textStrong },
    updatesHint: { fontSize: 11, color: c.muted, marginTop: 2 },
    sectionLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: c.muted,
      marginBottom: 8,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    childDot: { position: "absolute", top: -1, right: -1 },
    addCard: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
      borderRadius: 18,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginBottom: 12,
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
