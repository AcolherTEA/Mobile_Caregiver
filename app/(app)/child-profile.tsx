import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { downloadAndSharePatientReport } from "../../src/api/patientReport";
import { getPatient, updatePatient } from "../../src/api/patients";
import type { AutismSupportLevel, PatientSex } from "../../src/api/types";
import { LaudoManager } from "../../src/components/LaudoManager";
import { PageSkeleton } from "../../src/components/Skeleton";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  DateField,
  Field,
  KeyboardForm,
  MunicipalityFields,
  Muted,
  OptionSelect,
  PageHeading,
  PhoneField,
} from "../../src/components/ui";
import {
  formatMunicipality,
  isValidMunicipality,
  resolveStoredMunicipality,
} from "../../src/data/brazilLocations";
import { dateBrToIso, isoToDateBr, maskPhoneBr, phoneBrToDigits } from "../../src/lib/masks";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type Tab = "dados" | "clinico" | "laudo";

const SEX_OPTIONS: Array<{ value: PatientSex; label: string }> = [
  { value: "FEMALE", label: "Feminino" },
  { value: "MALE", label: "Masculino" },
  { value: "INTERSEX", label: "Intersexo" },
  { value: "NOT_INFORMED", label: "Prefiro não informar" },
];

const SUPPORT_OPTIONS: Array<{ value: AutismSupportLevel; label: string }> = [
  { value: "LEVEL_1", label: "Nível 1" },
  { value: "LEVEL_2", label: "Nível 2" },
  { value: "LEVEL_3", label: "Nível 3" },
  { value: "NOT_INFORMED", label: "Não informado" },
];

