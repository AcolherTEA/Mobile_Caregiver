import { AppState, type AppStateStatus, Platform } from "react-native";

import { getReminderPlan, type ReminderPlanItem } from "../api/reminderPlan";

const SOURCE = "acolher-plan";
const MAX_SCHEDULE = 120;
const CHANNEL_ID = "acolher-reminders";

type NotificationsModule = typeof import("expo-notifications");

let syncing: Promise<{ scheduled: number; message: string }> | null = null;
let appStateSub: { remove: () => void } | null = null;
/** Canal Android criado com sucesso nesta sessão (Expo Go pode falhar no NPE do channel manager). */
let androidChannelOk = false;

async function getNotifications(): Promise<NotificationsModule | null> {
  try {
    return await import("expo-notifications");
  } catch {
    return null;
  }
}

async function ensureNotificationPermission(Notifications: NotificationsModule): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function ensureAndroidChannel(Notifications: NotificationsModule) {
  if (Platform.OS !== "android") {
    androidChannelOk = false;
    return;
  }
  try {
    const importance =
      Notifications.AndroidImportance?.HIGH ??
      Notifications.AndroidImportance?.DEFAULT ??
      4;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Lembretes Acolher TEA",
      importance,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#05606E",
    });
    androidChannelOk = true;
  } catch {
    // Expo Go Android (SDK 53+): channel manager pode NPE; agenda sem channelId.
    androidChannelOk = false;
  }
}

function toTriggerDate(iso: string): Date | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() <= Date.now() + 5_000) return null;
  return d;
}

async function cancelOwned(Notifications: NotificationsModule) {
  try {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      pending
        .filter((n) => {
          const data = n.content.data as Record<string, unknown> | undefined;
          return data?.source === SOURCE || String(n.identifier ?? "").startsWith("acolher:");
        })
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {
    // ambiente sem suporte a listar/cancelar
  }
}

async function scheduleItem(Notifications: NotificationsModule, item: ReminderPlanItem) {
  const date = toTriggerDate(item.fireAt);
  if (!date) return false;
  const identifier = `acolher:${item.id}`.slice(0, 120);
  const isDiary = String(item.kind ?? "").includes("DIARY_DUE");

  const triggerType = Notifications.SchedulableTriggerInputTypes?.DATE;
  const trigger =
    Platform.OS === "android" && androidChannelOk
      ? {
          type: triggerType,
          date,
          channelId: CHANNEL_ID,
        }
      : {
          type: triggerType,
          date,
        };

  await Notifications.scheduleNotificationAsync({
    identifier,
    content: {
      title: item.title,
      body: item.body,
      sound: true,
      ...(isDiary ? { categoryIdentifier: "DIARY_DUE" } : {}),
      data: {
        source: SOURCE,
        kind: item.kind,
        patientId: item.patientId,
        ...(item.data ?? {}),
      },
    },
    trigger: trigger as never,
  });
  return true;
}

/** Busca o plano no backend e reconcilia notificações locais no aparelho. */
export async function syncLocalRemindersFromApi(): Promise<{
  scheduled: number;
  message: string;
}> {
  if (syncing) return syncing;
  syncing = (async () => {
    const Notifications = await getNotifications();
    try {
      await Notifications?.setNotificationCategoryAsync?.("DIARY_DUE", [
        {
          identifier: "PREENCHER",
          buttonTitle: "Preencher",
          options: { opensAppToForeground: true },
        },
      ]);
    } catch {
      // categoria opcional
    }
    if (!Notifications) {
      return {
        scheduled: 0,
        message: "Notificações locais indisponíveis neste ambiente.",
      };
    }
    try {
      const granted = await ensureNotificationPermission(Notifications);
      if (!granted) {
        return { scheduled: 0, message: "Permissão de notificação negada." };
      }
      await ensureAndroidChannel(Notifications);

      // Só cancela locais depois de obter o plano — falha de rede não zera a agenda.
      let plan;
      try {
        plan = await getReminderPlan(14);
      } catch {
        return {
          scheduled: 0,
          message: "Não foi possível carregar o plano; lembretes locais preservados.",
        };
      }

      await cancelOwned(Notifications);

      const upcoming = [...(plan.items ?? [])]
        .filter((i) => toTriggerDate(i.fireAt))
        .sort((a, b) => new Date(a.fireAt).getTime() - new Date(b.fireAt).getTime())
        .slice(0, MAX_SCHEDULE);

      let scheduled = 0;
      for (const item of upcoming) {
        try {
          if (await scheduleItem(Notifications, item)) scheduled += 1;
        } catch {
          // segue para o próximo
        }
      }
      return {
        scheduled,
        message: scheduled
          ? `${scheduled} lembrete(s) agendado(s) neste aparelho.`
          : "Nenhum lembrete próximo para agendar.",
      };
    } catch (err) {
      const detail = err instanceof Error ? err.message : "erro desconhecido";
      return { scheduled: 0, message: `Falha ao agendar lembretes: ${detail}` };
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/** Dispara sync no foreground (e uma vez ao conectar). */
export function startReminderSyncOnAppState(): () => void {
  void syncLocalRemindersFromApi();
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
  const onChange = (state: AppStateStatus) => {
    if (state === "active") void syncLocalRemindersFromApi();
  };
  appStateSub = AppState.addEventListener("change", onChange);
  return () => {
    appStateSub?.remove();
    appStateSub = null;
  };
}
