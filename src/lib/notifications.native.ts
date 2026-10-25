import Constants from "expo-constants";
import { Platform } from "react-native";

import { registerPushToken } from "../api/notificationsApi";

/** Push remoto não funciona no Expo Go Android desde SDK 53; o import do pacote ainda crashava (TopicSubscription). */
const isExpoGoAndroid =
  Constants.appOwnership === "expo" && Platform.OS === "android";

type NotificationsModule = typeof import("expo-notifications");

let notificationsPromise: Promise<NotificationsModule | null> | null = null;

async function getNotifications(): Promise<NotificationsModule | null> {
  if (isExpoGoAndroid) return null;
  if (!notificationsPromise) {
    notificationsPromise = import("expo-notifications")
      .then((Notifications) => {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });
        return Notifications;
      })
      .catch(() => null);
  }
  return notificationsPromise;
}

export async function ensurePushPermissions(): Promise<boolean> {
  const Notifications = await getNotifications();
  if (!Notifications) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function getExpoPushToken(): Promise<string | null> {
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
  if (isExpoGoAndroid) {
    return {
      granted: false,
      registeredOnApi: false,
      message:
        "No Expo Go Android o push remoto não está disponível. O restante do app funciona normalmente.",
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
