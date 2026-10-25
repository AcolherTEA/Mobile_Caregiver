import { Link, router } from "expo-router";
import { useState, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  acceptConsentsAndLogin,
  authErrorMessage,
  completeGoogleLogin,
  fetchRequiredTerms,
  isConsentRequired,
  login,
} from "../../src/api/auth";
import type { AuthTokensResponse, LegalTermVersionResponse } from "../../src/api/types";
import { Logo } from "../../src/components/Logo";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { TermsConsentModal } from "../../src/components/TermsConsentModal";
import {
  Button,
  Divider,
  ErrorText,
  Field,
  KeyboardForm,
  Muted,
  Title,
} from "../../src/components/ui";
import { isGoogleConsentRequired, signInWithGoogle } from "../../src/lib/googleAuth";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type PendingGoogle = { ticket: string; terms: LegalTermVersionResponse[] };

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const setSession = useAuthStore((s) => s.setSessionFromResponse);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [terms, setTerms] = useState<LegalTermVersionResponse[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState<PendingGoogle | null>(null);

  const finish = async (tokens: AuthTokensResponse) => {
    setSession(tokens);
    void registerPushTokenWithApi();
    setModalOpen(false);
    setPendingGoogle(null);
    router.replace("/");
  };

  const showConsent = (required: LegalTermVersionResponse[], google?: PendingGoogle) => {
    setTerms(required);
    setAccepted(false);
    setPendingGoogle(google ?? null);
    setModalOpen(true);
  };

  const onGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await finish(await signInWithGoogle());
    } catch (err) {
      if (isGoogleConsentRequired(err)) {
        const required =
          err.requiredTerms.length > 0
            ? err.requiredTerms
            : await fetchRequiredTerms("LOGIN").catch(() => []);
        showConsent(required, { ticket: err.ticket, terms: required });
        setError("Aceite o termo de privacidade atualizado para continuar.");
      } else {
        setError(authErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async () => {
    setBusy(true);
    setError(null);
    try {
      await finish(await login(email, password));
    } catch (err) {
      if (isConsentRequired(err)) {
        const required =
          err.data.requiredTerms ?? (await fetchRequiredTerms("LOGIN").catch(() => []));
        showConsent(required);
        setError("Aceite o termo de privacidade atualizado para continuar.");
      } else {
        setError(authErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const onAcceptModal = async () => {
    if (!accepted || terms.length === 0) {
      setError("Marque que leu e aceita o termo.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (pendingGoogle) {
        const ids = terms.map((t) => t.termVersionId).filter(Boolean) as string[];
        await finish(await completeGoogleLogin(pendingGoogle.ticket, ids));
        return;
      }
      await finish(await acceptConsentsAndLogin({ email, password, terms }));
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardForm contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={{ flex: 1 }}>
            <Text style={styles.back}>← Voltar</Text>
          </Pressable>
          <ThemeToggle compact />
        </View>
        <Logo />
        <Title style={{ marginTop: 16 }}>Bem-vinda de volta</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>Entre para continuar o dia da criança.</Muted>

        <Button secondary onPress={onGoogle} disabled={busy}>
          <Text style={styles.googleG}>G</Text>
          <Text style={styles.googleLabel}>{busy ? "Aguarde…" : "Continuar com Google"}</Text>
        </Button>
        <Divider />

        <Field
          label="E-mail"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field label="Senha" secureTextEntry value={password} onChangeText={setPassword} />
        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: 20 }}>
          <Button label={busy ? "Aguarde…" : "Entrar"} onPress={onSubmit} disabled={busy} />
        </View>
        <Link href="/(auth)/signup" style={styles.link}>
          Criar conta
        </Link>
      </KeyboardForm>

      <TermsConsentModal
        visible={modalOpen}
        terms={terms}
        accepted={accepted}
        busy={busy}
        onToggleAccepted={() => setAccepted((v) => !v)}
        onAccept={onAcceptModal}
        onCancel={() => {
          setModalOpen(false);
          setPendingGoogle(null);
        }}
      />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const googleInk = isDark ? c.textStrong : c.primary;
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    content: { padding: space.lg, paddingBottom: 40 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      gap: 8,
    },
    back: { color: c.primary, fontWeight: "600", fontSize: 12 },
    link: {
      color: c.primary,
      textAlign: "center",
      fontWeight: "600",
      marginTop: 16,
      fontSize: 12,
    },
    googleG: {
      fontSize: 22,
      fontWeight: "800",
      color: googleInk,
      marginRight: 8,
    },
    googleLabel: { color: googleInk, fontWeight: "600", fontSize: 13 },
  });
}

