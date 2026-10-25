import { router } from "expo-router";
import { useState, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getNotificationPreferences, updateNotificationPreferences } from "../../src/api/notificationsApi";
import { Button, Field, PageHeading, SoftPanel } from "../../src/components/ui";
import {
  registerPushTokenWithApi,
  syncLocalRemindersFromApi,
} from "../../src/lib/notifications";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function ReminderSettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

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
      const local = await syncLocalRemindersFromApi();
      setMsg([push.message, local.message].filter(Boolean).join(" "));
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
        subtitle="Preferências e agenda local"
        onBack={() => router.back()}
      />
      <SoftPanel>
        <Text style={styles.hint}>
          Medicação, diário e cuidados são agendados neste aparelho a partir do plano da API.
          Horário de silêncio evita disparos nesse intervalo. Push remoto fica para eventos urgentes.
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

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.lg,
    gap: 12,
  },
  hint: { fontSize: 11, color: c.muted, lineHeight: 17 },
  msg: { fontSize: 12, color: c.primary, marginTop: 8 },
});
}

