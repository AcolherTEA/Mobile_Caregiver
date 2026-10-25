/**
 * Fallback tipado para o TypeScript (sem extensões de plataforma).
 * No Metro: `notifications.web.ts` / `notifications.native.ts` têm prioridade.
 */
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
