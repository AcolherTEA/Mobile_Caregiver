import { useEffect, useMemo, useState, type ReactNode } from "react";
import { router } from "expo-router";
import { Lock } from "lucide-react-native";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Logo } from "../../src/components/Logo";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { ThemeToggle } from "../../src/components/ThemeToggle";
import { Button } from "../../src/components/ui";
import { radius, space, type ThemeColors } from "../../src/theme";
import { nunito } from "../../src/theme/nunito";
import { useTheme } from "../../src/theme/ThemeProvider";

function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (mounted) setReduceMotion(v);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduceMotion;
}

function EntranceBlock({
  delayMs,
  reduceMotion,
  style,
  children,
}: {
  delayMs: number;
  reduceMotion: boolean;
  style?: object;
  children: ReactNode;
}) {
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      delayMs,
      withTiming(1, { duration: 800, easing: Easing.out(Easing.ease) }),
    );
  }, [delayMs, progress, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: interpolate(progress.value, [0, 1], [8, 0]) }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reduceMotion = useReduceMotion();

  return (
    <SafeAreaView style={styles.safe}>
      <PuzzleBackground />
      <View style={styles.topBar}>
        <View style={{ flex: 1 }} />
        <ThemeToggle compact />
      </View>
      <View style={styles.center}>
        <Logo large wordmark entrance />
        <EntranceBlock delayMs={1600} reduceMotion={reduceMotion} style={styles.copyBlock}>
          <Text style={styles.title}>Cuidar fica mais leve junto</Text>
          <Text style={styles.sub}>cuidar é lembrar.</Text>
          <View style={styles.rule} />
        </EntranceBlock>
      </View>
      <EntranceBlock delayMs={1900} reduceMotion={reduceMotion} style={styles.footer}>
        <Button label="Começar" onPress={() => router.push("/(auth)/signup")} />
        <Button label="Já tenho conta" secondary onPress={() => router.push("/(auth)/login")} />
        <View style={styles.captionRow}>
          <Lock size={12} color={colors.muted} strokeWidth={2.2} />
          <Text style={styles.caption}>Seus registros ficam guardados neste aparelho</Text>
        </View>
      </EntranceBlock>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: space.lg,
      paddingBottom: space.xl,
      justifyContent: "space-between",
      overflow: "hidden",
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      minHeight: 40,
      zIndex: 1,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 15,
      // Empurra o bloco marca+textos para o meio visual (HTML: margin-top 40).
      marginTop: 40,
      overflow: "visible",
      zIndex: 1,
    },
    copyBlock: {
      alignItems: "center",
      width: "100%",
    },
    title: {
      fontFamily: nunito.extrabold,
      fontSize: 23,
      fontWeight: "800",
      letterSpacing: -0.3,
      color: c.textStrong,
      textAlign: "center",
      marginTop: 0,
    },
    sub: {
      fontFamily: nunito.light,
      color: c.text,
      fontSize: 16,
      marginTop: 10,
      lineHeight: 22,
      textAlign: "center",
      fontWeight: "300",
      letterSpacing: 0.4,
    },
    rule: {
      width: 32,
      height: 3,
      backgroundColor: c.primary,
      marginTop: 26,
      borderRadius: radius.pill,
    },
    footer: { gap: 12, paddingBottom: 8, zIndex: 1 },
    captionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 8,
    },
    caption: {
      fontSize: 12.5,
      color: c.muted,
      textAlign: "center",
      lineHeight: 17,
    },
  });
}
