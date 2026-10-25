import * as WebBrowser from "expo-web-browser";
import { useMemo } from "react";
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { LegalTermVersionResponse } from "../api/types";
import { space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Button, Muted, Title } from "./ui";

async function openTermUrl(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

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
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Title>Termos e privacidade</Title>
          <Muted>Leia o conteúdo abaixo e aceite para continuar.</Muted>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {terms.map((term) => (
              <View key={term.termVersionId ?? term.termCode} style={styles.termBlock}>
                <Text style={styles.termTitle}>
                  {term.termName || term.termCode}
                  {term.versionLabel ? ` · v${term.versionLabel}` : ""}
                </Text>
                {term.contentText ? (
                  <Text style={styles.termBody}>{term.contentText}</Text>
                ) : (
                  <Muted>Conteúdo textual não disponível.</Muted>
                )}
                {term.contentUrl ? (
                  <Pressable
                    onPress={() => void openTermUrl(term.contentUrl!)}
                    accessibilityRole="link"
                  >
                    <Text style={styles.link}>Abrir versão completa no navegador</Text>
                  </Pressable>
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

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      padding: space.lg,
    },
    sheet: {
      backgroundColor: c.card,
      borderRadius: 16,
      padding: space.lg,
      gap: space.md,
      maxHeight: "88%",
    },
    scroll: { maxHeight: 280 },
    scrollContent: { gap: space.md, paddingBottom: space.sm },
    termBlock: { gap: 6 },
    termTitle: { fontWeight: "700", color: c.text, fontSize: 15 },
    termBody: { color: c.text, fontSize: 13, lineHeight: 19 },
    link: {
      color: c.primary,
      fontSize: 13,
      fontWeight: "600",
      textDecorationLine: "underline",
      marginTop: 4,
    },
    checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    box: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.bg,
      marginTop: 2,
    },
    boxOn: { backgroundColor: c.primary, borderColor: c.primary },
    checkText: { flex: 1, color: c.text, fontSize: 13, lineHeight: 18 },
  });
}
