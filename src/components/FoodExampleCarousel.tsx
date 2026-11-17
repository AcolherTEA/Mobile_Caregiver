import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Apple,
  Banana,
  Bean,
  Beef,
  Candy,
  Carrot,
  Cookie,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Grape,
  Hand,
  Heart,
  IceCreamCone,
  Leaf,
  MessageCircle,
  Milk,
  Play,
  Sandwich,
  Share2,
  Smile,
  Users,
  Utensils,
  Wheat,
  type LucideIcon,
} from "lucide-react-native";

import type { UiExample } from "../api/types";
import { radius, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

const ICON_MAP: Record<string, LucideIcon> = {
  apple: Apple,
  banana: Banana,
  orange: Apple,
  grape: Grape,
  strawberry: Grape,
  carrot: Carrot,
  broccoli: Leaf,
  tomato: Apple,
  leaf: Leaf,
  vegetable: Carrot,
  rice: Wheat,
  pasta: Wheat,
  bread: Sandwich,
  oats: Wheat,
  cookie: Cookie,
  can: Cookie,
  sausage: Drumstick,
  deli: Sandwich,
  soda: CupSoda,
  beef: Beef,
  chicken: Drumstick,
  fish: Fish,
  egg: Egg,
  milk: Milk,
  cheese: Milk,
  yogurt: Milk,
  candy: Candy,
  icecream: IceCreamCone,
  lollipop: Candy,
  chocolate: Candy,
  bean: Bean,
  users: Users,
  message: MessageCircle,
  play: Play,
  hand: Hand,
  share: Share2,
  heart: Heart,
  smile: Smile,
};

/** ~3.5s por chip — ritmo suave estilo mock HTML. */
const MS_PER_CHIP = 3500;

type Props = {
  examples: UiExample[];
  accessibilityLabel?: string;
};

function Chip({
  ex,
  colors,
  styles,
}: {
  ex: UiExample;
  colors: ThemeColors;
  styles: ReturnType<typeof makeStyles>;
}) {
  const Icon = ICON_MAP[ex.icon] ?? Utensils;
  return (
    <View style={styles.chip}>
      <View style={styles.iconWrap}>
        <Icon size={16} color={colors.primary} strokeWidth={2.2} />
      </View>
      <Text style={styles.chipLabel}>{ex.label}</Text>
    </View>
  );
}

/** Carrossel em loop contínuo (esquerda → direita). */
export function FoodExampleCarousel({ examples, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const items = examples.filter((e) => e?.label);

  const offset = useRef(new Animated.Value(0)).current;
  const [segmentWidth, setSegmentWidth] = useState(0);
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

  useEffect(() => {
    if (reduceMotion || segmentWidth <= 0 || items.length === 0) {
      offset.stopAnimation();
      offset.setValue(0);
      return;
    }

    // Começa deslocado à esquerda e desliza até 0 → itens andam da esq. → dir.
    offset.setValue(-segmentWidth);
    const duration = Math.max(items.length * MS_PER_CHIP, 16000);
    const loop = Animated.loop(
      Animated.timing(offset, {
        toValue: 0,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [offset, segmentWidth, items.length, reduceMotion]);

  if (!items.length) return null;

  // Duas cópias iguais: quando o offset volta de -W → 0, o loop reinicia sem salto.
  const renderRow = (keyPrefix: string) =>
    items.map((ex, i) => (
      <Chip key={`${keyPrefix}-${ex.label}-${i}`} ex={ex} colors={colors} styles={styles} />
    ));

  return (
    <View
      style={styles.wrap}
      accessibilityLabel={accessibilityLabel ?? "Exemplos de alimentos"}
    >
      <View style={styles.viewport}>
        <Animated.View
          style={[styles.track, { transform: [{ translateX: offset }] }]}
        >
          <View
            style={styles.segment}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0) {
                setSegmentWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev));
              }
            }}
          >
            {renderRow("a")}
          </View>
          <View style={styles.segment}>{renderRow("b")}</View>
        </Animated.View>
      </View>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      marginHorizontal: -4,
      marginTop: 4,
      marginBottom: 4,
    },
    viewport: {
      overflow: "hidden",
    },
    track: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "nowrap",
    },
    segment: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 4,
      paddingHorizontal: 4,
      flexShrink: 0,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: radius.pill,
      paddingVertical: 5,
      paddingLeft: 6,
      paddingRight: 12,
    },
    iconWrap: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    chipLabel: {
      fontSize: 12.5,
      fontWeight: "600",
      color: c.textStrong,
    },
  });
}
