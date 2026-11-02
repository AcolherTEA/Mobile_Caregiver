import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  authErrorMessage,
  fetchRequiredTerms,
  isEmailVerificationRequired,
  registerCaregiver,
} from "../../src/api/auth";
import { acceptCaregiverInvite } from "../../src/api/patients";
import type { LegalTermVersionResponse } from "../../src/api/types";
import { Logo } from "../../src/components/Logo";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { TermsAcceptance } from "../../src/components/TermsAcceptance";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  Field,
  KeyboardForm,
  Muted,
  Title,
} from "../../src/components/ui";
import { safeAuthBack } from "../../src/lib/authNavigation";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export default function SignupScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    inviteToken?: string;
    registrationInviteToken?: string;
    email?: string;
  }>();
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSessionFromResponse);
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [terms, setTerms] = useState<LegalTermVersionResponse[]>([]);
  const [termsLoadState, setTermsLoadState] = useState<"loading" | "ok" | "error">("loading");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const registrationInviteToken =
    typeof params.registrationInviteToken === "string" ? params.registrationInviteToken : "";
  const patientInviteToken = typeof params.inviteToken === "string" ? params.inviteToken : "";

  const loadTerms = () => {
    setTermsLoadState("loading");
    fetchRequiredTerms("REGISTER")
      .then((list) => {
        setTerms(list);
        setTermsLoadState(list.length > 0 ? "ok" : "error");
        if (list.length === 0) {
          toast.error("Termos indisponíveis no momento. Tente de novo em instantes.");
        }
      })
      .catch(() => {
        setTerms([]);
        setTermsLoadState("error");
        toast.error("Não foi possível carregar os termos. Verifique a conexão e tente de novo.");
      });
  };

  useEffect(() => {
    loadTerms();
  }, []);

  useEffect(() => {
    if (typeof params.email === "string" && params.email.trim()) {
      setEmail(params.email.trim().toLowerCase());
    }
  }, [params.email]);

  const finishSession = async (tokens: Parameters<typeof setSession>[0]) => {
    setSession(tokens);
    // Convite de vínculo a paciente (médico → cuidador), distinto do convite de cadastro do admin.
    if (patientInviteToken) {
      try {
        await acceptCaregiverInvite(patientInviteToken);
      } catch (err) {
        Alert.alert(
          "Convite",
          `${authErrorMessage(err)} Sua conta foi criada; o vínculo com a criança pode ser tentado de novo depois.`,
        );
      }
    }
    void registerPushTokenWithApi();
    router.replace("/");
  };

  const onSubmit = async () => {
    // INV-001: não cadastrar sem termos carregados e aceitos de fato.
    if (termsLoadState !== "ok" || terms.length === 0) {
      toast.error("Aguarde o carregamento dos termos ou tente de novo.");
      return;
    }
    if (!accepted) {
      toast.error("Aceite o termo de privacidade para criar a conta.");
      return;
    }
    if (password.length < 8) {
      toast.error("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== passwordConfirm) {
      toast.error("As senhas não coincidem. Digite a mesma senha nos dois campos.");
      return;
    }
    setBusy(true);
    try {
      const acceptances = Object.fromEntries(terms.map((t) => [t.termCode, true]));
      const response = await registerCaregiver({
        fullName,
        cpf,
        email,
        password,
        phone: phone || undefined,
        termAcceptances: acceptances,
        termsAccepted: accepted && terms.length > 0,
        registrationInviteToken: registrationInviteToken || undefined,
      });
      if (isEmailVerificationRequired(response)) {
        const verifiedEmail = response.user?.email?.trim().toLowerCase() || email.trim().toLowerCase();
        router.replace({
          pathname: "/(auth)/verify-email",
          params: {
            email: verifiedEmail,
            ...(patientInviteToken ? { inviteToken: patientInviteToken } : {}),
          },
        });
        return;
      }
      await finishSession(response);
    } catch (err) {
      toast.error(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <PuzzleBackground />
      <KeyboardForm contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable onPress={() => safeAuthBack("/(auth)/welcome")} style={{ flex: 1 }}>
            <Text style={styles.back}>← Voltar</Text>
          </Pressable>
          <ThemeToggle compact />
        </View>
        <Logo />
        <Title style={{ marginTop: 16 }}>Cuidar fica mais leve junto</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>
          Cadastro com CPF e e-mail. Depois você pode entrar com Google na tela de login.
        </Muted>
        {registrationInviteToken ? (
          <Text style={styles.invite}>
            Convite de cadastro detectado — use o e-mail convidado.
          </Text>
        ) : null}
        {patientInviteToken ? (
          <Text style={styles.invite}>Convite de paciente detectado — será aceito após o cadastro.</Text>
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
        <Field
          label="Senha"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
          autoComplete="password-new"
        />
        <Field
          label="Confirmar senha"
          secureTextEntry
          value={passwordConfirm}
          onChangeText={setPasswordConfirm}
          textContentType="newPassword"
          autoComplete="password-new"
        />

        {termsLoadState === "error" ? (
          <View style={{ marginTop: 12, gap: 8 }}>
            <Muted>Não foi possível carregar os termos de privacidade.</Muted>
            <Button label="Tentar carregar termos" secondary onPress={loadTerms} />
          </View>
        ) : (
          <TermsAcceptance
            terms={terms}
            accepted={accepted}
            onToggle={() => setAccepted((v) => !v)}
          />
        )}

        <View style={{ marginTop: 20 }}>
          <Button
            label={busy ? "Aguarde…" : "Criar conta"}
            onPress={onSubmit}
            disabled={busy || termsLoadState !== "ok" || terms.length === 0 || !accepted}
          />
        </View>
        <Link href="/(auth)/login" style={styles.link}>
          Já tenho conta — entrar (e-mail ou Google)
        </Link>
      </KeyboardForm>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg, overflow: "hidden" },
    content: { padding: space.lg, paddingBottom: 48, zIndex: 1 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      gap: 8,
    },
    back: { color: c.primary, fontWeight: "600", fontSize: 12 },
    invite: {
      backgroundColor: c.primarySoft,
      color: c.primary,
      padding: 12,
      borderRadius: 12,
      fontSize: 11,
      marginTop: 8,
    },
    link: {
      color: c.primary,
      textAlign: "center",
      fontWeight: "600",
      marginTop: 16,
      fontSize: 12,
    },
  });
}
