import { useEffect, useId, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from "react-native-svg";

import { nunito } from "../theme/nunito";
import { useTheme } from "../theme/ThemeProvider";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SMILE_LEN = 100;
const PIECE_D =
  "M33 48c-5 0-5-7-1-8 5-1 4-9-1-9-6 0-6-9 0-10h7c-1-9 12-9 12 0h4c4 0 6 3 6 7v15c0 3-2 5-5 5H33Z";

function sampleJump(t: number): { o: number; ty: number; sx: number; sy: number } {
  "worklet";
  if (t <= 0) return { o: 0, ty: 12, sx: 0.3, sy: 0.3 };
  if (t < 0.12) {
    const u = t / 0.12;
    return {
      o: u,
      ty: 12 + u,
      sx: 0.3 + 0.85 * u,
      sy: 0.3 + 0.15 * u,
    };
  }
  if (t < 0.4) {
    const u = (t - 0.12) / 0.28;
    return {
      o: 1,
      ty: 13 + (-6 - 13) * u,
      sx: 1.15 + (0.9 - 1.15) * u,
      sy: 0.45 + (1.15 - 0.45) * u,
    };
  }
  if (t < 0.62) {
    const u = (t - 0.4) / 0.22;
    return {
      o: 1,
      ty: -6 + (1 - -6) * u,
      sx: 0.9 + (1.12 - 0.9) * u,
      sy: 1.15 + (0.88 - 1.15) * u,
    };
  }
  if (t < 0.8) {
    const u = (t - 0.62) / 0.18;
    return {
      o: 1,
      ty: 1 + (-1.5 - 1) * u,
      sx: 1.12 + (0.97 - 1.12) * u,
      sy: 0.88 + (1.04 - 0.88) * u,
    };
  }
  const u = (t - 0.8) / 0.2;
  return {
    o: 1,
    ty: -1.5 * (1 - u),
    sx: 0.97 + (1 - 0.97) * u,
    sy: 1.04 + (1 - 1.04) * u,
  };
}

function sampleSag(t: number): number {
  "worklet";
  if (t < 0.12) return 1 + 0.28 * (t / 0.12);
  if (t < 0.32) return 1.28 + (0.9 - 1.28) * ((t - 0.12) / 0.2);
  if (t < 0.55) return 0.9 + (1 - 0.9) * ((t - 0.32) / 0.23);
  if (t < 0.62) return 1 + 0.14 * ((t - 0.55) / 0.07);
  if (t < 0.78) return 1.14 + (0.97 - 1.14) * ((t - 0.62) / 0.16);
  if (t < 0.9) return 0.97 + (1.02 - 0.97) * ((t - 0.78) / 0.12);
  return 1.02 + (1 - 1.02) * ((t - 0.9) / 0.1);
}

function LogoMark({
  size,
  entrance,
  reduceMotion,
}: {
  size: number;
  entrance: boolean;
  reduceMotion: boolean;
}) {
  const { colors, isDark } = useTheme();
  const rawId = useId().replace(/:/g, "");
  const gradId = `logoGrad-${rawId}`;
  const draw = useSharedValue(entrance && !reduceMotion ? 0 : 1);
  const jump = useSharedValue(entrance && !reduceMotion ? 0 : 1);
  const accent = isDark ? colors.primary : "#10b5a4";

  useEffect(() => {
    if (!entrance || reduceMotion) {
      draw.value = 1;
      jump.value = 1;
      return;
    }
    draw.value = 0;
    jump.value = 0;
    draw.value = withDelay(
      1300,
      withTiming(1, { duration: 1000, easing: Easing.bezier(0.6, 0, 0.3, 1) }),
    );
    jump.value = withDelay(
      2300,
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
    );
  }, [draw, entrance, jump, reduceMotion]);

  const smileProps = useAnimatedProps(() => {
    const sag = jump.value > 0 ? sampleSag(jump.value) : 1;
    return {
      strokeDashoffset: SMILE_LEN * (1 - draw.value),
      opacity: interpolate(draw.value, [0, 0.04, 1], [0, 1, 1]),
      transform: `translate(45 48) scale(1 ${sag}) translate(-45 -48)`,
    };
  });

  const dotsProps = useAnimatedProps(() => ({
    opacity: interpolate(draw.value, [0, 0.15, 1], [0, 1, 1]),
  }));

  const pieceProps = useAnimatedProps(() => {
    const j = sampleJump(jump.value);
    // Âncora no centro aproximado da peça (~48, 33)
    return {
      opacity: j.o,
      transform: `translate(48 33) translate(0 ${j.ty}) scale(${j.sx} ${j.sy}) translate(-48 -33)`,
    };
  });

  return (
    <View style={{ width: size, height: size, overflow: "visible" }} accessibilityElementsHidden>
      <Svg
        viewBox="-2 -2 94 94"
        width={size}
        height={size}
        fill="none"
        style={{ overflow: "visible" }}
      >
        <Defs>
          <LinearGradient
            id={gradId}
            x1="25"
            y1="18"
            x2="62"
            y2="49"
            gradientUnits="userSpaceOnUse"
          >
            <Stop stopColor="#0B5C6B" />
            <Stop offset="0.5" stopColor="#2A8F9E" />
            <Stop offset="1" stopColor="#3DA9B8" />
          </LinearGradient>
        </Defs>
        <AnimatedPath
          d="M15 48a30 30 0 0 0 60 0"
          stroke={accent}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${SMILE_LEN} ${SMILE_LEN}`}
          animatedProps={smileProps}
        />
        <AnimatedCircle cx="15" cy="46" r="4" fill={accent} animatedProps={dotsProps} />
        <AnimatedCircle cx="75" cy="46" r="4" fill={accent} animatedProps={dotsProps} />
        <AnimatedG animatedProps={pieceProps}>
          <Path d={PIECE_D} fill={colors.primary} />
          <Path d={PIECE_D} fill={`url(#${gradId})`} />
        </AnimatedG>
      </Svg>
    </View>
  );
}

function TeaLetters({
  color,
  fontSize,
  lineHeight,
  entrance,
  reduceMotion,
}: {
  color: string;
  fontSize: number;
  lineHeight: number;
  entrance: boolean;
  reduceMotion: boolean;
}) {
  const letters = ["T", "E", "A"] as const;
  return (
    <View style={styles.teaRow}>
      {letters.map((ch, i) => (
        <TeaLetter
          key={ch}
          ch={ch}
          index={i}
          color={color}
          fontSize={fontSize}
          lineHeight={lineHeight}
          entrance={entrance}
          reduceMotion={reduceMotion}
        />
      ))}
    </View>
  );
}

function TeaLetter({
  ch,
  index,
  color,
  fontSize,
  lineHeight,
  entrance,
  reduceMotion,
}: {
  ch: string;
  index: number;
  color: string;
  fontSize: number;
  lineHeight: number;
  entrance: boolean;
  reduceMotion: boolean;
}) {
  const progress = useSharedValue(entrance && !reduceMotion ? 0 : 1);

  useEffect(() => {
    if (!entrance || reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      600 + index * 140,
      withTiming(1, { duration: 450, easing: Easing.out(Easing.ease) }),
    );
  }, [entrance, index, progress, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [6, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.8, 1]) },
    ],
  }));

  return (
    <Animated.Text
      style={[
        styles.tea,
        {
          color,
          fontFamily: nunito.extrabold,
          fontSize,
          lineHeight,
        },
        style,
      ]}
    >
      {ch}
    </Animated.Text>
  );
}

