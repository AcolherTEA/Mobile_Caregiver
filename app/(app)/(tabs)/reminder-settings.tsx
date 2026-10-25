import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getNotificationPreferences, updateNotificationPreferences } from "../../../src/api/notificationsApi";
import { Button, Field, PageHeading, SoftPanel } from "../../../src/components/ui";
import { registerPushTokenWithApi } from "../../../src/lib/notifications";
import { colors, space } from "../../../src/theme";

export default function ReminderSettingsScreen() {
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await updateNotificationPreferences({
        pushEnabled: true,
        emailEnabled: false,
        quietHoursStart: quietStart,
        quietHoursEnd: quietEnd,
      });
      const push = await registerPushTokenWithApi();
      setMsg(push.message);
    } catch {
      setMsg("Não foi possível salvar na API. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading
        title="Lembretes no celular"
        subtitle="Preferências e push"
        onBack={() => router.back()}
      />
      <SoftPanel>
        <Text style={styles.hint}>
          No navegador o push não funciona. No Expo Go / aparelho registramos o token na API.
        </Text>
      </SoftPanel>
      <Field label="Silêncio a partir de (HH:mm)" value={quietStart} onChangeText={setQuietStart} />
      <Field label="Silêncio até (HH:mm)" value={quietEnd} onChangeText={setQuietEnd} />
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      <View style={{ marginTop: 20, gap: 10 }}>
        <Button label={busy ? "Salvando…" : "Salvar preferências"} onPress={save} disabled={busy} />
        <Button
          label="Carregar da API"
          secondary
          onPress={async () => {
            try {
              const prefs = await getNotificationPreferences();
              if (prefs.quietHoursStart) setQuietStart(prefs.quietHoursStart);
              if (prefs.quietHoursEnd) setQuietEnd(prefs.quietHoursEnd);
            } catch {
              setMsg("Não foi possível carregar preferências.");
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.lg,
    gap: 12,
  },
  hint: { fontSize: 11, color: colors.muted, lineHeight: 17 },
  msg: { fontSize: 12, color: colors.primary, marginTop: 8 },
});
