import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { authErrorMessage } from "../../src/api/auth";
import { getPatient, listClinicalCatalog, updatePatient } from "../../src/api/patients";
import type {
  AllergyBody,
  AllergyType,
  AutismSupportLevel,
  ClinicalCatalogCategory,
  ClinicalTraitBody,
  PatientSex,
} from "../../src/api/types";
import {
  ALLERGY_TYPE_LABEL,
  CLINICAL_CATEGORY_ADD,
  CLINICAL_CATEGORY_CUSTOM_LABEL,
  CLINICAL_CATEGORY_HINT,
  CLINICAL_CATEGORY_LABEL,
  CLINICAL_CATEGORY_ORDER,
} from "../../src/clinicalLabels";
import { LaudoManager, uploadPendingLaudo } from "../../src/components/LaudoManager";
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
import type { LaudoFile } from "../../src/lib/laudo";
import { dateBrToIso, isoToDateBr, maskPhoneBr, phoneBrToDigits } from "../../src/lib/masks";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const PLACEHOLDERS = new Set(["a definir", "pendente", "a_definir"]);

type CustomTrait = {
  key: string;
  category: ClinicalCatalogCategory;
  label: string;
};

function cleanPlaceholder(value?: string | null) {
  if (!value || !value.trim()) return "";
  if (PLACEHOLDERS.has(value.trim().toLowerCase())) return "";
  return value;
}

