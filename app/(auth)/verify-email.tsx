import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  authErrorMessage,
  resendVerification,
  verifyEmail,
} from "../../src/api/auth";
import { ApiError } from "../../src/api/client";
import type { AuthTokensResponse } from "../../src/api/types";
import { acceptCaregiverInvite } from "../../src/api/patients";
import { Logo } from "../../src/components/Logo";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { useToast } from "../../src/components/Toast";
import { Button, Field, KeyboardForm, Muted, Title } from "../../src/components/ui";
import { safeAuthBack } from "../../src/lib/authNavigation";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { font, radius, space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

const RESEND_COOLDOWN_SECONDS = 60;

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${"*".repeat(Math.max(user.length - visible.length, 2))}@${domain}`;
}

export default function VerifyEmailScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSessionFromResponse);

  const params = useLocalSearchParams<{ email?: string; inviteToken?: string }>();
  const initialEmail =
    typeof params.email === "string" ? params.email.trim().toLowerCase() : "";
  const patientInviteToken =
    typeof params.inviteToken === "string" ? params.inviteToken : "";

  const [email, setEmail] = useState(initialEmail);
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(
    initialEmail ? RESEND_COOLDOWN_SECONDS : 0,
  );
  const inputsRef = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);

  useEffect(() => {
    if (typeof params.email === "string" && params.email.trim()) {
      setEmail(params.email.trim().toLowerCase());
    }
  }, [params.email]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const code = useMemo(() => digits.join(""), [digits]);
  const maskedEmail = useMemo(
    () => (email ? maskEmail(email.trim().toLowerCase()) : ""),
    [email],
  );

  function startResendCooldown() {
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  }

  function notifyAuthError(err: unknown) {
    if (err instanceof ApiError && (err.status === 429 || err.data.code === "RATE_LIMITED")) {
      startResendCooldown();
    }
    toast.error(authErrorMessage(err));
  }

  function setDigit(index: number, value: string) {
    const cleaned = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (cleaned && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  const finishSession = async (tokens: AuthTokensResponse) => {
    setSession(tokens);
    if (patientInviteToken) {
      try {
        await acceptCaregiverInvite(patientInviteToken);
      } catch (err) {
        Alert.alert(
          "Convite",
          `${authErrorMessage(err)} Sua conta foi confirmada; o vínculo com a criança pode ser tentado de novo depois.`,
        );
      }
    }
    void registerPushTokenWithApi();
    router.replace("/");
  };

  const onVerify = async () => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      toast.error("Informe o e-mail da conta.");
      return;
    }
    if (code.length !== 6) {
      toast.error("Informe o código de 6 dígitos enviado por e-mail.");
      return;
    }
    setBusy(true);
    try {
      await finishSession(await verifyEmail(normalized, code));
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const onResend = async () => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      toast.error("Informe o e-mail da conta.");
      return;
    }
    if (resendCooldown > 0 || busy) return;
    setBusy(true);
    try {
      await resendVerification(normalized);
      setDigits(["", "", "", "", "", ""]);
      startResendCooldown();
      inputsRef.current[0]?.focus();
      toast.info("Se o e-mail estiver pendente, enviamos um novo código.");
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const resendDisabled = busy || resendCooldown > 0 || !email.trim();
  const resendLabel =
    resendCooldown > 0 ? `Reenviar código (${resendCooldown}s)` : "Reenviar código";

  return (
    <SafeAreaView style={styles.safe}>
      <PuzzleBackground />
      <KeyboardForm contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable onPress={() => safeAuthBack("/(auth)/login")} style={{ flex: 1 }}>
            <Text style={styles.back}>← Voltar</Text>
          </Pressable>
          <ThemeToggle compact />
        </View>
        <Logo />
        <Title style={{ marginTop: 16 }}>Confirme seu e-mail</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>
          {maskedEmail
            ? `Digite o código de 6 dígitos enviado para ${maskedEmail}.`
            : "Informe o e-mail e o código que enviamos após o cadastro."}
        </Muted>

        {!initialEmail ? (
          <Field
            label="E-mail"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        ) : null}

        <Text style={styles.codeLabel}>Código</Text>
        <View style={styles.codeRow}>
          {digits.map((digit, index) => (
            <TextInput
              key={index}
              ref={(el) => {
                inputsRef.current[index] = el;
              }}
              style={styles.codeInput}
              keyboardType="number-pad"
              maxLength={1}
              value={digit}
              onChangeText={(v) => setDigit(index, v)}
              accessibilityLabel={`Dígito ${index + 1}`}
            />
          ))}
        </View>
        <View style={{ marginTop: 20 }}>
          <Button
            label={busy ? "Validando…" : "Confirmar e-mail"}
            onPress={onVerify}
            disabled={busy || !email.trim()}
          />
        </View>
        <Pressable onPress={onResend} disabled={resendDisabled} style={{ marginTop: 16 }}>
          <Text style={[styles.link, resendDisabled && styles.linkDisabled]}>{resendLabel}</Text>
        </Pressable>

        <Link href="/(auth)/login" style={styles.footerLink}>
          Voltar ao login
        </Link>
      </KeyboardForm>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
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
    codeLabel: {
      fontSize: font.body,
      fontWeight: "600",
      color: c.text,
      marginTop: 8,
    },
    codeRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 8,
      marginTop: 10,
    },
    codeInput: {
      flex: 1,
      maxWidth: 48,
      height: 52,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.inputBg,
      textAlign: "center",
      fontSize: 20,
      fontWeight: "700",
      color: c.text,
    },
    link: {
      color: c.primary,
      textAlign: "center",
      fontWeight: "600",
      fontSize: 12,
    },
    linkDisabled: { opacity: 0.45 },
    footerLink: {
      color: c.primary,
      textAlign: "center",
      fontWeight: "600",
      marginTop: 16,
      fontSize: 12,
    },
  });
}
