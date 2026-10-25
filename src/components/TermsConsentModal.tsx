import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { LegalTermVersionResponse } from "../api/types";
import { colors, space } from "../theme";
import { Button, Muted, Title } from "./ui";

type Props = {
  visible: boolean;
  terms: LegalTermVersionResponse[];
  accepted: boolean;
  busy?: boolean;
  onToggleAccepted: () => void;
  onAccept: () => void;
  onCancel: () => void;
};

export function TermsConsentModal({
  visible,
  terms,
  accepted,
  busy,
  onToggleAccepted,
  onAccept,
  onCancel,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Title>Termo de privacidade</Title>
          <Muted>Para continuar, leia e aceite o termo vigente.</Muted>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {terms.map((term) => (
              <View key={term.termVersionId ?? term.termCode} style={styles.termBlock}>
                <Text style={styles.termTitle}>
                  {term.termName || term.termCode}
                  {term.versionLabel ? ` · v${term.versionLabel}` : ""}
                </Text>
                {term.contentText ? (
                  <Text style={styles.termBody}>{term.contentText}</Text>
                ) : null}
                {term.contentUrl ? (
                  <Text style={styles.link}>{term.contentUrl}</Text>
                ) : null}
              </View>
            ))}
          </ScrollView>
          <Pressable style={styles.checkRow} onPress={onToggleAccepted}>
            <View style={[styles.box, accepted && styles.boxOn]} />
            <Text style={styles.checkText}>
              Li e aceito {terms.length > 1 ? "os termos acima" : "o termo acima"}
            </Text>
          </Pressable>
          <Button
            label={busy ? "Aguarde…" : "Aceitar e entrar"}
            onPress={onAccept}
            disabled={busy || !accepted}
          />
          <Button label="Cancelar" secondary onPress={onCancel} disabled={busy} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    padding: space.lg,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: space.lg,
    gap: space.md,
    maxHeight: "88%",
  },
  scroll: { maxHeight: 280 },
  scrollContent: { gap: space.md, paddingBottom: space.sm },
  termBlock: { gap: 6 },
  termTitle: { fontWeight: "700", color: colors.text, fontSize: 15 },
  termBody: { color: colors.text, fontSize: 13, lineHeight: 19 },
  link: { color: colors.primary, fontSize: 12 },
  checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    marginTop: 2,
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkText: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18 },
});