export default function ChildProfileScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { patientId: paramId } = useLocalSearchParams<{ patientId?: string }>();
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = paramId || selectedId;
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>("dados");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [uf, setUf] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [sex, setSex] = useState<PatientSex>("NOT_INFORMED");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("");
  const [emergencyEmail, setEmergencyEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [diagnosisConfirmed, setDiagnosisConfirmed] = useState(false);
  const [diagnosisDate, setDiagnosisDate] = useState("");
  const [supportLevel, setSupportLevel] = useState<AutismSupportLevel>("NOT_INFORMED");
  const [sharingReport, setSharingReport] = useState(false);

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });

  useEffect(() => {
    if (patientId) setSelected(patientId);
  }, [patientId, setSelected]);

  useEffect(() => {
    const p = patientQuery.data;
    if (!p) return;
    setFullName(p.fullName ?? "");
    setBirthDate(isoToDateBr(p.birthDate));
    const resolved = p.municipality ? resolveStoredMunicipality(p.municipality) : null;
    if (resolved) {
      setUf(resolved.uf);
      setMunicipality(resolved.name);
    } else {
      setUf("");
      setMunicipality("");
    }
    setSex(p.sex ?? "NOT_INFORMED");
    setEmergencyName(p.emergencyContactName ?? "");
    setEmergencyPhone(maskPhoneBr(p.emergencyContactPhone ?? ""));
    setEmergencyRelation(p.emergencyContactRelation ?? "");
    setEmergencyEmail(p.emergencyContactEmail?.trim() ?? "");
    setNotes(p.notes ?? "");
    setDiagnosisConfirmed(p.clinicalProfile?.diagnosisConfirmed ?? false);
    setDiagnosisDate(isoToDateBr(p.clinicalProfile?.diagnosisDate ?? null));
    setSupportLevel(p.clinicalProfile?.autismSupportLevel ?? "NOT_INFORMED");
  }, [patientQuery.data]);

  const locked = useMemo(
    () => new Set(patientQuery.data?.lockedFields ?? []),
    [patientQuery.data?.lockedFields],
  );
  const lock = (field: string) => locked.has(field);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!patientId) throw new Error("Criança não selecionada.");
      const birthIso = dateBrToIso(birthDate);
      if (!birthIso) throw new Error("Data de nascimento inválida.");
      const diagnosisIso = diagnosisDate ? dateBrToIso(diagnosisDate) : null;
      if (diagnosisConfirmed && diagnosisDate && !diagnosisIso) {
        throw new Error("Data do diagnóstico inválida.");
      }
      // CHD-001
      if (diagnosisConfirmed && !diagnosisIso) {
        throw new Error("Informe a data do diagnóstico quando o diagnóstico estiver confirmado.");
      }
      const p = patientQuery.data;
      // DIA-001: campos locked reenviam valor do servidor.
      let phone: string;
      if (lock("emergencyContactPhone")) {
        phone = (p?.emergencyContactPhone ?? "").trim();
      } else {
        phone = phoneBrToDigits(emergencyPhone);
        if (phone.length < 10) throw new Error("Telefone do contato inválido.");
      }
      let municipalityValue: string;
      if (lock("municipality")) {
        municipalityValue = (p?.municipality ?? "").trim();
        if (!municipalityValue) throw new Error("Município bloqueado ausente.");
      } else if (isValidMunicipality(municipality, uf)) {
        municipalityValue = formatMunicipality(municipality, uf);
      } else {
        throw new Error("Selecione um município válido.");
      }
      const emergencyNameValue = lock("emergencyContactName")
        ? (p?.emergencyContactName ?? "").trim()
        : emergencyName.trim();
      return updatePatient(patientId, {
        fullName: fullName.trim(),
        birthDate: birthIso,
        municipality: municipalityValue,
        sex,
        emergencyContactName: emergencyNameValue,
        emergencyContactPhone: phone,
        emergencyContactRelation: emergencyRelation.trim() || undefined,
        emergencyContactEmail: emergencyEmail.trim() || undefined,
        notes: notes.trim() || undefined,
        clinicalProfile: {
          diagnosisConfirmed,
          diagnosisDate: diagnosisIso,
          autismSupportLevel: supportLevel,
        },
        clinicalTraits: (p?.clinicalTraits ?? []).map((t) => ({
          catalogCode: t.catalogCode,
          category: t.category ?? undefined,
          customLabel: t.customLabel,
          notes: t.notes,
          observedFrom: t.observedFrom,
        })),
        allergies: (p?.allergies ?? []).map((a) => ({
          allergyType: a.allergyType,
          substance: a.substance,
          reactionNotes: a.reactionNotes,
          observedFrom: a.observedFrom,
        })),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      toast.success("Ficha salva.");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <PageHeading title="Ficha da criança" onBack={() => router.back()} />
        <Muted>Selecione uma criança.</Muted>
        <Button label="Crianças" onPress={() => router.replace("/(app)/children")} />
      </SafeAreaView>
    );
  }

  if (patientQuery.isLoading) {
    return (
      <PageSkeleton
        variant="form"
        title="Ficha da criança"
        onBack={() => router.back()}
      />
    );
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "dados", label: "Dados" },
    { id: "clinico", label: "Clínico" },
    { id: "laudo", label: "Laudo" },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardForm contentContainerStyle={styles.scroll}>
        <PageHeading
          title={patientQuery.data?.fullName ?? "Ficha da criança"}
          subtitle={
            patientQuery.data?.code
              ? `Código ${patientQuery.data.code}`
              : "Visualizar e editar informações"
          }
          onBack={() => router.back()}
        />

        <View style={styles.tabs}>
          {tabs.map((t) => {
            const on = tab === t.id;
            return (
              <Pressable
                key={t.id}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => setTab(t.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "dados" ? (
          <View style={styles.panel}>
            <Field label="Nome completo" value={fullName} onChangeText={setFullName} />
            <DateField label="Nascimento" value={birthDate} onChangeText={setBirthDate} />
            <OptionSelect label="Sexo" value={sex} options={SEX_OPTIONS} onChange={setSex} />
            <MunicipalityFields
              uf={uf}
              municipality={municipality}
              onChangeUf={setUf}
              onChangeMunicipality={setMunicipality}
              required
              disabled={lock("municipality")}
            />
            <Field
              label={`Contato de emergência${lock("emergencyContactName") ? " (bloqueado)" : ""}`}
              value={emergencyName}
              onChangeText={setEmergencyName}
              editable={!lock("emergencyContactName")}
            />
            <PhoneField
              label={`Telefone do contato${lock("emergencyContactPhone") ? " (bloqueado)" : ""}`}
              value={emergencyPhone}
              onChangeText={setEmergencyPhone}
              editable={!lock("emergencyContactPhone")}
            />
            <Field
              label="E-mail do contato (opcional)"
              value={emergencyEmail}
              onChangeText={setEmergencyEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Para aviso por e-mail na crise"
            />
            <Field
              label="Parentesco"
              value={emergencyRelation}
              onChangeText={setEmergencyRelation}
            />
            <Field label="Observações" value={notes} onChangeText={setNotes} />
            <Button
              label={saveMutation.isPending ? "Salvando…" : "Salvar dados"}
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            />
            <Button
              label={sharingReport ? "Gerando PDF…" : "Compartilhar relatório (PDF)"}
              secondary
              disabled={sharingReport || !patientId}
              onPress={() => {
                if (!patientId) return;
                setSharingReport(true);
                void downloadAndSharePatientReport(patientId)
                  .then(() => toast.success("Relatório pronto para compartilhar."))
                  .catch((err) => toast.error(authErrorMessage(err) || "Falha ao gerar PDF."))
                  .finally(() => setSharingReport(false));
              }}
            />
          </View>
        ) : null}

        {tab === "clinico" ? (
          <View style={styles.panel}>
            <Pressable
              style={styles.checkRow}
              onPress={() => setDiagnosisConfirmed((v) => !v)}
            >
              <Text style={styles.checkText}>
                {diagnosisConfirmed ? "☑" : "☐"} Diagnóstico confirmado
              </Text>
            </Pressable>
            <DateField
              label="Data do diagnóstico"
              value={diagnosisDate}
              onChangeText={setDiagnosisDate}
            />
            <OptionSelect
              label="Nível de suporte TEA"
              value={supportLevel}
              options={SUPPORT_OPTIONS}
              onChange={setSupportLevel}
            />
            <Muted>
              Comorbidades, estereotipias e alergias ficam no perfil clínico completo.
            </Muted>
            <Button
              label="Editar saúde e comportamento"
              secondary
              onPress={() =>
                router.push({
                  pathname: "/(app)/complete-profile",
                  params: { patientId },
                })
              }
            />
            <Button
              label={saveMutation.isPending ? "Salvando…" : "Salvar clínico"}
              onPress={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            />
          </View>
        ) : null}

        {tab === "laudo" ? (
          <View style={styles.panel}>
            {!diagnosisConfirmed ? (
              <Muted>
                Marque “Diagnóstico confirmado” na aba Clínico para anexar o laudo (PDF, PNG ou
                JPEG).
              </Muted>
            ) : null}
            <LaudoManager patientId={patientId} canUpload={diagnosisConfirmed} compact />
            {!diagnosisConfirmed ? (
              <Button
                label="Ir para clínico"
                secondary
                onPress={() => setTab("clinico")}
              />
            ) : null}
          </View>
        ) : null}
      </KeyboardForm>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: {
      paddingHorizontal: space.lg,
      paddingBottom: 40,
      gap: 12,
    },
    tabs: {
      flexDirection: "row",
      gap: 6,
      padding: 4,
      borderRadius: 14,
      backgroundColor: c.soft,
      borderWidth: 1,
      borderColor: c.line,
    },
    tab: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: "center",
    },
    tabOn: { backgroundColor: c.primary },
    tabText: { fontSize: 13, fontWeight: "700", color: c.muted },
    tabTextOn: { color: c.onPrimary },
    panel: {
      gap: 12,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
    },
    checkRow: { paddingVertical: 4 },
    checkText: { fontSize: 14, fontWeight: "600", color: c.textStrong },
  });
}
