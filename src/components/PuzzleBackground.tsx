import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useTheme } from "../theme/ThemeProvider";

const VIEW_W = 440;
const VIEW_H = 880;
const C = 140;
const COLS = 6;
const ROWS = 9;
const OX = -70;
const OY = -70;

type PieceAnim = "none" | "miss" | "gap" | "fill";

type PieceDef = {
  id: string;
  d: string;
  cx: number;
  cy: number;
  anim: PieceAnim;
  durationMs: number;
  phase: number;
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** RNG determinístico — mesmo seed do HTML de referência. */
function createRng(seed = 7) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function edge(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sign: number,
): string {
  const px = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t] as const;
  const a = px(0.4);
  const b = px(0.6);
  const r = 0.14 * C;
  return `L${a[0]} ${a[1]} A${r} ${r} 0 1 ${sign > 0 ? 0 : 1} ${b[0]} ${b[1]} L${x1} ${y1} `;
}

function buildPieces(): PieceDef[] {
  const rnd = createRng(7);
  const sg = () => (rnd() < 0.5 ? 1 : -1);
  const hor: number[][] = [];
  const ver: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    hor.push([]);
    ver.push([]);
    for (let c = 0; c < COLS; c++) {
      hor[r].push(sg());
      ver[r].push(sg());
    }
  }

  const pieces: PieceDef[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = OX + c * C;
      const y = OY + r * C;
      const top = r ? -hor[r - 1][c] : sg();
      const left = c ? -ver[r][c - 1] : sg();
      const d =
        `M${x} ${y} ` +
        edge(x, y, x + C, y, top) +
        edge(x + C, y, x + C, y + C, ver[r][c]) +
        edge(x + C, y + C, x, y + C, hor[r][c]) +
        edge(x, y + C, x, y, left) +
        "Z";

      const q = rnd();
      let anim: PieceAnim = "none";
      if (q < 0.1) anim = "miss";
      else if (q < 0.28) anim = "gap";
      else if (q < 0.5) anim = "fill";

      const durationMs = anim === "gap" || anim === "fill" ? (16 + rnd() * 14) * 1000 : 0;
      const phase = anim === "gap" || anim === "fill" ? rnd() : 0;

      pieces.push({
        id: `${r}-${c}`,
        d,
        cx: x + C / 2,
        cy: y + C / 2,
        anim,
        durationMs,
        phase,
      });
    }
  }
  return pieces;
}

const PIECES = buildPieces();

function sampleGap(t: number): { o: number; s: number } {
  "worklet";
  if (t < 0.38) return { o: 1, s: 1 };
  if (t < 0.5) {
    const u = (t - 0.38) / 0.12;
    return { o: 1 - u, s: 1 - 0.07 * u };
  }
  if (t < 0.62) return { o: 0, s: 0.93 };
  if (t < 0.74) {
    const u = (t - 0.62) / 0.12;
    return { o: u, s: 0.93 + 0.07 * u };
  }
  return { o: 1, s: 1 };
}

function sampleFill(t: number): { o: number; s: number } {
  "worklet";
  if (t < 0.34) return { o: 0, s: 0.93 };
  if (t < 0.48) {
    const u = (t - 0.34) / 0.14;
    return { o: u, s: 0.93 + 0.07 * u };
  }
  if (t < 0.7) return { o: 1, s: 1 };
  if (t < 0.84) {
    const u = (t - 0.7) / 0.14;
    return { o: 1 - u, s: 1 - 0.07 * u };
  }
  return { o: 0, s: 0.93 };
}

function PuzzlePiecePath({
  piece,
  color,
  fillOpacity,
  strokeOpacity,
  reduceMotion,
}: {
  piece: PieceDef;
  color: string;
  fillOpacity: number;
  strokeOpacity: number;
  reduceMotion: boolean;
}) {
  const progress = useSharedValue(0);
  const animate = piece.anim === "gap" || piece.anim === "fill";

  useEffect(() => {
    if (!animate || reduceMotion) {
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: piece.durationMs, easing: Easing.linear }),
      -1,
      false,
    );
  }, [animate, piece.durationMs, progress, reduceMotion]);

  const animatedProps = useAnimatedProps(() => {
    if (!animate || reduceMotion) {
      const frozen =
        piece.anim === "miss" ? { o: 0, s: 1 } : piece.anim === "fill" ? { o: 0, s: 0.93 } : { o: 1, s: 1 };
      return {
        opacity: frozen.o,
        transform: `translate(${piece.cx} ${piece.cy}) scale(${frozen.s}) translate(${-piece.cx} ${-piece.cy})`,
      };
    }
    const t = (progress.value + piece.phase) % 1;
    const { o, s } = piece.anim === "gap" ? sampleGap(t) : sampleFill(t);
    return {
      opacity: o,
      transform: `translate(${piece.cx} ${piece.cy}) scale(${s}) translate(${-piece.cx} ${-piece.cy})`,
    };
  }, [animate, piece, reduceMotion]);

  if (piece.anim === "miss" && !animate) {
    return (
      <Path
        d={piece.d}
        fill={color}
        fillOpacity={fillOpacity}
        stroke={color}
        strokeOpacity={strokeOpacity}
        strokeWidth={1.5}
        strokeLinejoin="round"
        opacity={0}
      />
    );
  }

  if (!animate) {
    return (
      <Path
        d={piece.d}
        fill={color}
        fillOpacity={fillOpacity}
        stroke={color}
        strokeOpacity={strokeOpacity}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    );
  }

  return (
    <AnimatedPath
      d={piece.d}
      fill={color}
      fillOpacity={fillOpacity}
      stroke={color}
      strokeOpacity={strokeOpacity}
      strokeWidth={1.5}
      strokeLinejoin="round"
      animatedProps={animatedProps}
    />
  );
}

/** Fundo de peças de quebra-cabeça com fade in/out suave (tela inicial). */
export function PuzzleBackground() {
  const { colors, isDark } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (alive) setReduceMotion(Boolean(v));
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      setReduceMotion(Boolean(v));
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const fillOpacity = isDark ? 0.024 : 0.035;
  const strokeOpacity = isDark ? 0.058 : 0.075;
  const pieceColor = colors.primary;

  const paths = useMemo(
    () =>
      PIECES.map((piece) => (
        <PuzzlePiecePath
          key={piece.id}
          piece={piece}
          color={pieceColor}
          fillOpacity={fillOpacity}
          strokeOpacity={strokeOpacity}
          reduceMotion={reduceMotion}
        />
      )),
    [fillOpacity, pieceColor, reduceMotion, strokeOpacity],
  );

  return (
    <View
      pointerEvents="none"
      style={styles.wrap}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
      >
        {paths}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
  },
});
