import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { radius, space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui";

type Props = {
  visible: boolean;
  title?: string;
  message?: string;
  saving?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
};

export function ConfirmSaveModal({
  visible,
  title = "Salvar antes de sair?",
  message = "Você respondeu algumas perguntas. Quer guardar o que já preencheu?",
  saving,
  onSave,
  onDiscard,
  onCancel,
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
              label={saving ? "Salvando…" : "Salvar e sair"}
              onPress={onSave}
              disabled={saving}
            />
            <Button label="Sair sem salvar" secondary onPress={onDiscard} disabled={saving} />
            <Pressable onPress={onCancel} style={styles.cancel} disabled={saving}>
              <Text style={styles.cancelText}>Continuar preenchendo</Text>
            </Pressable>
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
    cancel: { alignItems: "center", paddingVertical: 10 },
    cancelText: { color: c.primary, fontWeight: "600", fontSize: 13 },
  });
}
