import * as WebBrowser from "expo-web-browser";
import { useMemo, useState } from "react";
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
import { Button, Muted, SelectionBox } from "./ui";

async function openTermUrl(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

export function TermReaderModal({
  term,
  visible,
  onClose,
}: {
  term: LegalTermVersionResponse | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (!term) return null;

  const title = term.termName || term.termCode;
  const version = term.versionLabel ? ` · v${term.versionLabel}` : "";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>
            {title}
            {version}
          </Text>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {term.contentText ? (
              <Text style={styles.body}>{term.contentText}</Text>
            ) : (
              <Muted>Conteúdo não disponível neste dispositivo.</Muted>
            )}
            {term.contentUrl ? (
              <Pressable
                onPress={() => void openTermUrl(term.contentUrl!)}
                accessibilityRole="link"
              >
                <Text style={styles.link}>Abrir versão completa no navegador</Text>
              </Pressable>
            ) : null}
          </ScrollView>
          <Button label="Fechar" secondary onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/**
 * Checkbox de aceite com links para ler cada termo (texto da API e/ou URL).
 */
export function TermsAcceptance({
  terms,
  accepted,
  onToggle,
}: {
  terms: LegalTermVersionResponse[];
  accepted: boolean;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [reading, setReading] = useState<LegalTermVersionResponse | null>(null);

  if (terms.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.linksBlock}>
        <Text style={styles.linksLabel}>Leia antes de aceitar:</Text>
        {terms.map((term) => {
          const label = term.termName || term.termCode;
          return (
            <Pressable
              key={term.termVersionId ?? term.termCode}
              onPress={() => {
                if (term.contentText) {
                  setReading(term);
                  return;
                }
                if (term.contentUrl) {
                  void openTermUrl(term.contentUrl);
                  return;
                }
                setReading(term);
              }}
              accessibilityRole="link"
              accessibilityLabel={`Ler ${label}`}
            >
              <Text style={styles.termLink}>
                {label}
                {term.versionLabel ? ` (v${term.versionLabel})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={styles.checkRow}
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        accessibilityLabel={
          terms.length === 1
            ? `Li e aceito ${terms[0].termName || "o termo acima"}`
            : "Li e aceito os termos acima"
        }
      >
        <SelectionBox checked={accepted} />
        <Text style={styles.checkText}>
          Li e aceito{" "}
          {terms.length === 1
            ? terms[0].termName || "o termo acima"
            : "os termos acima"}
        </Text>
      </Pressable>

      <TermReaderModal
        term={reading}
        visible={!!reading}
        onClose={() => setReading(null)}
      />
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: { marginTop: 18, gap: 12 },
    linksBlock: { gap: 8 },
    linksLabel: { fontSize: 12, fontWeight: "600", color: c.muted },
    termLink: {
      fontSize: 13,
      fontWeight: "600",
      color: c.primary,
      textDecorationLine: "underline",
      lineHeight: 20,
    },
    checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    checkText: { flex: 1, color: c.text, fontSize: 12, lineHeight: 18 },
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
    title: { fontSize: 17, fontWeight: "700", color: c.textStrong },
    scroll: { maxHeight: 360 },
    scrollContent: { gap: space.md, paddingBottom: space.sm },
    body: { color: c.text, fontSize: 13, lineHeight: 20 },
    link: {
      color: c.primary,
      fontSize: 13,
      fontWeight: "600",
      textDecorationLine: "underline",
    },
  });
}
