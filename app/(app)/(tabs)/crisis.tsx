import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { Phone, Users } from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import { createCrisisAlert } from "../../../src/api/careNetwork";
import { Button, ErrorText, Field, SoftPanel } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors } from "../../../src/theme";

export default function CrisisScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const alertMutation = useMutation({
    mutationFn: () => {
      if (!patientId) throw new Error("Sem paciente");
      return createCrisisAlert(patientId, {
        message: message.trim() || "Alerta de crise acionado pelo cuidador",
        notifyContacts: true,
      });
    },
    onSuccess: (res) => {
      setDoneMsg(
        `Alerta registrado. ${res.notificationsEnqueued ?? 0} notificação(ões) enfileirada(s).`,
      );
      router.push({
        pathname: "/(app)/(tabs)/notified",
        params: { count: String(res.notificationsEnqueued ?? 0) },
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
        <Text style={styles.kicker}>ALERTA</Text>
        <Text style={styles.title}>Momento de crise</Text>
        <Text style={styles.sub}>
          Você não está sozinha. O backend avisa a rede (e-mail/SMS/push) e você pode registrar o
          desfecho avulso depois.
        </Text>
      </SafeAreaView>
      <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40, gap: 12 }}>
        <ErrorText>{error}</ErrorText>
        {doneMsg ? <Text style={styles.ok}>{doneMsg}</Text> : null}
        <Field
          label="Mensagem para a rede (opcional)"
          value={message}
          onChangeText={setMessage}
          placeholder="Onde está, o que precisa…"
        />
        <Button tone="red" onPress={() => Linking.openURL("tel:192")}>
          <Phone size={20} color="#fff" />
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
          <Users size={20} color="#fff" />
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
            router.push({ pathname: "/(app)/(tabs)/contacts", params: { context: "crise" } })
          }
        />
        <Button
          label="Registrar desfecho de crise (ADHOC)"
          secondary
          onPress={() =>
            router.push({
              pathname: "/(app)/(tabs)/diary-fill",
              params: { outcomeCode: "CRISIS", adhoc: "1" },
            })
          }
        />
        <SoftPanel>
          <Text style={styles.soft}>
            Respire. Se for seguro, tire estímulos. Depois registre no desfecho CRISIS o que
            aconteceu — sem julgamento.
          </Text>
        </SoftPanel>
        <Button label="Ir para o guia" secondary onPress={() => router.push("/(app)/(tabs)/guide")} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { backgroundColor: colors.red, paddingHorizontal: 22, paddingBottom: 27 },
  back: { color: "#fff", marginBottom: 12, fontWeight: "600" },
  kicker: { color: "#FFD0D2", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  title: { color: "#fff", fontSize: 26, fontWeight: "700", marginTop: 6 },
  sub: { color: "#FFD8DA", fontSize: 12, marginTop: 8, lineHeight: 18 },
  body: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  btnTitle: { color: "#fff", fontWeight: "700", fontSize: 15 },
  btnSub: { color: "#FFE4E6", fontSize: 11, marginTop: 2 },
  soft: { fontSize: 11, color: colors.muted, lineHeight: 17 },
  ok: { color: colors.teal, fontWeight: "600", fontSize: 12 },
});
