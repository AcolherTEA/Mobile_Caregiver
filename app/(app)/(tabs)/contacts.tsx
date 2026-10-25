import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import {
  createCareContact,
  deleteCareContact,
  listCareContacts,
  updateCareContact,
  type CareContact,
} from "../../../src/api/careNetwork";
import { Button, Chip, ErrorText, Field, Loading, PageHeading } from "../../../src/components/ui";
import { initials } from "../../../src/local/careData";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, softTone, space } from "../../../src/theme";

export default function ContactsScreen() {
  const { context } = useLocalSearchParams<{ context?: string }>();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notifyOnCrisis, setNotifyOnCrisis] = useState(true);
  const [editing, setEditing] = useState<CareContact | null>(null);
  const [error, setError] = useState<string | null>(null);

  const contactsQuery = useQuery({
    queryKey: ["care-contacts", patientId],
    queryFn: () => listCareContacts(patientId!),
    enabled: !!patientId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["care-contacts", patientId] });

  const saveMutation = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        role: role.trim() || "Contato",
        phone: phone.trim() || null,
        email: email.trim() || null,
        notifyOnCrisis,
      };
      if (editing) return updateCareContact(patientId!, editing.id, body);
      return createCareContact(patientId!, body);
    },
    onSuccess: async () => {
      resetForm();
      await invalidate();
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteCareContact(patientId!, id),
    onSuccess: invalidate,
    onError: (err) => setError(authErrorMessage(err)),
  });

  const resetForm = () => {
    setEditing(null);
    setName("");
    setRole("");
    setPhone("");
    setEmail("");
    setNotifyOnCrisis(true);
    setError(null);
  };

  const startEdit = (c: CareContact) => {
    setEditing(c);
    setName(c.name);
    setRole(c.role);
    setPhone(c.phone ?? "");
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
  if (contactsQuery.isLoading) return <Loading />;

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
        <ErrorText>{error}</ErrorText>

        {(contactsQuery.data ?? []).map((c) => (
          <View key={c.id} style={styles.card}>
            <View style={[styles.avatar, { backgroundColor: softTone.purple.bg }]}>
              <Text style={{ color: softTone.purple.fg, fontWeight: "700" }}>{initials(c.name)}</Text>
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
        <Field label="Telefone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <View style={styles.chips}>
          <Chip
            label="Avisar em crise"
            selected={notifyOnCrisis}
            onPress={() => setNotifyOnCrisis(true)}
          />
          <Chip
            label="Não avisar"
            selected={!notifyOnCrisis}
            onPress={() => setNotifyOnCrisis(false)}
          />
        </View>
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: 40,
    gap: 12,
  },
  hint: { color: colors.muted },
  card: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    backgroundColor: "#FAF8FF",
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontWeight: "700", color: colors.textStrong, fontSize: 14 },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
  link: { color: colors.primary, fontWeight: "600", fontSize: 12 },
  section: { fontWeight: "800", color: colors.primary, marginTop: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
