import { useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, SoftPanel } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function NotifiedScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { caregivers, contacts, attempted } = useLocalSearchParams<{
    count?: string;
    caregivers?: string;
    contacts?: string;
    attempted?: string;
  }>();
  const caregiverN = Number(caregivers ?? 0);
  const contactN = Number(contacts ?? 0);
  const attemptedN = Number(attempted ?? 0);

  let summary: string;
  if (contactN > 0) {
    summary = `Enfileiramos ${contactN} aviso(s) para a rede de cuidado e ${caregiverN} para outros cuidadores vinculados.`;
  } else if (attemptedN === 0) {
    summary =
      caregiverN > 0
        ? `Avisamos ${caregiverN} canal(is) de cuidadores vinculados. Nenhum contato externo com e-mail/SMS marcado para crise — cadastre a rede desta criança.`
        : "Alerta registrado, mas nenhum canal foi enfileirado. Cadastre contatos com e-mail ou telefone e marque “avisar em crise”.";
  } else {
    summary =
      "Tentamos avisar a rede, mas nenhum canal externo foi enfileirado (verifique e-mail/telefone dos contatos). Cuidadores vinculados podem ter recebido push/e-mail.";
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.top}>
        <View style={styles.icon}>
          <Check size={36} color={colors.teal} />
        </View>
        <Text style={styles.title}>Alerta registrado</Text>
        <Text style={styles.sub}>{summary}</Text>
      </View>
      <SoftPanel>
        <Text style={styles.note}>
          O servidor enfileira e-mail/SMS/push conforme a configuração. Entrega real depende dos
          canais habilitados no ambiente.
        </Text>
      </SoftPanel>
      <Button
        label="Gerenciar rede de cuidado"
        secondary
        onPress={() => router.push({ pathname: "/(app)/contacts", params: { context: "crise" } })}
      />
      <Button label="Voltar ao início" onPress={() => router.replace("/(app)/(tabs)/home")} />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg, padding: space.lg, gap: 16 },
    top: { alignItems: "center", marginVertical: 24 },
    icon: {
      width: 77,
      height: 77,
      borderRadius: 40,
      backgroundColor: c.tealSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 19,
    },
    title: { fontSize: 23, fontWeight: "700", color: c.text },
    sub: {
      color: c.muted,
      textAlign: "center",
      marginTop: 10,
      fontSize: 14,
      lineHeight: 20,
      paddingHorizontal: 8,
    },
    note: { color: c.muted, fontSize: 12, lineHeight: 18 },
  });
}
