import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { radius, space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui";

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirming?: boolean;
  /** Destructive actions use the red tone. */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Terceira ação opcional (ex.: “Encerrar neste aparelho”). */
  altLabel?: string;
  onAlt?: () => void;
  altDestructive?: boolean;
};

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  confirming,
  destructive,
  onConfirm,
  onCancel,
  altLabel,
  onAlt,
  altDestructive,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.overlay} onPress={onCancel}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <Button
              label={confirming ? "Aguarde…" : confirmLabel}
              onPress={onConfirm}
              disabled={confirming}
              tone={destructive ? "red" : "primary"}
            />
            {altLabel && onAlt ? (
              <Button
                label={altLabel}
                onPress={onAlt}
                disabled={confirming}
                tone={altDestructive ? "red" : "primary"}
                secondary={!altDestructive}
              />
            ) : null}
            <Button
              label={cancelLabel}
              secondary
              onPress={onCancel}
              disabled={confirming}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      padding: space.lg,
    },
    card: {
      backgroundColor: c.card,
      borderRadius: radius.lg,
      padding: 22,
      gap: 12,
      borderWidth: 1,
      borderColor: c.line,
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: c.textStrong,
      letterSpacing: -0.3,
    },
    message: {
      fontSize: 13,
      color: c.muted,
      lineHeight: 19,
    },
    actions: { gap: 10, marginTop: 8 },
  });
}
