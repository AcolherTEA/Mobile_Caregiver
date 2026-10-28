import Constants from "expo-constants";
import { router } from "expo-router";
import { Platform } from "react-native";

import { registerPushToken } from "../api/notificationsApi";
import { usePatientStore } from "../stores/patientStore";

/** Push remoto indisponível no Expo Go Android desde SDK 53; locais ainda funcionam. */
const isExpoGoAndroid =
  Constants.appOwnership === "expo" && Platform.OS === "android";

export const DIARY_CATEGORY_ID = "DIARY_DUE";
export const DIARY_ACTION_FILL = "PREENCHER";

type NotificationsModule = typeof import("expo-notifications");

let notificationsPromise: Promise<NotificationsModule | null> | null = null;
let responseSub: { remove: () => void } | null = null;
let handledResponseId: string | null = null;

async function getNotifications(): Promise<NotificationsModule | null> {
  if (!notificationsPromise) {
    notificationsPromise = import("expo-notifications")
      .then((Notifications) => {
        try {
          Notifications.setNotificationHandler({
            handleNotification: async () => ({
              shouldShowAlert: true,
              shouldPlaySound: true,
              shouldSetBadge: false,
              shouldShowBanner: true,
              shouldShowList: true,
            }),
          });
        } catch {
          // ignore handler setup failures
        }
        return Notifications;
      })
      .catch(() => null);
  }
  return notificationsPromise;
}

/** Categorias com ação "Preencher" (iOS; Android mostra quando suportado). */
export async function ensureDiaryNotificationCategory(): Promise<void> {
  const Notifications = await getNotifications();
  if (!Notifications?.setNotificationCategoryAsync) return;
  try {
    await Notifications.setNotificationCategoryAsync(DIARY_CATEGORY_ID, [
      {
        identifier: DIARY_ACTION_FILL,
        buttonTitle: "Preencher",
        options: {
          opensAppToForeground: true,
        },
      },
    ]);
  } catch {
    // Expo Go / plataforma sem categorias
  }
}

function openFromNotificationData(data: Record<string, unknown> | undefined) {
  if (!data) return;
  const patientId = data.patientId ? String(data.patientId) : null;
  if (patientId) {
    usePatientStore.getState().setSelectedPatientId(patientId);
  }
  const kind = String(data.kind ?? data.type ?? "");
  if (
    kind.includes("MEDICATION_DUE") ||
    data.medicationId ||
    data.medicationTimeId
  ) {
    router.push({
      pathname: "/(app)/medication-admin",
      params: {
        ...(patientId ? { patientId } : {}),
        medicationId: data.medicationId ? String(data.medicationId) : undefined,
        medicationTimeId: data.medicationTimeId ? String(data.medicationTimeId) : undefined,
      },
    });
    return;
  }
  if (kind.includes("DIARY_DUE") || data.outcomeCode) {
    const dueDate = data.dueDate ? String(data.dueDate) : data.date ? String(data.date) : "";
    router.push({
      pathname: "/(app)/diary-fill",
      params: {
        ...(patientId ? { patientId } : {}),
        outcomeCode: String(data.outcomeCode ?? ""),
        ...(dueDate ? { date: dueDate } : {}),
      },
    });
    return;
  }
  if (kind.includes("CARE_REMINDER") || kind.includes("CONSULTATION")) {
    router.push("/(app)/reminders");
  }
}

function handleNotificationResponse(
  response: {
    actionIdentifier?: string;
    notification: { request: { identifier?: string; content: { data?: unknown } } };
  },
) {
  const action = response.actionIdentifier ?? "";
  // DEFAULT = toque no corpo; PREENCHER = ação da categoria
  if (
    action &&
    action !== "DEFAULT" &&
    action !== DIARY_ACTION_FILL &&
    // iOS legado
    action !== "com.apple.UNNotificationDefaultActionIdentifier"
  ) {
    return;
  }
  const responseId =
    response.notification.request.identifier ??
    JSON.stringify(response.notification.request.content.data ?? {});
  if (handledResponseId === responseId) return;
  handledResponseId = responseId;
  openFromNotificationData(
    response.notification.request.content.data as Record<string, unknown> | undefined,
  );
}

/** Escuta toque / ação em notificação local/remota. */
export async function attachNotificationResponseListener(): Promise<() => void> {
  const Notifications = await getNotifications();
  if (!Notifications) return () => undefined;
  try {
    await ensureDiaryNotificationCategory();
    if (responseSub) {
      responseSub.remove();
      responseSub = null;
    }
    responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(response);
    });
    const last = await Notifications.getLastNotificationResponseAsync();
    if (last) {
      handleNotificationResponse(last);
      try {
        await Notifications.clearLastNotificationResponseAsync?.();
      } catch {
        // API opcional conforme versão
      }
    }
  } catch {
    return () => undefined;
  }
  return () => {
    responseSub?.remove();
    responseSub = null;
  };
}

export async function ensurePushPermissions(): Promise<boolean> {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function getExpoPushToken(): Promise<string | null> {
  if (isExpoGoAndroid) return null;
  const Notifications = await getNotifications();
  if (!Notifications) return null;
  const granted = await ensurePushPermissions();
  if (!granted) return null;
  try {
    const token = await Notifications.getExpoPushTokenAsync();
    return token.data;
  } catch {
    return null;
  }
}

/** Registra o token Expo na API após login do cuidador. */
export async function registerPushTokenWithApi(): Promise<{
  granted: boolean;
  registeredOnApi: boolean;
  message: string;
}> {
  void import("./reminderSync").then((m) => m.syncLocalRemindersFromApi()).catch(() => undefined);

  if (isExpoGoAndroid) {
    return {
      granted: false,
      registeredOnApi: false,
      message:
        "No Expo Go Android o push remoto não está disponível. Lembretes locais continuam ativos.",
    };
  }

  const expoPushToken = await getExpoPushToken();
  if (!expoPushToken) {
    return {
      granted: false,
      registeredOnApi: false,
      message: "Permissão de notificação negada ou push indisponível neste ambiente.",
    };
  }
  try {
    await registerPushToken(expoPushToken, Platform.OS);
    return {
      granted: true,
      registeredOnApi: true,
      message: "Token push registrado",
    };
  } catch {
    return {
      granted: true,
      registeredOnApi: false,
      message: "Falha ao registrar token na API",
    };
  }
}

export {
  startReminderSyncOnAppState,
  syncLocalRemindersFromApi,
} from "./reminderSync";
