import { Platform } from "react-native";

import type { AuthSession } from "../stores/authStore";

const VAULT_KEY = "acolher-caregiver-biometric-session";

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const SecureStore = await import("expo-secure-store");
    return SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const SecureStore = await import("expo-secure-store");
    await SecureStore.setItemAsync(key, value);
  } catch {
    /* ignore */
  }
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const SecureStore = await import("expo-secure-store");
    await SecureStore.deleteItemAsync(key);
  } catch {
    /* ignore */
  }
}

function isSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const s = value as AuthSession;
  return (
    typeof s.accessToken === "string" &&
    typeof s.refreshToken === "string" &&
    typeof s.expiresAt === "number" &&
    !!s.user &&
    typeof s.user === "object"
  );
}

/** Guarda a sessão para login biométrico futuro (só no aparelho). */
export async function saveBiometricSession(session: AuthSession): Promise<void> {
  await secureSet(VAULT_KEY, JSON.stringify(session));
}

export async function loadBiometricSession(): Promise<AuthSession | null> {
  const raw = await secureGet(VAULT_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function clearBiometricSession(): Promise<void> {
  await secureDelete(VAULT_KEY);
}

export async function hasBiometricSession(): Promise<boolean> {
  return (await loadBiometricSession()) != null;
}
