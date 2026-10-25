import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import type { ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

type Props = {
  percent: number;
  size?: number;
  strokeWidth?: number;
};

/** Anel de progresso SVG — o preenchimento acompanha a porcentagem. */
export function ScoreRing({ percent, size = 64, strokeWidth = 5 }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);

  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${clamped} por cento`}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.line}
          strokeWidth={strokeWidth}
          fill={colors.card}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primary}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={styles.num}>{clamped}</Text>
        <Text style={styles.pct}>%</Text>
      </View>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    center: {
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
    },
    num: { fontSize: 16, fontWeight: "800", color: c.primary, letterSpacing: -0.5 },
    pct: { fontSize: 11, fontWeight: "700", color: c.primary, marginTop: 2 },
  });
}