export default function CompleteProfileScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { patientId: paramId, next } = useLocalSearchParams<{
    patientId: string;
    next?: string;
  }>();
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = paramId || selectedId;
  const toast = useToast();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [uf, setUf] = useState("");
  const [municipality, setMunicipality] = useState("");
  /** Valor legado (texto livre) quando não casa com o catálogo IBGE. */
  const [legacyMunicipality, setLegacyMunicipality] = useState<string | null>(null);
  const [sex, setSex] = useState<PatientSex>("NOT_INFORMED");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("");
  const [emergencyEmail, setEmergencyEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [diagnosisConfirmed, setDiagnosisConfirmed] = useState(false);
  const [diagnosisDate, setDiagnosisDate] = useState("");
  const [supportLevel, setSupportLevel] = useState<AutismSupportLevel>("NOT_INFORMED");
  const [selectedTraitCodes, setSelectedTraitCodes] = useState<Set<string>>(new Set());
  const [customTraits, setCustomTraits] = useState<CustomTrait[]>([]);
  const [customDraft, setCustomDraft] = useState<Partial<Record<ClinicalCatalogCategory, string>>>(
    {},
  );
  const [allergies, setAllergies] = useState<AllergyBody[]>([]);
  const [allergySubstance, setAllergySubstance] = useState("");
  const [allergyType, setAllergyType] = useState<AllergyType>("FOOD");
  const [pendingLaudo, setPendingLaudo] = useState<LaudoFile | null>(null);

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
    setBirthDate(isoToDateBr(p.birthDate));
    {
      const raw = cleanPlaceholder(p.municipality);
      const resolved = raw ? resolveStoredMunicipality(raw) : null;
      if (resolved) {
        setUf(resolved.uf);
        setMunicipality(resolved.name);
        setLegacyMunicipality(null);
      } else if (raw) {
        setUf("");
        setMunicipality("");
        setLegacyMunicipality(raw);
      } else {
        setUf("");
        setMunicipality("");
        setLegacyMunicipality(null);
      }
    }
    setSex(p.sex ?? "NOT_INFORMED");
    setEmergencyName(cleanPlaceholder(p.emergencyContactName));
    setEmergencyPhone(maskPhoneBr(cleanPlaceholder(p.emergencyContactPhone)));
    setEmergencyRelation(p.emergencyContactRelation ?? "");
    setEmergencyEmail(p.emergencyContactEmail?.trim() ?? "");
    setNotes(p.notes ?? "");
    setDiagnosisConfirmed(p.clinicalProfile?.diagnosisConfirmed ?? false);
    setDiagnosisDate(isoToDateBr(p.clinicalProfile?.diagnosisDate));
    setSupportLevel(p.clinicalProfile?.autismSupportLevel ?? "NOT_INFORMED");

    const codes = new Set<string>();
    const customs: CustomTrait[] = [];
    for (const t of p.clinicalTraits ?? []) {
      if (t.catalogCode) {
        codes.add(t.catalogCode);
      } else if (t.customLabel && t.category) {
        customs.push({
          key: `custom:${t.category}:${t.customLabel.trim().toLowerCase()}`,
          category: t.category,
          label: t.customLabel.trim(),
        });
      }
    }
    setSelectedTraitCodes(codes);
    setCustomTraits(customs);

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
    const map = new Map<ClinicalCatalogCategory, typeof items>();
    for (const item of items) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return map;
  }, [catalogQuery.data]);

  const setCategoryCodes = (category: ClinicalCatalogCategory, codes: string[]) => {
    const inCategory = new Set(
      (catalogByCategory.get(category) ?? []).map((item) => item.code),
    );
    setSelectedTraitCodes((prev) => {
      const next = new Set([...prev].filter((code) => !inCategory.has(code)));
      for (const code of codes) next.add(code);
      return next;
    });
  };

  const addCustomTrait = (category: ClinicalCatalogCategory) => {
    const label = (customDraft[category] ?? "").trim();
    if (!label) return;
    const key = `custom:${category}:${label.toLowerCase()}`;
    setCustomTraits((prev) => {
      if (prev.some((t) => t.key === key)) return prev;
      return [...prev, { key, category, label }];
    });
    setCustomDraft((prev) => ({ ...prev, [category]: "" }));
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId) throw new Error("Sem paciente");
      const birthIso = dateBrToIso(birthDate);
      if (!birthIso) throw new Error("Data de nascimento inválida. Use DD/MM/AAAA.");
      const diagnosisIso = diagnosisDate.trim() ? dateBrToIso(diagnosisDate) : null;
      if (diagnosisDate.trim() && !diagnosisIso) {
        throw new Error("Data do diagnóstico inválida. Use DD/MM/AAAA.");
      }
      // CHD-001: diagnóstico confirmado exige data no client.
      if (diagnosisConfirmed && !diagnosisIso) {
        throw new Error("Informe a data do diagnóstico quando o diagnóstico estiver confirmado.");
      }
      const lockedFields = new Set(patientQuery.data?.lockedFields ?? []);
      // Campos locked: reenviar o valor exato do servidor (sem reformatar → evita FIELD_LOCKED).
      let phone: string;
      if (lockedFields.has("emergencyContactPhone")) {
        phone = (patientQuery.data?.emergencyContactPhone ?? "").trim();
      } else {
        phone = phoneBrToDigits(emergencyPhone);
        if (phone.length < 10) throw new Error("Telefone do contato inválido.");
      }

      const traits: ClinicalTraitBody[] = [
        ...[...selectedTraitCodes].map((code) => {
          const item = (catalogQuery.data ?? []).find((c) => c.code === code);
          return {
            catalogCode: code,
            category: item?.category,
          };
        }),
        ...customTraits.map((t) => ({
          category: t.category,
          customLabel: t.label,
        })),
      ];

      let municipalityValue: string;
      if (lockedFields.has("municipality")) {
        municipalityValue = (patientQuery.data?.municipality ?? legacyMunicipality ?? "").trim();
        if (!municipalityValue) {
          throw new Error("Município bloqueado ausente. Atualize o app ou contate o suporte.");
        }
      } else if (isValidMunicipality(municipality, uf)) {
        municipalityValue = formatMunicipality(municipality, uf);
      } else {
        throw new Error("Selecione um município válido para o estado.");
      }

      const emergencyNameValue = lockedFields.has("emergencyContactName")
        ? (patientQuery.data?.emergencyContactName ?? "").trim()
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
        clinicalTraits: traits,
        allergies,
      });
    },
    onSuccess: async (patient) => {
      setSelected(patient.id);
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });

      if (diagnosisConfirmed && pendingLaudo) {
        try {
          await uploadPendingLaudo(patient.id, pendingLaudo);
          setPendingLaudo(null);
          await queryClient.invalidateQueries({ queryKey: ["attachments", patient.id] });
        } catch (err) {
          toast.error(
            `Cadastro salvo, mas o laudo não foi enviado: ${authErrorMessage(err)}. Anexe novamente na ficha.`,
          );
          router.replace({
            pathname: "/(app)/child-profile",
            params: { patientId: patient.id },
          });
          return;
        }
      }

      toast.success("Cadastro salvo.");
      if (next === "tracking") {
        router.replace({ pathname: "/(app)/tracking", params: { next: "tracking" } });
        return;
      }
      router.replace("/(app)/(tabs)/home");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <View style={styles.screen}>
        <Muted>Selecione uma criança.</Muted>
        <Button label="Ir para crianças" onPress={() => router.replace("/(app)/children")} />
      </View>
    );
  }
  if (patientQuery.isLoading || catalogQuery.isLoading) {
    return (
      <PageSkeleton
        variant="form"
        title="Completar cadastro"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else
            router.replace({
              pathname: "/(app)/child-profile",
              params: { patientId: patientId! },
            });
        }}
      />
    );
  }

  const locked = new Set(patientQuery.data?.lockedFields ?? []);
  const missing = new Set(patientQuery.data?.missingFields ?? []);
  const lock = (field: string) => locked.has(field);

  const categories = CLINICAL_CATEGORY_ORDER.filter(
    (cat) => (catalogByCategory.get(cat)?.length ?? 0) > 0 || true,
  );

  return (
    <KeyboardForm contentContainerStyle={styles.screen} style={{ backgroundColor: colors.bg }}>
      <PageHeading
        title="Completar cadastro"
        subtitle={
          missing.size
            ? `Campos já registrados pelo médico aparecem bloqueados. Preencha só o que falta (${[...missing].join(", ")}).`
            : "Campos já registrados pelo médico aparecem bloqueados. Preencha só o que falta."
        }
        onBack={() => {
          if (router.canGoBack()) router.back();
          else
            router.replace({
              pathname: "/(app)/child-profile",
              params: { patientId },
            });
        }}
      />
      <Field label="Nome" value={fullName} onChangeText={setFullName} editable={!lock("fullName")} />
      <DateField
        label="Nascimento"
        value={birthDate}
        onChangeText={setBirthDate}
        editable={!lock("birthDate")}
      />
      {lock("municipality") && legacyMunicipality ? (
        <Field
          label="Município * (bloqueado)"
          value={legacyMunicipality}
          editable={false}
        />
      ) : (
        <MunicipalityFields
          uf={uf}
          municipality={municipality}
          onChangeUf={(next) => {
            setUf(next);
            setLegacyMunicipality(null);
          }}
          onChangeMunicipality={(next) => {
            setMunicipality(next);
            setLegacyMunicipality(null);
          }}
          disabled={lock("municipality")}
          required
        />
      )}
      <OptionSelect
        label={`Sexo${lock("sex") ? " (bloqueado)" : ""}`}
        value={sex}
        options={[
          { value: "FEMALE", label: "Feminino" },
          { value: "MALE", label: "Masculino" },
          { value: "INTERSEX", label: "Intersexo" },
          { value: "NOT_INFORMED", label: "Prefiro não informar" },
        ]}
        onChange={setSex}
        disabled={lock("sex")}
      />
      <Field
        label={`Nome do contato de emergência *${lock("emergencyContactName") ? " (bloqueado)" : ""}`}
        value={emergencyName}
        onChangeText={setEmergencyName}
        editable={!lock("emergencyContactName")}
        placeholder="Quem avisar em emergência"
      />
      <PhoneField
        label={`Telefone do contato *${lock("emergencyContactPhone") ? " (bloqueado)" : ""}`}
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
      <Field label="Parentesco" value={emergencyRelation} onChangeText={setEmergencyRelation} />
      <Field label="Observações" value={notes} onChangeText={setNotes} />

      <SectionDivider styles={styles} />

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Perfil clínico</Text>
        <Pressable
          style={styles.row}
          onPress={() =>
            setDiagnosisConfirmed((v) => {
              const next = !v;
              if (!next) setPendingLaudo(null);
              return next;
            })
          }
        >
          <Text style={styles.rowText}>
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
          options={[
            { value: "LEVEL_1", label: "Nível 1" },
            { value: "LEVEL_2", label: "Nível 2" },
            { value: "LEVEL_3", label: "Nível 3" },
            { value: "NOT_INFORMED", label: "Não informado" },
          ]}
          onChange={setSupportLevel}
        />
        {diagnosisConfirmed ? (
          <LaudoManager
            patientId={patientId}
            pendingFile={pendingLaudo}
            onPendingChange={setPendingLaudo}
            compact
          />
        ) : null}
      </View>

      <SectionDivider styles={styles} />

      <Text style={styles.section}>Saúde e comportamento</Text>
      <Muted style={{ marginBottom: 8 }}>
        Escolha no seletor o que se aplica. Se não estiver na lista, escreva e adicione.
      </Muted>

      {categories.map((category, index) => {
        const items = catalogByCategory.get(category) ?? [];
        const options = items.map((item) => ({
          value: item.code,
          label: item.name,
          hint: item.description ?? undefined,
        }));
        const selectedInCategory = [...selectedTraitCodes].filter((code) =>
          items.some((item) => item.code === code),
        );
        const customs = customTraits.filter((t) => t.category === category);
        const title = CLINICAL_CATEGORY_LABEL[category];
        return (
          <View key={category}>
            {index > 0 ? <SectionDivider styles={styles} /> : null}
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>{title}</Text>
              <Muted>{CLINICAL_CATEGORY_HINT[category]}</Muted>
              <OptionSelect
                label="Selecionar"
                placeholder="Toque para escolher…"
                multiple
                options={options}
                values={selectedInCategory}
                onChangeMany={(codes) => setCategoryCodes(category, codes)}
              />
              {customs.length ? (
                <View style={styles.customWrap}>
                  {customs.map((t) => (
                    <View key={t.key} style={styles.customChip}>
                      <Text style={styles.customChipText}>{t.label}</Text>
                      <Pressable
                        onPress={() =>
                          setCustomTraits((prev) => prev.filter((x) => x.key !== t.key))
                        }
                        hitSlop={8}
                      >
                        <Text style={styles.remove}>Remover</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
              <Field
                label={CLINICAL_CATEGORY_CUSTOM_LABEL[category]}
                value={customDraft[category] ?? ""}
                onChangeText={(text) =>
                  setCustomDraft((prev) => ({ ...prev, [category]: text }))
                }
                placeholder="Escreva e toque em Adicionar"
              />
              <Button
                label={CLINICAL_CATEGORY_ADD[category]}
                secondary
                onPress={() => addCustomTrait(category)}
                disabled={!(customDraft[category] ?? "").trim()}
              />
            </View>
          </View>
        );
      })}

      <SectionDivider styles={styles} />

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Alergias</Text>
        {allergies.map((a, index) => (
          <View key={`${a.substance}-${index}`} style={styles.allergyRow}>
            <Text style={styles.rowText}>
              {ALLERGY_TYPE_LABEL[a.allergyType] ?? a.allergyType}: {a.substance}
            </Text>
            <Pressable onPress={() => setAllergies((prev) => prev.filter((_, i) => i !== index))}>
              <Text style={styles.remove}>Remover</Text>
            </Pressable>
          </View>
        ))}
        <OptionSelect
          label="Tipo de alergia"
          value={allergyType}
          options={(Object.keys(ALLERGY_TYPE_LABEL) as AllergyType[]).map((value) => ({
            value,
            label: ALLERGY_TYPE_LABEL[value],
          }))}
          onChange={setAllergyType}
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
      </View>

      <View style={{ marginTop: 20, marginBottom: 32 }}>
        <Button
          label={saveMutation.isPending ? "Salvando…" : "Salvar e concluir"}
          onPress={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
        />
      </View>
    </KeyboardForm>
  );
}

function SectionDivider({
  styles,
}: {
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.divider} accessibilityElementsHidden>
      <View style={styles.dividerLine} />
      <View style={styles.dividerJewel}>
        <View style={styles.dividerDot} />
      </View>
      <View style={styles.dividerLine} />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: { padding: space.lg, gap: space.sm, backgroundColor: c.bg, paddingBottom: 48 },
    section: {
      marginTop: 4,
      fontWeight: "700",
      color: c.primaryDark,
      fontSize: 15,
      lineHeight: 22,
    },
    panel: {
      gap: 12,
      backgroundColor: c.softBrand,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.line,
      padding: 16,
    },
    panelTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: c.textStrong,
      lineHeight: 22,
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginVertical: 10,
      paddingHorizontal: 4,
    },
    dividerLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.line,
    },
    dividerJewel: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: c.primarySoft,
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    dividerDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: c.primary,
    },
    row: { paddingVertical: 4 },
    rowText: { color: c.text, fontWeight: "600" },
    customWrap: { gap: 6 },
    customChip: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    customChipText: { flex: 1, color: c.textStrong, fontWeight: "600", fontSize: 13 },
    allergyRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      backgroundColor: c.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      padding: 12,
    },
    remove: { color: c.danger, fontWeight: "700", fontSize: 12 },
  });
}
