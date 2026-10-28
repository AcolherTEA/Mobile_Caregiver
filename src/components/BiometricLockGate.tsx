import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, type AppStateStatus, Platform, StyleSheet, Text, View } from "react-native";

import { Button, ErrorText } from "./ui";
import { authenticateWithBiometrics, getBiometricCapability } from "../lib/biometrics";
import {
  BIOMETRIC_LOCK_AFTER_MS,
  useBiometricStore,
} from "../stores/biometricStore";
import { useAuthStore } from "../stores/authStore";
import { space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Logo } from "./Logo";

/**
 * Overlay de bloqueio: a biometria fica no SO; o app só recebe sim/não.
 * Tokens continuam no SecureStore — não gravamos impressão digital/rosto.
 */
export function BiometricLockGate({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const session = useAuthStore((s) => s.session);
  const enabled = useBiometricStore((s) => s.enabled);
  const locked = useBiometricStore((s) => s.locked);
  const hydrated = useBiometricStore((s) => s.hydrated);
  const setLocked = useBiometricStore((s) => s.setLocked);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [label, setLabel] = useState("Biometria");
  const backgroundedAt = useRef<number | null>(null);

  const shouldGuard = Platform.OS !== "web" && Boolean(session) && enabled && hydrated;

  useEffect(() => {
    if (!shouldGuard) return;
    void getBiometricCapability().then((cap) => setLabel(cap.label));
  }, [shouldGuard]);

  useEffect(() => {
    if (!shouldGuard) {
      if (locked) setLocked(false);
      return;
    }
    const onChange = (next: AppStateStatus) => {
      if (next === "background" || next === "inactive") {
        backgroundedAt.current = Date.now();
        return;
      }
      if (next === "active" && backgroundedAt.current != null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (away >= BIOMETRIC_LOCK_AFTER_MS) {
          setLocked(true);
        }
      }
    };
    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, [shouldGuard, locked, setLocked]);

  const unlock = useCallback(async () => {
    setError(null);
    setPending(true);
    try {
      const result = await authenticateWithBiometrics(`Desbloquear com ${label}`);
      if (result.success) {
        setLocked(false);
      } else {
        setError(result.error ?? "Não autenticado.");
      }
    } finally {
      setPending(false);
    }
  }, [label, setLocked]);

  useEffect(() => {
    if (shouldGuard && locked) {
      void unlock();
    }
  }, [shouldGuard, locked]); // eslint-disable-line react-hooks/exhaustive-deps -- só ao bloquear

  if (!shouldGuard || !locked) {
    return <>{children}</>;
  }

  return (
    <View style={styles.root} accessibilityViewIsModal>
      <View style={styles.card}>
        <Logo large wordmark />
        <Text style={styles.title}>App bloqueado</Text>
        <Text style={styles.sub}>
          Use {label} para continuar. Sua biometria fica só no celular — o Acolher não a armazena.
        </Text>
        <ErrorText>{error}</ErrorText>
        <Button
          label={pending ? "Aguardando…" : `Desbloquear com ${label}`}
          onPress={() => void unlock()}
          disabled={pending}
        />
      </View>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: c.bg,
      justifyContent: "center",
      padding: space.lg,
    },
    card: {
      gap: 14,
      alignItems: "stretch",
    },
    title: {
      fontSize: 22,
      fontWeight: "700",
      color: c.textStrong,
      textAlign: "center",
      marginTop: 12,
    },
    sub: {
      fontSize: 15,
      color: c.text,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 8,
    },
  });
}
