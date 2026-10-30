import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

export type ToastKind = "success" | "error" | "info";

type ToastItem = {
  id: number;
  kind: ToastKind;
  message: string;
};

type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nextId++;
    setItems((prev) => [...prev.slice(-2), { id, kind, message }]);
    const ms = kind === "error" ? 6500 : 4200;
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, ms);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
      info: (message) => push("info", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastHost items={items} onDismiss={(id) => setItems((prev) => prev.filter((t) => t.id !== id))} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => undefined,
      error: () => undefined,
      info: () => undefined,
    };
  }
  return ctx;
}

function ToastHost({
  items,
  onDismiss,
}: {
  items: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: Math.max(insets.bottom, 12) + 8 }]}>
      {items.map((t) => (
        <ToastCard key={t.id} item={t} styles={styles} onDismiss={() => onDismiss(t.id)} />
      ))}
    </View>
  );
}

function ToastCard({
  item,
  styles,
  onDismiss,
}: {
  item: ToastItem;
  styles: ReturnType<typeof makeStyles>;
  onDismiss: () => void;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  const tone =
    item.kind === "success"
      ? styles.success
      : item.kind === "error"
        ? styles.error
        : styles.info;

  return (
    <Animated.View style={[styles.card, tone, { opacity, transform: [{ translateY }] }]}>
      <Text style={styles.message} accessibilityRole="alert">
        {item.message}
      </Text>
      <Pressable onPress={onDismiss} hitSlop={10} accessibilityLabel="Fechar">
        <Text style={styles.dismiss}>✕</Text>
      </Pressable>
    </Animated.View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    host: {
      position: "absolute",
      left: space.md,
      right: space.md,
      zIndex: 100,
      gap: 8,
    },
    card: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      borderRadius: 16,
      borderWidth: 1.5,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: c.card,
      shadowColor: "#000",
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    success: { borderColor: c.success },
    error: { borderColor: c.danger },
    info: { borderColor: c.primary },
    message: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: c.textStrong,
      lineHeight: 18,
    },
    dismiss: {
      fontSize: 14,
      color: c.muted,
      paddingHorizontal: 2,
    },
  });
}
