import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import type { AuthSession } from "../stores/authStore";

const VAULT_KEY = "acolher-caregiver-biometric-session";
const META_KEY = "acolher-caregiver-biometric-meta";
const MULTI_INDEX_KEY = "acolher-caregiver-biometric-accounts";

export type BiometricAccountMeta = {
  userId: string;
  fullName: string;
  email: string;
};

type MultiAccountMeta = BiometricAccountMeta & { lastUsedAt?: number };

type AccountIndex = {
  accounts: MultiAccountMeta[];
};

async function secureGet(
  key: string,
  requireAuth = false,
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const SecureStore = await import("expo-secure-store");
    return SecureStore.getItemAsync(
      key,
      requireAuth
        ? {
            requireAuthentication: true,
            authenticationPrompt: "Desbloquear sessão Acolher TEA",
          }
        : undefined,
    );
  } catch {
    return null;
  }
}

async function secureSet(
  key: string,
  value: string,
  requireAuth = false,
): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    const SecureStore = await import("expo-secure-store");
    await SecureStore.setItemAsync(
      key,
      value,
      requireAuth
        ? {
            requireAuthentication: true,
            authenticationPrompt: "Desbloquear sessão Acolher TEA",
          }
        : undefined,
    );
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

let migratePromise: Promise<void> | null = null;

/**
 * Consolida multi-conta / vaults por userId em um único slot + meta pública.
 * Mantém a conta de lastUsedAt mais recente.
 */
export async function migrateToSingleBiometricSlot(): Promise<void> {
  if (Platform.OS === "web") return;
  if (!migratePromise) {
    migratePromise = (async () => {
      const existingMeta = await AsyncStorage.getItem(META_KEY);
      const existingVault = await secureGet(VAULT_KEY);
      if (existingMeta && existingVault) {
        // Já no modelo single; só limpa restos multi se houver.
        await cleanupMultiAccountRemnants();
        return;
      }

      let winnerSession: AuthSession | null = null;
      let winnerMeta: BiometricAccountMeta | null = null;

      try {
        const indexRaw = await AsyncStorage.getItem(MULTI_INDEX_KEY);
        if (indexRaw) {
          const parsed: unknown = JSON.parse(indexRaw);
          const accounts =
            parsed && typeof parsed === "object" && Array.isArray((parsed as AccountIndex).accounts)
              ? (parsed as AccountIndex).accounts.filter(
                  (a) => a && typeof a.userId === "string",
                )
              : [];
          accounts.sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0));
          for (const account of accounts) {
            const raw = await secureGet(vaultKeyForUser(account.userId));
            if (!raw) continue;
            try {
              const sessionParsed: unknown = JSON.parse(raw);
              if (isSession(sessionParsed)) {
                winnerSession = sessionParsed;
                winnerMeta = {
                  userId: account.userId,
                  fullName: account.fullName ?? sessionParsed.user.fullName ?? "",
                  email: account.email ?? sessionParsed.user.email ?? "",
                };
                break;
              }
            } catch {
              /* next */
            }
          }
        }
      } catch {
        /* ignore */
      }

      if (!winnerSession) {
        const raw = await secureGet(VAULT_KEY);
        if (raw) {
          try {
            const parsed: unknown = JSON.parse(raw);
            if (isSession(parsed)) {
              winnerSession = parsed;
              winnerMeta = metaFromSession(parsed);
            }
          } catch {
            /* ignore */
          }
        }
      }

      if (winnerSession && winnerMeta) {
        await secureSet(VAULT_KEY, JSON.stringify(winnerSession));
        await AsyncStorage.setItem(META_KEY, JSON.stringify(winnerMeta));
      }

      await cleanupMultiAccountRemnants();
    })();
  }
  await migratePromise;
}

async function cleanupMultiAccountRemnants(): Promise<void> {
  try {
    const indexRaw = await AsyncStorage.getItem(MULTI_INDEX_KEY);
    if (indexRaw) {
      const parsed: unknown = JSON.parse(indexRaw);
      const accounts =
        parsed && typeof parsed === "object" && Array.isArray((parsed as AccountIndex).accounts)
          ? (parsed as AccountIndex).accounts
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

export async function getBiometricMeta(): Promise<BiometricAccountMeta | null> {
  await migrateToSingleBiometricSlot();
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isMeta(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Guarda a sessão no único slot do aparelho (sobrescreve qualquer conta anterior). */
export async function saveBiometricSession(session: AuthSession): Promise<void> {
  if (Platform.OS === "web") return;
  await migrateToSingleBiometricSlot();
  // AUTH-003: vault exige autenticação do SO para gravar/ler tokens.
  await secureSet(VAULT_KEY, JSON.stringify(session), true);
  await AsyncStorage.setItem(META_KEY, JSON.stringify(metaFromSession(session)));
}

export async function loadBiometricSession(): Promise<AuthSession | null> {
  await migrateToSingleBiometricSlot();
  const raw = await secureGet(VAULT_KEY, true);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function clearBiometricSession(): Promise<void> {
  await migrateToSingleBiometricSlot();
  await secureDelete(VAULT_KEY);
  await AsyncStorage.removeItem(META_KEY);
  await cleanupMultiAccountRemnants();
}

export async function hasBiometricSession(): Promise<boolean> {
  const meta = await getBiometricMeta();
  if (!meta) return false;
  return (await loadBiometricSession()) != null;
}
