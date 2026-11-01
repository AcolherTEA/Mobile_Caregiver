import { Fingerprint } from "lucide-react-native";
import { useEffect, useMemo } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import type { BiometricAccountMeta } from "../lib/biometricSession";
import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  label: string;
  account: BiometricAccountMeta;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function initials(account: BiometricAccountMeta): string {
  const name = account.fullName?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
    }
    return name.slice(0, 1).toUpperCase();
  }
  return (account.email?.slice(0, 1) ?? "?").toUpperCase();
}

/**
 * Botão de login biométrico no estilo do mock HTML:
 * card no rodapé com ícone circular, conta vinculada e chevron.
 */
export function BiometricLoginButton({ label, account, busy, disabled, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduceMotion = useReducedMotion();
  const breathe = useSharedValue(0);
  const scan = useSharedValue(0);

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((sys) => {
      if (cancelled || reduceMotion || sys) return;
      breathe.value = withRepeat(
        withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
        -1,
        true,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [breathe, reduceMotion]);

  useEffect(() => {
    if (busy && !reduceMotion) {
      scan.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 550, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 550, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    } else {
      scan.value = withTiming(0, { duration: 200 });
    }
  }, [busy, reduceMotion, scan]);

  const ringStyle = useAnimatedStyle(() => {
    if (busy) {
      return {
        opacity: interpolate(scan.value, [0, 1], [0.55, 0]),
        transform: [{ scale: interpolate(scan.value, [0, 1], [1, 1.55]) }],
      };
    }
    return {
      opacity: interpolate(breathe.value, [0, 1], [0, 0.35]),
      transform: [{ scale: interpolate(breathe.value, [0, 1], [1, 1.18]) }],
    };
  });

  const scanLineStyle = useAnimatedStyle(() => ({
    opacity: busy && !reduceMotion ? 1 : 0,
    top: interpolate(scan.value, [0, 1], [14, 40]),
  }));

  const title = busy ? "Toque o sensor…" : `Entrar com ${label}`;
  const accountLine = account.email || account.fullName || "Conta neste aparelho";

  return (
    <View>
      <Pressable
        onPress={onPress}
        disabled={disabled || busy}
        style={({ pressed }) => [styles.bio, pressed && styles.bioPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${accountLine}`}
        accessibilityState={{ busy: !!busy, disabled: disabled || busy }}
      >
        <View style={styles.ico}>
          <Animated.View style={[styles.ring, ringStyle]} pointerEvents="none" />
          <Animated.View style={[styles.scanLine, scanLineStyle]} pointerEvents="none" />
          <Fingerprint size={28} color={colors.primary} strokeWidth={1.8} />
        </View>
        <View style={styles.txt}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.acc}>
            <View style={styles.av}>
              <Text style={styles.avText}>{initials(account)}</Text>
            </View>
            <Text style={styles.accEmail} numberOfLines={1}>
              {accountLine}
            </Text>
          </View>
        </View>
        <Text style={styles.chev} accessibilityElementsHidden>
          ›
        </Text>
      </Pressable>
      <Text style={styles.hint}>Biometria vinculada a este aparelho</Text>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    bio: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.primaryBorder,
    },
    bioPressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
    ico: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
      overflow: "visible",
    },
    ring: {
      ...StyleSheet.absoluteFill,
      borderRadius: 28,
      borderWidth: 2,
      borderColor: c.primary,
    },
    scanLine: {
      position: "absolute",
      left: 12,
      right: 12,
      height: 2,
      borderRadius: 2,
      backgroundColor: c.primary,
    },
    txt: { flex: 1, gap: 4, minWidth: 0 },
    title: {
      fontSize: 16,
      fontWeight: "800",
      color: c.textStrong,
    },
    acc: { flexDirection: "row", alignItems: "center", gap: 7 },
    av: {
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    avText: { fontSize: 11, fontWeight: "800", color: c.onPrimary },
    accEmail: { flex: 1, fontSize: 13, color: c.muted },
    chev: { color: c.muted, fontSize: 22, fontWeight: "300", marginLeft: 4 },
    hint: {
      textAlign: "center",
      fontSize: 12.5,
      color: c.muted,
      marginTop: 12,
    },
  });
}
