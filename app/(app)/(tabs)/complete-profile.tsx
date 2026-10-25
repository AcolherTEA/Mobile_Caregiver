import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { authErrorMessage } from "../../../src/api/auth";
import { getPatient, listClinicalCatalog, updatePatient } from "../../../src/api/patients";
import type {
  AllergyBody,
  AllergyType,
  AutismSupportLevel,
  ClinicalTraitBody,
  PatientSex,
} from "../../../src/api/types";
import { Button, ErrorText, Field, Loading, Muted, Title } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

const PLACEHOLDERS = new Set(["a definir", "pendente", "a_definir"]);

function cleanPlaceholder(value?: string | null) {
  if (!value || !value.trim()) return "";
  if (PLACEHOLDERS.has(value.trim().toLowerCase())) return "";
  return value;
}

export default function CompleteProfileScreen() {
  const { patientId: paramId } = useLocalSearchParams<{ patientId: string }>();
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = paramId || selectedId;
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [municipality, setMunicipality] = useState("");
  const [sex, setSex] = useState<PatientSex>("NOT_INFORMED");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("");
  const [notes, setNotes] = useState("");
  const [diagnosisConfirmed, setDiagnosisConfirmed] = useState(false);
  const [diagnosisDate, setDiagnosisDate] = useState("");
  const [supportLevel, setSupportLevel] = useState<AutismSupportLevel>("NOT_INFORMED");
  const [selectedTraitCodes, setSelectedTraitCodes] = useState<Set<string>>(new Set());
  const [allergies, setAllergies] = useState<AllergyBody[]>([]);
  const [allergySubstance, setAllergySubstance] = useState("");
  const [allergyType, setAllergyType] = useState<AllergyType>("FOOD");
  const [error, setError] = useState<string | null>(null);

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });
  const catalogQuery = useQuery({
    queryKey: ["clinical-catalog"],
    queryFn: listClinicalCatalog,
  });

  useEffect(() => {
    const p = patientQuery.data;
    if (!p) return;
    setFullName(p.fullName ?? "");
    setBirthDate(p.birthDate ?? "");
    setMunicipality(cleanPlaceholder(p.municipality));
    setSex(p.sex ?? "NOT_INFORMED");
    setEmergencyName(cleanPlaceholder(p.emergencyContactName));
    setEmergencyPhone(cleanPlaceholder(p.emergencyContactPhone));
    setEmergencyRelation(p.emergencyContactRelation ?? "");
    setNotes(p.notes ?? "");
    setDiagnosisConfirmed(p.clinicalProfile?.diagnosisConfirmed ?? false);
    setDiagnosisDate(p.clinicalProfile?.diagnosisDate ?? "");
    setSupportLevel(p.clinicalProfile?.autismSupportLevel ?? "NOT_INFORMED");
    setSelectedTraitCodes(
      new Set(
        (p.clinicalTraits ?? [])
          .map((t) => t.catalogCode)
          .filter((c): c is string => !!c),
      ),
    );
    setAllergies(
      (p.allergies ?? []).map((a) => ({
        allergyType: a.allergyType,
        substance: a.substance,
        reactionNotes: a.reactionNotes,
        observedFrom: a.observedFrom,
      })),
    );
  }, [patientQuery.data]);

  const catalogByCategory = useMemo(() => {
    const items = catalogQuery.data ?? [];
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return map;
  }, [catalogQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      const traits: ClinicalTraitBody[] = [...selectedTraitCodes].map((code) => {
        const item = (catalogQuery.data ?? []).find((c) => c.code === code);
        return {
          catalogCode: code,
          category: item?.category,
        };
      });
      return updatePatient(patientId, {
        fullName: fullName.trim(),
        birthDate,
        municipality: municipality.trim(),
        sex,
        emergencyContactName: emergencyName.trim(),
        emergencyContactPhone: emergencyPhone.trim(),
        emergencyContactRelation: emergencyRelation.trim() || undefined,
        notes: notes.trim() || undefined,
        clinicalProfile: {
          diagnosisConfirmed,
          diagnosisDate: diagnosisDate || null,
          autismSupportLevel: supportLevel,
        },
        clinicalTraits: traits,
        allergies,
      });
    },
    onSuccess: async (patient) => {
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      setSelected(patient.id);
      if (patient.profileStatus === "COMPLETE") {
        router.replace("/(app)/(tabs)/tracking");
      } else {
        router.replace("/(app)/(tabs)/home");
      }
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <View style={styles.screen}>
        <Muted>Selecione uma criança.</Muted>
        <Button label="Ir para crianças" onPress={() => router.replace("/(app)/(tabs)/children")} />
      </View>
    );
  }
  if (patientQuery.isLoading || catalogQuery.isLoading) return <Loading />;

  const locked = new Set(patientQuery.data?.lockedFields ?? []);
  const missing = new Set(patientQuery.data?.missingFields ?? []);
  const lock = (field: string) => locked.has(field);

  const toggleTrait = (code: string) => {
    setSelectedTraitCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <Title>Completar cadastro</Title>
      <Muted>
        Campos já registrados pelo médico aparecem bloqueados. Preencha só o que falta
        {missing.size ? ` (${[...missing].join(", ")})` : ""}.
      </Muted>
      <ErrorText>{error}</ErrorText>

      <Field label="Nome" value={fullName} onChangeText={setFullName} editable={!lock("fullName")} />
      <Field
        label="Nascimento (AAAA-MM-DD)"
        value={birthDate}
        onChangeText={setBirthDate}
        editable={!lock("birthDate")}
      />
      <Field
        label={`Município *${lock("municipality") ? " (bloqueado)" : ""}`}
        value={municipality}
        onChangeText={setMunicipality}
        editable={!lock("municipality")}
      />
      <Field
        label="Sexo (MALE/FEMALE/INTERSEX/NOT_INFORMED)"
        value={sex}
        onChangeText={(v) => setSex(v as PatientSex)}
        autoCapitalize="characters"
        editable={!lock("sex")}
      />
      <Field
        label={`Contato de emergência *${lock("emergencyContactName") ? " (bloqueado)" : ""}`}
        value={emergencyName}
        onChangeText={setEmergencyName}
        editable={!lock("emergencyContactName")}
      />
      <Field
        label={`Telefone do contato *${lock("emergencyContactPhone") ? " (bloqueado)" : ""}`}
        keyboardType="phone-pad"
        value={emergencyPhone}
        onChangeText={setEmergencyPhone}
        editable={!lock("emergencyContactPhone")}
      />
      <Field label="Parentesco" value={emergencyRelation} onChangeText={setEmergencyRelation} />
      <Field label="Observações" value={notes} onChangeText={setNotes} />

      <Text style={styles.section}>Perfil clínico</Text>
      <Pressable style={styles.row} onPress={() => setDiagnosisConfirmed((v) => !v)}>
        <Text style={styles.rowText}>
          {diagnosisConfirmed ? "☑" : "☐"} Diagnóstico confirmado
        </Text>
      </Pressable>
      <Field
        label="Data do diagnóstico (AAAA-MM-DD)"
        value={diagnosisDate}
        onChangeText={setDiagnosisDate}
      />
      <Field
        label="Nível de suporte (LEVEL_1/2/3/NOT_INFORMED)"
        value={supportLevel}
        onChangeText={(v) => setSupportLevel(v as AutismSupportLevel)}
        autoCapitalize="characters"
      />

      <Text style={styles.section}>Características (catálogo)</Text>
      {[...catalogByCategory.entries()].map(([category, items]) => (
        <View key={category} style={styles.block}>
          <Text style={styles.category}>{category}</Text>
          {items.map((item) => {
            const on = selectedTraitCodes.has(item.code);
            return (
              <Pressable
                key={item.code}
                onPress={() => toggleTrait(item.code)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{item.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Text style={styles.section}>Alergias</Text>
      {allergies.map((a, index) => (
        <View key={`${a.substance}-${index}`} style={styles.allergyRow}>
          <Text style={styles.rowText}>
            {a.allergyType}: {a.substance}
          </Text>
          <Pressable
            onPress={() => setAllergies((prev) => prev.filter((_, i) => i !== index))}
          >
            <Text style={styles.remove}>Remover</Text>
          </Pressable>
        </View>
      ))}
      <Field
        label="Tipo (MEDICATION/FOOD/ENVIRONMENTAL/CONTACT/INSECT/OTHER)"
        value={allergyType}
        onChangeText={(v) => setAllergyType(v as AllergyType)}
        autoCapitalize="characters"
      />
      <Field label="Substância" value={allergySubstance} onChangeText={setAllergySubstance} />
      <Button
        label="Adicionar alergia"
        secondary
        onPress={() => {
          if (!allergySubstance.trim()) return;
          setAllergies((prev) => [
            ...prev,
            { allergyType, substance: allergySubstance.trim() },
          ]);
          setAllergySubstance("");
        }}
      />

      <Button
        label={saveMutation.isPending ? "Salvando…" : "Salvar e concluir"}
        onPress={() => saveMutation.mutate()}
        disabled={saveMutation.isPending}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg, gap: space.sm, backgroundColor: colors.bg },
  section: {
    marginTop: 12,
    fontWeight: "800",
    color: colors.primaryDark,
    fontSize: 13,
  },
  row: { paddingVertical: 8 },
  rowText: { color: colors.text, fontWeight: "600" },
  block: { gap: 6 },
  category: { fontSize: 12, color: colors.muted, fontWeight: "700" },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 10,
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { color: colors.text },
  chipTextOn: { color: colors.primaryDark, fontWeight: "700" },
  allergyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  remove: { color: colors.danger, fontWeight: "700" },
});
