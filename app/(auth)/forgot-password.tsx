import { Link, router } from "expo-router";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  authErrorMessage,
  forgotPassword,
  resetPassword,
  verifyResetCode,
} from "../../src/api/auth";
import { ApiError } from "../../src/api/client";
import { Logo } from "../../src/components/Logo";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { useToast } from "../../src/components/Toast";
import { Button, Field, KeyboardForm, Muted, Title } from "../../src/components/ui";
import { safeAuthBack } from "../../src/lib/authNavigation";
import { font, radius, space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type Step = "email" | "code" | "password" | "success";

const RESEND_COOLDOWN_SECONDS = 60;

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${"*".repeat(Math.max(user.length - visible.length, 2))}@${domain}`;
}

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toast = useToast();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputsRef = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);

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

  const onRequestCode = async () => {
    setBusy(true);
    try {
      await forgotPassword(email);
      setDigits(["", "", "", "", "", ""]);
      startResendCooldown();
      setStep("code");
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const onVerifyCode = async () => {
    if (code.length !== 6) {
      toast.error("Informe o código de 6 dígitos enviado por e-mail.");
      return;
    }
    setBusy(true);
    try {
      await verifyResetCode(email, code);
      setStep("password");
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const onResetPassword = async () => {
    if (newPassword.length < 8) {
      toast.error("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email, code, newPassword);
      setStep("success");
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const onResend = async () => {
    if (resendCooldown > 0 || busy) return;
    setBusy(true);
    try {
      await forgotPassword(email);
      setDigits(["", "", "", "", "", ""]);
      startResendCooldown();
      inputsRef.current[0]?.focus();
    } catch (err) {
      notifyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const resendDisabled = busy || resendCooldown > 0;
  const resendLabel =
    resendCooldown > 0 ? `Reenviar código (${resendCooldown}s)` : "Reenviar código";

  const subtitle =
    step === "email"
      ? "Informe o e-mail da sua conta de cuidador."
      : step === "code"
        ? `Enviamos um código de 6 dígitos para ${maskedEmail}.`
        : step === "password"
          ? "Defina uma nova senha para entrar no app."
          : "Você já pode entrar com a nova senha.";

  const title =
    step === "success" ? "Senha atualizada" : "Esqueci minha senha";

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
        <Title style={{ marginTop: 16 }}>{title}</Title>
        <Muted style={{ marginTop: 7, marginBottom: 8 }}>{subtitle}</Muted>

        {step === "email" ? (
          <>
            <Field
              label="E-mail"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <View style={{ marginTop: 20 }}>
              <Button
                label={busy ? "Enviando…" : "Enviar código"}
                onPress={onRequestCode}
                disabled={busy || !email.trim()}
              />
            </View>
          </>
        ) : null}

        {step === "code" ? (
          <>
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
                label={busy ? "Validando…" : "Validar código"}
                onPress={onVerifyCode}
                disabled={busy}
              />
            </View>
            <Pressable
              onPress={onResend}
              disabled={resendDisabled}
              style={{ marginTop: 16 }}
            >
              <Text style={[styles.link, resendDisabled && styles.linkDisabled]}>
                {resendLabel}
              </Text>
            </Pressable>
          </>
        ) : null}

        {step === "password" ? (
          <>
            <Field
              label="Nova senha"
              secureTextEntry
              autoCapitalize="none"
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <Field
              label="Confirmar nova senha"
              secureTextEntry
              autoCapitalize="none"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <View style={{ marginTop: 20 }}>
              <Button
                label={busy ? "Salvando…" : "Redefinir senha"}
                onPress={onResetPassword}
                disabled={busy}
              />
            </View>
          </>
        ) : null}

        {step === "success" ? (
          <>
            <View style={styles.successPanel}>
              <Text style={styles.successText}>
                Sua senha foi redefinida. Todas as sessões anteriores foram encerradas por
                segurança.
              </Text>
            </View>
            <View style={{ marginTop: 20 }}>
              <Button label="Ir para o login" onPress={() => router.replace("/(auth)/login")} />
            </View>
          </>
        ) : null}

        {step !== "success" ? (
          <Link href="/(auth)/login" style={styles.footerLink}>
            Lembrou a senha? Voltar ao login
          </Link>
        ) : null}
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
    successPanel: {
      marginTop: 8,
      backgroundColor: c.soft,
      borderRadius: radius.lg,
      padding: 16,
    },
    successText: {
      fontSize: font.body,
      color: c.text,
      lineHeight: 20,
    },
  });
}
