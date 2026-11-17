import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  createCareContact,
  deleteCareContact,
  listCareContacts,
  updateCareContact,
  type CareContact,
} from "../../src/api/careNetwork";
import { getPatient } from "../../src/api/patients";
import { PageSkeleton } from "../../src/components/Skeleton";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  Field,
  OptionSelect,
  PageHeading,
  PhoneField,
} from "../../src/components/ui";
import { maskPhoneBr, phoneBrToDigits } from "../../src/lib/masks";
import { initials } from "../../src/local/careData";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function isMissingValue(value?: string | null): boolean {
  const v = (value ?? "").trim();
  if (!v) return true;
  return v.toUpperCase() === "PENDENTE" || v === "-";
}

export default function ContactsScreen() {
  const { colors, softTone } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { context } = useLocalSearchParams<{ context?: string }>();
  const toast = useToast();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notifyOnCrisis, setNotifyOnCrisis] = useState(true);
  const [editing, setEditing] = useState<CareContact | null>(null);

  const contactsQuery = useQuery({
    queryKey: ["care-contacts", patientId],
    queryFn: () => listCareContacts(patientId!),
    enabled: !!patientId,
  });

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["care-contacts", patientId] });

  const saveMutation = useMutation({
    mutationFn: () => {
      const digits = phoneBrToDigits(phone);
      const body = {
        name: name.trim(),
        role: role.trim() || "Contato",
        phone: digits || null,
        email: email.trim() || null,
        notifyOnCrisis,
      };
      if (editing) return updateCareContact(patientId!, editing.id, body);
      return createCareContact(patientId!, body);
    },
    onSuccess: async () => {
      resetForm();
      await invalidate();
      toast.success("Contato salvo.");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteCareContact(patientId!, id),
    onSuccess: () => {
      invalidate();
      toast.success("Contato removido.");
    },
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  const resetForm = () => {
    setEditing(null);
    setName("");
    setRole("");
    setPhone("");
    setEmail("");
    setNotifyOnCrisis(true);
  };

  const startEdit = (c: CareContact) => {
    setEditing(c);
    setName(c.name);
    setRole(c.role);
    setPhone(c.phone ? maskPhoneBr(c.phone) : "");
    setEmail(c.email ?? "");
    setNotifyOnCrisis(c.notifyOnCrisis);
  };

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Rede de cuidado" onBack={() => router.back()} />
        <Text style={styles.hint}>Selecione uma criança.</Text>
      </SafeAreaView>
    );
  }
  if (contactsQuery.isLoading || patientQuery.isLoading) {
    return (
      <PageSkeleton
        variant="list"
        title="Rede de cuidado"
        onBack={() => router.back()}
      />
    );
  }

  const patient = patientQuery.data;
  const emergencyName = patient?.emergencyContactName ?? "";
  const emergencyPhone = patient?.emergencyContactPhone ?? "";
  const emergencyRelation = patient?.emergencyContactRelation ?? "";
  const emergencyEmail = patient?.emergencyContactEmail?.trim() ?? "";
  const hasEmergency =
    !isMissingValue(emergencyName) && !isMissingValue(emergencyPhone);
  const careContacts = contactsQuery.data ?? [];

  const goEditEmergency = () => {
    router.push({
      pathname: "/(app)/child-profile",
      params: { patientId },
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Rede de cuidado"
          subtitle={
            context === "crise"
              ? "Contatos desta criança para avisar em crise"
              : "Contatos por criança — e-mail/SMS na crise pelo backend"
          }
          onBack={() => router.back()}
        />

        <Text style={styles.section}>Contato de emergência</Text>
        {hasEmergency ? (
          <View style={styles.card}>
            <View style={[styles.avatar, { backgroundColor: softTone.primary.bg }]}>
              <Text style={{ color: softTone.primary.fg, fontWeight: "700" }}>
                {initials(emergencyName)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{emergencyName}</Text>
              <Text style={styles.meta}>
                {emergencyRelation?.trim() || "Emergência"}
                {" · ficha da criança"}
              </Text>
              <View style={styles.actions}>
                <Pressable onPress={() => Linking.openURL(`tel:${emergencyPhone}`)}>
                  <Text style={styles.link}>Ligar</Text>
                </Pressable>
                <Pressable onPress={() => Linking.openURL(`sms:${emergencyPhone}`)}>
                  <Text style={styles.link}>SMS</Text>
                </Pressable>
                {emergencyEmail ? (
                  <Pressable onPress={() => Linking.openURL(`mailto:${emergencyEmail}`)}>
                    <Text style={styles.link}>E-mail</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={goEditEmergency}>
                  <Text style={styles.link}>Editar na ficha</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>Não cadastrado</Text>
              <Text style={styles.meta}>
                Complete o contato de emergência na ficha da criança.
              </Text>
              <View style={styles.actions}>
                <Pressable onPress={goEditEmergency}>
                  <Text style={styles.link}>Completar na ficha</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        <Text style={styles.section}>Rede (avisos em crise)</Text>
        {careContacts.length === 0 ? (
          <Text style={styles.emptyHint}>Nenhum contato extra ainda.</Text>
        ) : null}
        {careContacts.map((c) => (
          <View key={c.id} style={styles.card}>
            <View style={[styles.avatar, { backgroundColor: softTone.primary.bg }]}>
              <Text style={{ color: softTone.primary.fg, fontWeight: "700" }}>{initials(c.name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.meta}>
                {c.role}
                {c.notifyOnCrisis ? " · avisar em crise" : ""}
              </Text>
              <View style={styles.actions}>
                {c.phone ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${c.phone}`)}>
                    <Text style={styles.link}>Ligar</Text>
                  </Pressable>
                ) : null}
                {c.phone ? (
                  <Pressable onPress={() => Linking.openURL(`sms:${c.phone}`)}>
                    <Text style={styles.link}>SMS</Text>
                  </Pressable>
                ) : null}
                {c.email ? (
                  <Pressable onPress={() => Linking.openURL(`mailto:${c.email}`)}>
                    <Text style={styles.link}>E-mail</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => startEdit(c)}>
                  <Text style={styles.link}>Editar</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Alert.alert("Remover contato", c.name, [
                      { text: "Cancelar", style: "cancel" },
                      {
                        text: "Remover",
                        style: "destructive",
                        onPress: () => removeMutation.mutate(c.id),
                      },
                    ])
                  }
                >
                  <Text style={[styles.link, { color: colors.red }]}>Apagar</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}

        <Text style={styles.section}>{editing ? "Editar contato" : "Novo contato"}</Text>
        <Field label="Nome" value={name} onChangeText={setName} />
        <Field label="Papel" value={role} onChangeText={setRole} placeholder="Mãe, escola, terapeuta…" />
        <PhoneField label="Telefone" value={phone} onChangeText={setPhone} />
        <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <OptionSelect
          label="Alerta de crise grave"
          value={notifyOnCrisis ? "yes" : "no"}
          options={[
            { value: "yes", label: "Avisar em crise" },
            { value: "no", label: "Não avisar" },
          ]}
          onChange={(v) => setNotifyOnCrisis(v === "yes")}
        />
        <View style={styles.row}>
          <Button
            label={saveMutation.isPending ? "Salvando…" : editing ? "Salvar" : "Adicionar"}
            onPress={() => saveMutation.mutate()}
            disabled={!name.trim() || saveMutation.isPending}
          />
          {editing ? <Button label="Cancelar" secondary onPress={resetForm} /> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: {
      paddingHorizontal: space.lg,
      paddingTop: space.sm,
      paddingBottom: 40,
      gap: 12,
    },
    hint: { color: c.muted },
    emptyHint: { color: c.muted, fontSize: 13, marginTop: -4 },
    card: {
      flexDirection: "row",
      gap: 12,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      backgroundColor: c.softBrand,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    name: { fontWeight: "700", color: c.textStrong, fontSize: 14 },
    meta: { fontSize: 11, color: c.muted, marginTop: 2 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
    link: { color: c.primary, fontWeight: "600", fontSize: 12 },
    section: { fontWeight: "800", color: c.primary, marginTop: 8 },
    row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  });
}
