/** Push nativo não existe no browser — stubs para o Expo Web. */

export async function ensurePushPermissions(): Promise<boolean> {
  return false;
}

export async function getExpoPushToken(): Promise<string | null> {
  return null;
}

export async function registerPushTokenWithApi(): Promise<{
  granted: boolean;
  registeredOnApi: boolean;
  message: string;
}> {
  return {
    granted: false,
    registeredOnApi: false,
    message: "Push só está disponível no app (Expo Go / dispositivo), não no navegador.",
  };
}

export async function attachNotificationResponseListener(): Promise<() => void> {
  return () => undefined;
}

export async function syncLocalRemindersFromApi(): Promise<{
  scheduled: number;
  message: string;
}> {
  return {
    scheduled: 0,
    message: "No navegador os lembretes locais não são agendados — use o app no celular.",
  };
}

export function startReminderSyncOnAppState(): () => void {
  return () => undefined;
}
