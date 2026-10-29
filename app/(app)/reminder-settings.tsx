import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "../../src/api/notificationsApi";
import { Button, Field, OptionSelect, PageHeading, SoftPanel } from "../../src/components/ui";
import {
  registerPushTokenWithApi,
  syncLocalRemindersFromApi,
} from "../../src/lib/notifications";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type ChannelPref = "PUSH" | "EMAIL" | "BOTH";

function toChannelPref(pushEnabled: boolean, emailEnabled: boolean): ChannelPref {
  if (pushEnabled && emailEnabled) return "BOTH";
  if (emailEnabled && !pushEnabled) return "EMAIL";
  return "PUSH";
}

function fromChannelPref(pref: ChannelPref): { pushEnabled: boolean; emailEnabled: boolean } {
  switch (pref) {
    case "EMAIL":
      return { pushEnabled: false, emailEnabled: true };
    case "BOTH":
      return { pushEnabled: true, emailEnabled: true };
    case "PUSH":
    default:
      return { pushEnabled: true, emailEnabled: false };
  }
}

export default function ReminderSettingsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [channel, setChannel] = useState<ChannelPref>("PUSH");
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const prefs = await getNotificationPreferences();
        if (!alive) return;
        setChannel(toChannelPref(prefs.pushEnabled, prefs.emailEnabled));
        if (prefs.quietHoursStart) setQuietStart(prefs.quietHoursStart);
        if (prefs.quietHoursEnd) setQuietEnd(prefs.quietHoursEnd);
      } catch {
        if (alive) setMsg("Não foi possível carregar preferências. Usando padrões.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const channels = fromChannelPref(channel);
      await updateNotificationPreferences({
        ...channels,
        quietHoursStart: quietStart,
        quietHoursEnd: quietEnd,
      });
      const push = channels.pushEnabled
        ? await registerPushTokenWithApi()
        : { message: "Push desativado." };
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
        title="Notificações e lembretes"
        subtitle="Como você quer ser avisado"
        onBack={() => router.back()}
      />
      <SoftPanel>
        <Text style={styles.hint}>
          Push é o padrão. Escolha também e-mail ou ambos. Horário de silêncio evita disparos nesse
          intervalo. Lembretes locais de medicação e diário continuam neste aparelho.
        </Text>
      </SoftPanel>

      <OptionSelect
        label="Receber notificações por"
        value={channel}
        onChange={setChannel}
        disabled={loading || busy}
        options={[
          { value: "PUSH", label: "Somente push (padrão)" },
          { value: "EMAIL", label: "Somente e-mail" },
          { value: "BOTH", label: "Push e e-mail" },
        ]}
      />

      <Field label="Silêncio a partir de (HH:mm)" value={quietStart} onChangeText={setQuietStart} />
      <Field label="Silêncio até (HH:mm)" value={quietEnd} onChangeText={setQuietEnd} />
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      <View style={{ marginTop: 20, gap: 10 }}>
        <Button
          label={busy ? "Salvando…" : loading ? "Carregando…" : "Salvar preferências"}
          onPress={save}
          disabled={busy || loading}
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