/** Ícone só, ou marca horizontal (ícone + Acolher / TEA) como na identidade. */
export function Logo({
  large = false,
  size,
  wordmark = false,
  entrance = false,
}: {
  large?: boolean;
  size?: number;
  wordmark?: boolean;
  /** Animação de abertura (welcome). */
  entrance?: boolean;
}) {
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  const dim = size ?? (large ? (wordmark ? 92 : 114) : wordmark ? 40 : 48);
  const acolherSize = large ? 44 : 34;
  const teaSize = large ? 36 : 28;
  const acolherProgress = useSharedValue(entrance && !reduceMotion ? 0 : 1);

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

  useEffect(() => {
    if (!entrance || !wordmark || reduceMotion) {
      acolherProgress.value = 1;
      return;
    }
    acolherProgress.value = 0;
    acolherProgress.value = withTiming(1, {
      duration: 700,
      easing: Easing.out(Easing.ease),
    });
  }, [acolherProgress, entrance, reduceMotion, wordmark]);

  const acolherStyle = useAnimatedStyle(() => ({
    opacity: acolherProgress.value,
    transform: [{ translateY: interpolate(acolherProgress.value, [0, 1], [8, 0]) }],
  }));

  if (!wordmark) {
    return (
      <View style={{ overflow: "visible" }} accessibilityLabel="Acolher TEA">
        <LogoMark size={dim} entrance={false} reduceMotion />
      </View>
    );
  }

  return (
    <View
      style={[styles.row, large && styles.rowLarge]}
      accessibilityLabel="Acolher TEA"
      accessibilityRole="image"
    >
      <LogoMark size={dim} entrance={entrance} reduceMotion={reduceMotion} />
      <View style={styles.word}>
        <Animated.Text
          style={[
            styles.acolher,
            {
              color: colors.textStrong,
              fontFamily: nunito.extrabold,
              fontSize: acolherSize,
              lineHeight: acolherSize + 4,
            },
            acolherStyle,
          ]}
        >
          Acolher
        </Animated.Text>
        <TeaLetters
          color={colors.primary}
          fontSize={teaSize}
          lineHeight={teaSize + 4}
          entrance={entrance}
          reduceMotion={reduceMotion}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    overflow: "visible",
  },
  rowLarge: {
    gap: 16,
  },
  word: {
    justifyContent: "center",
    overflow: "visible",
  },
  acolher: {
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  teaRow: {
    flexDirection: "row",
    marginTop: 2,
  },
  tea: {
    fontWeight: "800",
    letterSpacing: 1.2,
  },
});
