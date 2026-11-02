import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import type { AuthSession } from "../stores/authStore";

/** Vault atual — sem ACCESS_CONTROL (gate = LocalAuthentication na UI). */
const VAULT_KEY = "acolher-caregiver-biometric-session-v2";
/**
 * Vault antigo gravado com requireAuthentication no set.
 * Nunca ler no caminho quente (mount/offer) — o SO pede digital.
 * Só migrar depois de LocalAuth bem-sucedido.
 */
const LEGACY_VAULT_KEY = "acolher-caregiver-biometric-session";
const META_KEY = "acolher-caregiver-biometric-meta";
const MULTI_INDEX_KEY = "acolher-caregiver-biometric-accounts";

export type BiometricAccountMeta = {
  userId: string;
  fullName: string;
  email: string;
};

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

function vaultKeyForUser(userId: string): string {
  return `acolher-bio-session:${userId}`;
}

function isSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const s = value as AuthSession;
  return (
    typeof s.accessToken === "string" &&
    typeof s.refreshToken === "string" &&
    typeof s.expiresAt === "number" &&
    !!s.user &&
    typeof s.user === "object" &&
    typeof s.user.id === "string"
  );
}

function isMeta(value: unknown): value is BiometricAccountMeta {
  if (!value || typeof value !== "object") return false;
  const a = value as BiometricAccountMeta;
  return (
    typeof a.userId === "string" &&
    typeof a.fullName === "string" &&
    typeof a.email === "string"
  );
}

function metaFromSession(session: AuthSession): BiometricAccountMeta {
  return {
    userId: session.user.id,
    fullName: session.user.fullName ?? "",
    email: session.user.email ?? "",
  };
}

async function cleanupMultiAccountRemnants(): Promise<void> {
  try {
    const indexRaw = await AsyncStorage.getItem(MULTI_INDEX_KEY);
    if (indexRaw) {
      const parsed: unknown = JSON.parse(indexRaw);
      const accounts =
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { accounts?: unknown }).accounts)
          ? ((parsed as { accounts: Array<{ userId?: string }> }).accounts ?? [])
          : [];
      for (const account of accounts) {
        if (account?.userId) {
          await secureDelete(vaultKeyForUser(account.userId));
        }
      }
    }
  } catch {
    /* ignore */
  }
  await AsyncStorage.removeItem(MULTI_INDEX_KEY);
}

/** Meta pública — só AsyncStorage; nunca toca SecureStore (sem prompt no mount). */
export async function getBiometricMeta(): Promise<BiometricAccountMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isMeta(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Guarda tokens no vault v2 + meta. Sem requireAuthentication. */
export async function saveBiometricSession(session: AuthSession): Promise<void> {
  if (Platform.OS === "web") return;
  await secureSet(VAULT_KEY, JSON.stringify(session));
  await AsyncStorage.setItem(META_KEY, JSON.stringify(metaFromSession(session)));
  // Delete sem ler — remove ACCESS_CONTROL legado sem prompt.
  await discardLegacyVault();
  await cleanupMultiAccountRemnants();
}

/**
 * Lê o vault v2 sem prompt.
 * Não lê o legado aqui — use `migrateLegacyVaultAfterAuth` após LocalAuth.
 */
export async function loadBiometricSession(): Promise<AuthSession | null> {
  if (Platform.OS === "web") return null;
  const raw = await secureGet(VAULT_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Apaga slot legado sem ler (evitar prompt). Preferível após activate/save v2. */
export async function discardLegacyVault(): Promise<void> {
  await secureDelete(LEGACY_VAULT_KEY);
}

/**
 * Após LocalAuthentication bem-sucedida: se não há v2, copia legado → v2 e apaga legado.
 * Só chamar depois do usuário autenticar (leitura do legado pode pedir digital se ACCESS_CONTROL).
 */
export async function migrateLegacyVaultAfterAuth(): Promise<AuthSession | null> {
  if (Platform.OS === "web") return null;
  const existing = await loadBiometricSession();
  if (existing) {
    await discardLegacyVault();
    return existing;
  }
  try {
    const raw = await secureGet(LEGACY_VAULT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed)) return null;
    await secureSet(VAULT_KEY, raw);
    await AsyncStorage.setItem(META_KEY, JSON.stringify(metaFromSession(parsed)));
    await discardLegacyVault();
    return parsed;
  } catch {
    return null;
  }
}

/** Apaga vault v2, legado e meta (sem precisar autenticar). */
export async function clearBiometricSession(): Promise<void> {
  await secureDelete(VAULT_KEY);
  await secureDelete(LEGACY_VAULT_KEY);
  await AsyncStorage.removeItem(META_KEY);
  await cleanupMultiAccountRemnants();
}

/** Oferta na UI: só meta pública. */
export async function hasBiometricSession(): Promise<boolean> {
  return (await getBiometricMeta()) != null;
}
