import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { Phone, Users } from "lucide-react-native";
import { useState, useMemo } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { createCrisisAlert } from "../../src/api/careNetwork";
import { Button, ErrorText, Field, SoftPanel } from "../../src/components/ui";
import { usePatientStore } from "../../src/stores/patientStore";
import { type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

/** Tela só de alerta urgente (avisar rede / SAMU). O registro da crise fica em diary-fill. */
export default function CrisisAlertScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const patientId = usePatientStore((s) => s.selectedPatientId);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const alertMutation = useMutation({
    mutationFn: () => {
      if (!patientId) throw new Error("Sem paciente");
      return createCrisisAlert(patientId, {
        message: message.trim() || "Alerta de crise acionado pelo cuidador",
        notifyContacts: true,
      });
    },
    onSuccess: (res) => {
      router.push({
        pathname: "/(app)/notified",
        params: {
          count: String(res.notificationsEnqueued ?? 0),
          caregivers: String(res.caregiverNotificationsEnqueued ?? 0),
          contacts: String(res.contactNotificationsEnqueued ?? 0),
          attempted: String(res.contactsAttempted ?? 0),
        },
      });
    },
    onError: (err) => setError(authErrorMessage(err)),
  });

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top"]} style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← Voltar</Text>
        </Pressable>
        <Text style={styles.kicker}>ALERTA URGENTE</Text>
        <Text style={styles.title}>Avisar a rede agora</Text>
        <Text style={styles.sub}>
          Dispara notificações para os contatos de crise. Para contar o que aconteceu, use Registrar
          crise no Registro do dia.
        </Text>
      </SafeAreaView>
      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40, gap: 12 }}>
        <ErrorText>{error}</ErrorText>
        <Field
          label="Mensagem para a rede (opcional)"
          value={message}
          onChangeText={setMessage}
          placeholder="Onde está, o que precisa…"
        />
        <Button tone="red" onPress={() => Linking.openURL("tel:192")}>
          <Phone size={20} color={colors.onDanger} />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.btnTitle}>Ligar 192 (SAMU)</Text>
            <Text style={styles.btnSub}>Emergência médica</Text>
          </View>
        </Button>
        <Button
          tone="red"
          onPress={() => alertMutation.mutate()}
          disabled={!patientId || alertMutation.isPending}
        >
          <Users size={20} color={colors.onDanger} />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.btnTitle}>
              {alertMutation.isPending ? "Enviando…" : "Avisar a rede"}
            </Text>
            <Text style={styles.btnSub}>E-mail / SMS / push via API</Text>
          </View>
        </Button>
        <Button
          label="Gerenciar contatos desta criança"
          secondary
          onPress={() =>
            router.push({ pathname: "/(app)/contacts", params: { context: "crise" } })
          }
        />
        <Button
          label="Ir para o registro de crise"
          secondary
          onPress={() =>
            router.push({
              pathname: "/(app)/diary-fill",
              params: { outcomeCode: "CRISIS", adhoc: "1" },
            })
          }
        />
        <SoftPanel>
          <Text style={styles.soft}>
            Este alerta não substitui o registro. Depois que a situação estiver mais calma, registre
            o que aconteceu para o acompanhamento.
          </Text>
        </SoftPanel>
        <Button label="Ir para o guia" secondary onPress={() => router.push("/(app)/guide")} />
      </ScrollView>
    </View>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    header: {
      backgroundColor: c.dangerSolid,
      paddingHorizontal: 22,
      paddingBottom: 27,
    },
    back: { color: c.onDanger, marginBottom: 12, fontWeight: "600" },
    kicker: {
      color: c.onDanger,
      opacity: 0.85,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 1,
    },
    title: { color: c.onDanger, fontSize: 26, fontWeight: "700", marginTop: 6 },
    sub: {
      color: c.onDanger,
      opacity: 0.9,
      fontSize: 12.5,
      marginTop: 8,
      lineHeight: 18,
    },
    body: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
    btnTitle: { color: c.onDanger, fontWeight: "700", fontSize: 15 },
    btnSub: { color: c.onDanger, opacity: 0.85, fontSize: 12, marginTop: 2 },
    soft: { fontSize: 12.5, color: c.muted, lineHeight: 17 },
  });
}

