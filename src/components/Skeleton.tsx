import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PageHeading } from "./ui";
import { space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

export function Skeleton({
  style,
  height = 14,
  width = "100%",
  radius = 8,
}: {
  style?: StyleProp<ViewStyle>;
  height?: number;
  width?: number | `${number}%`;
  radius?: number;
}) {
  const { colors } = useTheme();
  const shift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shift, {
        toValue: 1,
        duration: 1400,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [shift]);

  const translateX = shift.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 80],
  });

  return (
    <View
      style={[
        {
          height,
          width: width as number | `${number}%`,
          borderRadius: radius,
          backgroundColor: colors.softBrand || colors.soft,
          overflow: "hidden",
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: "45%",
          opacity: 0.55,
          backgroundColor: colors.card,
          transform: [{ translateX }],
        }}
      />
    </View>
  );
}

export function SkeletonText({
  lines = 3,
  style,
}: {
  lines?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 8 }, style]}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={12} width={i === lines - 1 ? "65%" : "100%"} radius={999} />
      ))}
    </View>
  );
}

export function PageSkeleton({
  variant = "list",
  title,
  onBack,
}: {
  variant?: "list" | "form" | "cards" | "diary";
  title?: string;
  onBack?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const body =
    variant === "form" ? (
      <View style={styles.gap}>
        <Skeleton height={44} radius={14} />
        <Skeleton height={44} radius={14} />
        <Skeleton height={44} width="70%" radius={14} />
        <Skeleton height={48} width={140} radius={999} />
      </View>
    ) : variant === "cards" ? (
      <View style={styles.gap}>
        <Skeleton height={100} radius={16} />
        <Skeleton height={100} radius={16} />
        <Skeleton height={100} radius={16} />
      </View>
    ) : variant === "diary" ? (
      <View style={styles.gap}>
        <View style={styles.row}>
          <Skeleton height={56} width={56} radius={16} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton height={14} width="50%" radius={999} />
            <Skeleton height={12} width="80%" radius={999} />
          </View>
        </View>
        <Skeleton height={72} radius={16} />
        <Skeleton height={72} radius={16} />
        <Skeleton height={72} radius={16} />
      </View>
    ) : (
      <View style={styles.gap}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={64} radius={16} />
        ))}
      </View>
    );

  if (title) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title={title} onBack={onBack} />
        <View style={styles.body} accessibilityLabel="Carregando" accessible>
          {body}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.body} accessibilityLabel="Carregando" accessible>
      {body}
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: space.lg,
      paddingTop: space.sm,
    },
    body: {
      flex: 1,
      paddingTop: space.sm,
    },
    gap: { gap: 12 },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
  });
}
