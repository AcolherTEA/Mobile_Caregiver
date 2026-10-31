import { useEffect, useId } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  interpolate,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from "react-native-svg";

import { nunito } from "../theme/nunito";
import { useTheme } from "../theme/ThemeProvider";
import {
  WELCOME_ENTRANCE as T,
  welcomeDrawEase,
  welcomeEaseOut,
  welcomeInOut,
  useWelcomeMotion,
} from "./welcomeEntrance";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SMILE_LEN = 100;

/** Peça do HTML de referência (viewBox 0–100, depois scale 0.3). */
const HERO_PIECE_D =
  "M0,0 H100 V40 A14 14 0 1 1 100 60 V100 H0 V60 A14 14 0 1 0 0 40 Z";

/** Marca completa usada fora da welcome. */
const APP_PIECE_D =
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

/**
 * Marca da welcome: sorriso côncavo + bolinhas (exceção vs HTML) + peça do HTML.
 * Bolinhas só no fim do traço.
 */
function HeroLogoMark({
  size,
  play,
  showFinal,
}: {
  size: number;
  play: boolean;
  /** Preferência conhecida e sem animação — estado final. */
  showFinal: boolean;
}) {
  const { colors, isDark } = useTheme();
  const accent = isDark ? colors.primary : "#0b8f8f";
  const draw = useSharedValue(showFinal ? 1 : 0);
  const jump = useSharedValue(showFinal ? 1 : 0);

  useEffect(() => {
    if (showFinal) {
      cancelAnimation(draw);
      cancelAnimation(jump);
      draw.value = 1;
      jump.value = 1;
      return;
    }
    if (!play) {
      draw.value = 0;
      jump.value = 0;
      return;
    }
    draw.value = 0;
    jump.value = 0;
    const tDraw = setTimeout(() => {
      draw.value = withTiming(1, {
        duration: T.smileDrawDuration,
        easing: welcomeDrawEase,
      });
    }, T.smileDrawDelay);
    const tJump = setTimeout(() => {
      jump.value = withTiming(1, {
        duration: T.smileJumpDuration,
        easing: welcomeInOut,
      });
    }, T.smileJumpDelay);
    return () => {
      clearTimeout(tDraw);
      clearTimeout(tJump);
      cancelAnimation(draw);
      cancelAnimation(jump);
    };
  }, [draw, jump, play, showFinal]);

  const smileD = "M4 26 A28 34 0 0 0 60 26";
  const smileOrigin = { x: 32, y: 26 };

  const smileProps = useAnimatedProps(() => {
    const sag = jump.value > 0 ? sampleSag(jump.value) : 1;
    const visible = draw.value > 0.02 ? 1 : 0;
    return {
      strokeDashoffset: SMILE_LEN * (1 - draw.value),
      opacity: visible,
      transform: `translate(${smileOrigin.x} ${smileOrigin.y}) scale(1 ${sag}) translate(${-smileOrigin.x} ${-smileOrigin.y})`,
    };
  });

  const dotsProps = useAnimatedProps(() => ({
    opacity: interpolate(draw.value, [0.85, 1], [0, 1], "clamp"),
  }));

  const pieceProps = useAnimatedProps(() => {
    const j = sampleJump(jump.value);
    return {
      opacity: j.o,
      transform: `translate(32 27) translate(0 ${j.ty}) scale(${j.sx} ${j.sy}) translate(-18.6 -15) scale(0.3)`,
    };
  });

  return (
    <View style={{ width: size, height: size, overflow: "visible" }} accessibilityElementsHidden>
      <Svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        style={{ overflow: "visible" }}
      >
        <AnimatedPath
          d={smileD}
          stroke={accent}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${SMILE_LEN} ${SMILE_LEN}`}
          animatedProps={smileProps}
        />
        <AnimatedCircle cx="4" cy="26" r="3.5" fill={accent} animatedProps={dotsProps} />
        <AnimatedCircle cx="60" cy="26" r="3.5" fill={accent} animatedProps={dotsProps} />
        <AnimatedG animatedProps={pieceProps}>
          <Path d={HERO_PIECE_D} fill={accent} />
        </AnimatedG>
      </Svg>
    </View>
  );
}

function AppLogoMark({ size }: { size: number }) {
  const { colors, isDark } = useTheme();
  const rawId = useId().replace(/:/g, "");
  const gradId = `logoGrad-${rawId}`;
  const accent = isDark ? colors.primary : "#10b5a4";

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
        <Path
          d="M15 48a30 30 0 0 0 60 0"
          stroke={accent}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Path d={APP_PIECE_D} fill={colors.primary} />
        <Path d={APP_PIECE_D} fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

function TeaLetterView({
  ch,
  progress,
  color,
  fontSize,
  lineHeight,
  tracking,
}: {
  ch: string;
  progress: SharedValue<number>;
  color: string;
  fontSize: number;
  lineHeight: number;
  tracking: number;
}) {
  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [6, 0]) },
      { scale: interpolate(progress.value, [0, 1], [0.8, 1]) },
    ],
  }));

  return (
    <Animated.View style={[{ paddingHorizontal: tracking / 2 }, animStyle]}>
      <Text
        style={[
          styles.tea,
          {
            color,
            fontFamily: nunito.extrabold,
            fontSize,
            lineHeight,
          },
        ]}
      >
        {ch}
      </Text>
    </Animated.View>
  );
}

/** TEA: setTimeout + withTiming (estável no web); só dispara com play. */
function TeaLetters({
  color,
  fontSize,
  lineHeight,
  play,
  showFinal,
}: {
  color: string;
  fontSize: number;
  lineHeight: number;
  play: boolean;
  showFinal: boolean;
}) {
  const letters = ["T", "E", "A"] as const;
  const tracking = fontSize * 0.06;
  const tProgress = useSharedValue(showFinal ? 1 : 0);
  const eProgress = useSharedValue(showFinal ? 1 : 0);
  const aProgress = useSharedValue(showFinal ? 1 : 0);
  const progresses = [tProgress, eProgress, aProgress];

  useEffect(() => {
    if (showFinal) {
      progresses.forEach((p) => {
        cancelAnimation(p);
        p.value = 1;
      });
      return;
    }
    if (!play) {
      progresses.forEach((p) => {
        cancelAnimation(p);
        p.value = 0;
      });
      return;
    }

    progresses.forEach((p) => {
      cancelAnimation(p);
      p.value = 0;
    });

    const timers = letters.map((_, i) =>
      setTimeout(() => {
        progresses[i].value = withTiming(1, {
          duration: T.teaDuration,
          easing: welcomeEaseOut,
        });
      }, T.teaBaseDelay + i * T.teaStagger),
    );

    return () => {
      timers.forEach(clearTimeout);
      progresses.forEach((p) => cancelAnimation(p));
    };
    // progresses estáveis (shared values)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, showFinal]);

  return (
    <View style={styles.teaRow}>
      {letters.map((ch, i) => (
        <TeaLetterView
          key={ch}
          ch={ch}
          progress={progresses[i]}
          color={color}
          fontSize={fontSize}
          lineHeight={lineHeight}
          tracking={tracking}
        />
      ))}
    </View>
  );
}

/** Ícone só, ou marca horizontal (ícone + Acolher / TEA) como na identidade. */
export function Logo({
  large = false,
  size,
  wordmark = false,
  entrance = false,
  /** Motion gate compartilhado com a welcome (evita dessincronizar). */
  motion,
}: {
  large?: boolean;
  size?: number;
  wordmark?: boolean;
  /** Animação de abertura (welcome). */
  entrance?: boolean;
  motion?: ReturnType<typeof useWelcomeMotion>;
}) {
  const { colors } = useTheme();
  const localMotion = useWelcomeMotion(entrance && !motion);
  const { ready, reduceMotion, play } = motion ?? localMotion;
  const showFinal = entrance && ready && reduceMotion;
  const waiting = entrance && !ready;

  const hero = large && wordmark;
  const dim = size ?? (hero ? 104 : large ? 114 : wordmark ? 40 : 48);
  const acolherSize = hero ? 58 : large ? 44 : 34;
  const teaSize = hero ? 38 : large ? 36 : 28;
  const acolherProgress = useSharedValue(showFinal || !entrance ? 1 : 0);

  useEffect(() => {
    if (!entrance) {
      acolherProgress.value = 1;
      return;
    }
    if (waiting) {
      acolherProgress.value = 0;
      return;
    }
    if (showFinal) {
      cancelAnimation(acolherProgress);
      acolherProgress.value = 1;
      return;
    }
    if (!play) return;
    acolherProgress.value = 0;
    acolherProgress.value = withTiming(1, {
      duration: T.acolherDuration,
      easing: welcomeEaseOut,
    });
    return () => cancelAnimation(acolherProgress);
  }, [acolherProgress, entrance, play, showFinal, waiting]);

  const acolherStyle = useAnimatedStyle(() => ({
    opacity: acolherProgress.value,
    transform: [{ translateY: interpolate(acolherProgress.value, [0, 1], [8, 0]) }],
  }));

  if (!wordmark) {
    return (
      <View style={{ overflow: "visible" }} accessibilityLabel="Acolher TEA">
        <AppLogoMark size={dim} />
      </View>
    );
  }

  return (
    <View
      style={[styles.row, hero && styles.rowHero]}
      accessibilityLabel="Acolher TEA"
      accessibilityRole="image"
    >
      {hero ? (
        <HeroLogoMark size={dim} play={play} showFinal={showFinal} />
      ) : (
        <AppLogoMark size={dim} />
      )}
      <View style={styles.word}>
        <Animated.Text
          style={[
            styles.acolher,
            {
              color: colors.textStrong,
              fontFamily: nunito.extrabold,
              fontSize: acolherSize,
              lineHeight: acolherSize + (hero ? 2 : 4),
              letterSpacing: hero ? -0.5 : -0.8,
            },
            acolherStyle,
          ]}
        >
          Acolher
        </Animated.Text>
        <TeaLetters
          color={colors.primary}
          fontSize={teaSize}
          lineHeight={teaSize + (hero ? 2 : 4)}
          play={play}
          showFinal={showFinal}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    overflow: "visible",
  },
  rowHero: {
    gap: 14,
    marginBottom: 38,
  },
  word: {
    justifyContent: "center",
    overflow: "visible",
  },
  acolher: {
    fontWeight: "800",
  },
  teaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  tea: {
    fontWeight: "800",
  },
});
