import { Link, router } from "expo-router";
import { useEffect, useState, useMemo } from "react";
import { Alert, BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  acceptConsentsAndLogin,
  authErrorMessage,
  completeGoogleLogin,
  fetchRequiredTerms,
  isConsentRequired,
  isEmailNotVerified,
  login,
  resendVerification,
} from "../../src/api/auth";
import type { AuthTokensResponse, LegalTermVersionResponse } from "../../src/api/types";
import { BiometricLoginButton } from "../../src/components/BiometricLoginButton";
import { Logo } from "../../src/components/Logo";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { TermsConsentModal } from "../../src/components/TermsConsentModal";
import { useToast } from "../../src/components/Toast";
import {
  Button,
  Divider,
  Field,
  KeyboardForm,
  Muted,
  Title,
} from "../../src/components/ui";
import { safeAuthBack } from "../../src/lib/authNavigation";
import {
  canOfferBiometricLogin,
  loginWithBiometrics,
  syncBiometricVault,
  type BiometricLoginOffer,
} from "../../src/lib/biometricLogin";
import { isGoogleConsentRequired, signInWithGoogle } from "../../src/lib/googleAuth";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type PendingGoogle = { ticket: string; terms: LegalTermVersionResponse[] };

const emptyBioOffer: BiometricLoginOffer = {
  offer: false,
  label: "Biometria",
  account: null,
};

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSessionFromResponse);
  const clearPatient = usePatientStore((s) => s.setSelectedPatientId);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState<LegalTermVersionResponse[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState<PendingGoogle | null>(null);
  const [bioOffer, setBioOffer] = useState<BiometricLoginOffer>(emptyBioOffer);
  const [bioBusy, setBioBusy] = useState(false);

  const refreshBioOffer = () => {
    void canOfferBiometricLogin().then(setBioOffer);
  };

  useEffect(() => {
    if (Platform.OS === "web") return;
    refreshBioOffer();
  }, []);

  // Após logout o stack pode estar vazio: botão físico não deve sair do app nem emitir GO_BACK.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      safeAuthBack("/(auth)/welcome");
      return true;
    });
    return () => sub.remove();
  }, []);

  const finish = async (tokens: AuthTokensResponse) => {
    clearPatient(null);
    const session = setSession(tokens);
    await syncBiometricVault(session);
    void registerPushTokenWithApi();
    setModalOpen(false);
    setPendingGoogle(null);
    router.replace("/");
  };

  const formBusy = busy || bioBusy;

  const onBiometric = async () => {
    setBioBusy(true);
    try {
      const result = await loginWithBiometrics();
      if (!result.ok) {
        toast.error(result.error);
        refreshBioOffer();
        return;
      }
      void registerPushTokenWithApi();
      router.replace("/");
    } finally {
      setBioBusy(false);
    }
  };

  const showConsent = (required: LegalTermVersionResponse[], google?: PendingGoogle) => {
    setTerms(required);
    setAccepted(false);
    setPendingGoogle(google ?? null);
    setModalOpen(true);
  };

  const onGoogle = async () => {
    setBusy(true);
    try {
      await finish(await signInWithGoogle());
    } catch (err) {
      if (isGoogleConsentRequired(err)) {
        const required =
          err.requiredTerms.length > 0
            ? err.requiredTerms
            : await fetchRequiredTerms("LOGIN").catch(() => []);
        showConsent(required, { ticket: err.ticket, terms: required });
        toast.error("Aceite o termo de privacidade atualizado para continuar.");
      } else {
        toast.error(authErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const goVerifyEmail = (targetEmail: string) => {
    router.push({
      pathname: "/(auth)/verify-email",
      params: { email: targetEmail.trim().toLowerCase() },
    });
  };

  const onSubmit = async () => {
    setBusy(true);
    try {
      await finish(await login(email, password));
    } catch (err) {
      if (isConsentRequired(err)) {
        const required =
          err.data.requiredTerms ?? (await fetchRequiredTerms("LOGIN").catch(() => []));
        showConsent(required);
        toast.error("Aceite o termo de privacidade atualizado para continuar.");
      } else if (isEmailNotVerified(err)) {
        const targetEmail = email.trim().toLowerCase();
        Alert.alert("E-mail não verificado", authErrorMessage(err), [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Inserir código",
            onPress: () => goVerifyEmail(targetEmail),
          },
          {
            text: "Reenviar código",
            onPress: async () => {
              try {
                await resendVerification(targetEmail);
                toast.info("Se o e-mail estiver pendente, enviamos um novo código.");
                goVerifyEmail(targetEmail);
              } catch (resendErr) {
                toast.error(authErrorMessage(resendErr));
              }
            },
          },
        ]);
      } else {
        toast.error(authErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const onAcceptModal = async () => {
    if (!accepted || terms.length === 0) {
      toast.error("Marque que leu e aceita o termo.");
      return;
    }
    setBusy(true);
    try {
      if (pendingGoogle) {
        const ids = terms.map((t) => t.termVersionId).filter(Boolean) as string[];
        await finish(await completeGoogleLogin(pendingGoogle.ticket, ids));
        return;
      }
      await finish(await acceptConsentsAndLogin({ email, password, terms }));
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
        <Title style={{ marginTop: 16 }}>Bem-vindo de volta</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>Entre para continuar o dia da criança.</Muted>

        <Button secondary onPress={onGoogle} disabled={formBusy}>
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
        <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
          Esqueci minha senha
        </Link>
        <View style={{ marginTop: 20 }}>
          <Button label={busy ? "Aguarde…" : "Entrar"} onPress={onSubmit} disabled={formBusy} />
        </View>
        <Link href="/(auth)/signup" style={styles.link}>
          Criar conta
        </Link>

        {bioOffer.offer && bioOffer.account ? (
          <View style={styles.bioBlock}>
            <Divider label="ou" />
            <BiometricLoginButton
              label={bioOffer.label}
              account={bioOffer.account}
              busy={bioBusy}
              disabled={formBusy}
              onPress={() => void onBiometric()}
            />
          </View>
        ) : null}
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
    safe: { flex: 1, backgroundColor: c.bg, overflow: "hidden" },
    content: { padding: space.lg, paddingBottom: 40, zIndex: 1 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      gap: 8,
    },
    back: { color: c.primary, fontWeight: "600", fontSize: 12 },
    forgotLink: {
      color: c.primary,
      alignSelf: "flex-end",
      fontWeight: "600",
      marginTop: 10,
      fontSize: 12,
    },
    link: {
      color: c.primary,
      textAlign: "center",
      fontWeight: "600",
      marginTop: 16,
      fontSize: 12,
    },
    bioBlock: { marginTop: 8 },
    googleG: {
      fontSize: 22,
      fontWeight: "800",
      color: googleInk,
      marginRight: 8,
    },
    googleLabel: { color: googleInk, fontWeight: "600", fontSize: 13 },
  });
}

