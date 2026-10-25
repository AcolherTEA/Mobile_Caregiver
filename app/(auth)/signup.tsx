import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage, fetchRequiredTerms, registerCaregiver } from "../../src/api/auth";
import { acceptCaregiverInvite } from "../../src/api/patients";
import type { LegalTermVersionResponse } from "../../src/api/types";
import { Logo } from "../../src/components/Logo";
import { Button, ErrorText, Field, Muted, SelectionBox, Title } from "../../src/components/ui";
import { signInWithGoogle } from "../../src/lib/googleAuth";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { colors, space } from "../../src/theme";

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export default function SignupScreen() {
  const params = useLocalSearchParams<{ inviteToken?: string }>();
  const setSession = useAuthStore((s) => s.setSessionFromResponse);
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState<LegalTermVersionResponse[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRequiredTerms("REGISTER")
      .then(setTerms)
      .catch(() => setTerms([]));
  }, []);

  const finishSession = async (tokens: Parameters<typeof setSession>[0]) => {
    setSession(tokens);
    const inviteToken = typeof params.inviteToken === "string" ? params.inviteToken : "";
    if (inviteToken) {
      try {
        await acceptCaregiverInvite(inviteToken);
      } catch {
        /* convite inválido não impede o uso */
      }
    }
    void registerPushTokenWithApi();
    router.replace("/");
  };

  const onSubmit = async () => {
    if (!accepted && terms.length > 0) {
      setError("Aceite o termo de privacidade para criar a conta.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const acceptances = Object.fromEntries(terms.map((t) => [t.termCode, true]));
      await finishSession(
        await registerCaregiver({
          fullName,
          cpf,
          email,
          password,
          phone: phone || undefined,
          termAcceptances: acceptances,
        }),
      );
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await finishSession(await signInWithGoogle());
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← Voltar</Text>
        </Pressable>
        <Logo />
        <Title style={{ marginTop: 16 }}>Cuidar fica mais leve junto</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>
          Um lugar para guardar o dia a dia de quem você cuida.
        </Muted>
        {params.inviteToken ? (
          <Text style={styles.invite}>Convite detectado — será aceito após o cadastro.</Text>
        ) : null}

        <Field label="Nome completo" value={fullName} onChangeText={setFullName} autoComplete="name" />
        <Field
          label="CPF"
          value={cpf}
          onChangeText={(v) => setCpf(formatCpf(v))}
          keyboardType="number-pad"
          placeholder="000.000.000-00"
        />
        <Field
          label="Telefone (opcional)"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <Field
          label="E-mail"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field label="Senha" secureTextEntry value={password} onChangeText={setPassword} />

        {terms.length > 0 ? (
          <Pressable style={styles.terms} onPress={() => setAccepted((v) => !v)}>
            <SelectionBox checked={accepted} />
            <Text style={styles.termsText}>
              Li e aceito {terms.map((t) => t.termName || t.termCode).join(", ")}
            </Text>
          </Pressable>
        ) : null}

        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: 20, gap: 12 }}>
          <Button label={busy ? "Aguarde…" : "Criar conta"} onPress={onSubmit} disabled={busy} />
          <Button
            label={busy ? "Aguarde…" : "Continuar com Google"}
            secondary
            onPress={onGoogle}
            disabled={busy}
          />
        </View>
        <Link href="/(auth)/login" style={styles.link}>
          Já tenho conta
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, paddingBottom: 40 },
  back: { color: colors.primary, fontWeight: "600", fontSize: 12, marginBottom: 12 },
  invite: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    padding: 12,
    borderRadius: 12,
    fontSize: 11,
    marginTop: 8,
  },
  terms: { flexDirection: "row", gap: 10, alignItems: "flex-start", marginTop: 18 },
  termsText: { flex: 1, color: "#4D4366", fontSize: 12, lineHeight: 18 },
  link: {
    color: colors.primary,
    textAlign: "center",
    fontWeight: "600",
    marginTop: 16,
    fontSize: 12,
  },
});
