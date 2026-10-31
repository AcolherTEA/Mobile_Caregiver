import { useId } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { useTheme } from "../theme/ThemeProvider";

function LogoMark({ size }: { size: number }) {
  const { colors } = useTheme();
  const rawId = useId().replace(/:/g, "");
  const gradId = `logoGrad-${rawId}`;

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
          stroke="#10b5a4"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Circle cx="15" cy="46" r="4" fill="#10b5a4" />
        <Circle cx="75" cy="46" r="4" fill="#10b5a4" />
        {/* fill sólido de reserva + gradiente (web às vezes falha o url(#id)) */}
        <Path
          d="M33 48c-5 0-5-7-1-8 5-1 4-9-1-9-6 0-6-9 0-10h7c-1-9 12-9 12 0h4c4 0 6 3 6 7v15c0 3-2 5-5 5H33Z"
          fill={colors.primary}
        />
        <Path
          d="M33 48c-5 0-5-7-1-8 5-1 4-9-1-9-6 0-6-9 0-10h7c-1-9 12-9 12 0h4c4 0 6 3 6 7v15c0 3-2 5-5 5H33Z"
          fill={`url(#${gradId})`}
        />
      </Svg>
    </View>
  );
}

/** Ícone só, ou marca horizontal (ícone + Acolher / TEA) como na identidade. */
export function Logo({
  large = false,
  size,
  wordmark = false,
}: {
  large?: boolean;
  size?: number;
  wordmark?: boolean;
}) {
  const { colors } = useTheme();
  const dim = size ?? (large ? (wordmark ? 92 : 114) : wordmark ? 40 : 48);
  const acolherSize = large ? 44 : 34;
  const teaSize = large ? 36 : 28;

  if (!wordmark) {
    return (
      <View style={{ overflow: "visible" }} accessibilityLabel="Acolher TEA">
        <LogoMark size={dim} />
      </View>
    );
  }

  return (
    <View
      style={[styles.row, large && styles.rowLarge]}
      accessibilityLabel="Acolher TEA"
      accessibilityRole="image"
    >
      <LogoMark size={dim} />
      <View style={styles.word}>
        <Text
          style={[
            styles.acolher,
            {
              color: colors.textStrong,
              fontSize: acolherSize,
              lineHeight: acolherSize + 4,
            },
          ]}
        >
          Acolher
        </Text>
        <Text
          style={[
            styles.tea,
            {
              color: colors.primary,
              fontSize: teaSize,
              lineHeight: teaSize + 4,
            },
          ]}
        >
          TEA
        </Text>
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
  tea: {
    fontWeight: "600",
    letterSpacing: 1.2,
    marginTop: 2,
  },
});
