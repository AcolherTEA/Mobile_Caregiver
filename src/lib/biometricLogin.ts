import { Platform } from "react-native";

import { refreshAccessToken } from "../api/client";
import { useAuthStore, type AuthSession } from "../stores/authStore";
import { useBiometricStore } from "../stores/biometricStore";
import { usePatientStore } from "../stores/patientStore";
import { authenticateWithBiometrics, getBiometricCapability } from "./biometrics";
import {
  clearBiometricSession,
  getBiometricMeta,
  hasBiometricSession,
  loadBiometricSession,
  migrateLegacyVaultAfterAuth,
  saveBiometricSession,
  type BiometricAccountMeta,
} from "./biometricSession";

export type BiometricLoginOffer = {
  offer: boolean;
  label: string;
  account: BiometricAccountMeta | null;
  message?: string;
};

/** Conta no slot biométrico que não é a sessão atual (para Alert de substituição). */
export async function getConflictingBiometricAccount(
  currentUserId: string,
): Promise<BiometricAccountMeta | null> {
  const meta = await getBiometricMeta();
  if (!meta || meta.userId === currentUserId) return null;
  return meta;
}

/**
 * Pode mostrar "Entrar com biometria"?
 * Só capability + flag + meta AsyncStorage — zero SecureStore (sem prompt no mount).
 */
export async function canOfferBiometricLogin(): Promise<BiometricLoginOffer> {
  if (Platform.OS === "web") {
    return {
      offer: false,
      label: "Biometria",
      account: null,
      message: "Só no app do celular.",
    };
  }
  if (!useBiometricStore.getState().enabled) {
    return { offer: false, label: "Biometria", account: null };
  }
  const cap = await getBiometricCapability();
  if (!cap.available || !cap.enrolled) {
    return { offer: false, label: cap.label, account: null, message: cap.message };
  }
  const account = await getBiometricMeta();
  const hasVault = account != null && (await hasBiometricSession());
  return {
    offer: hasVault,
    label: cap.label,
    account: hasVault ? account : null,
    message: hasVault
      ? undefined
      : "Faça login com senha uma vez e ative a biometria no Perfil.",
  };
}

export async function syncBiometricVault(session: AuthSession | null | undefined): Promise<void> {
  if (Platform.OS === "web") return;
  if (!session || !useBiometricStore.getState().enabled) return;
  const meta = await getBiometricMeta();
  if (!meta || meta.userId !== session.user.id) return;
  await saveBiometricSession(session);
}

async function refreshParkedSession(session: AuthSession): Promise<AuthSession | null> {
  useAuthStore.getState().restoreSession(session);
  const access = await refreshAccessToken();
  if (!access) return null;
  return useAuthStore.getState().session;
}

/**
 * Entrar com biometria — ordem fixa:
 * 1) checagens sem SecureStore
 * 2) LocalAuthentication (único prompt)
 * 3) load vault (+ migrar legado se preciso)
 * 4) refresh + save
 */
export async function loginWithBiometrics(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (Platform.OS === "web") {
    return { ok: false, error: "Biometria só está disponível no app do celular." };
  }
  if (!useBiometricStore.getState().enabled) {
    return { ok: false, error: "Ative a biometria no Perfil após entrar." };
  }
  const meta = await getBiometricMeta();
  if (!meta) {
    return {
      ok: false,
      error: "Nenhuma sessão salva. Entre com e-mail ou Google e ative a biometria no Perfil.",
    };
  }

  const auth = await authenticateWithBiometrics("Entrar no Acolher TEA");
  if (!auth.success) {
    return { ok: false, error: auth.error ?? "Autenticação cancelada ou falhou." };
  }

  let parked = await loadBiometricSession();
  if (!parked) {
    parked = await migrateLegacyVaultAfterAuth();
  } else {
    void migrateLegacyVaultAfterAuth();
  }
  if (!parked) {
    await clearBiometricSession();
    useBiometricStore.getState().setEnabled(false);
    return {
      ok: false,
      error: "Sessão biométrica não encontrada. Entre com e-mail ou Google e ative de novo.",
    };
  }

  usePatientStore.getState().setSelectedPatientId(null);

  const refreshed = await refreshParkedSession(parked);
  if (!refreshed) {
    await clearBiometricSession();
    useBiometricStore.getState().setEnabled(false);
    return {
      ok: false,
      error: "Sessão expirada. Entre com e-mail ou Google e ative a biometria de novo.",
    };
  }
  await saveBiometricSession(refreshed);
  return { ok: true };
}

export async function wipeBiometricLogin(): Promise<void> {
  await clearBiometricSession();
  useBiometricStore.getState().setEnabled(false);
}

/**
 * Soft park: grava refresh no vault e limpa a sessão em memória (sem LocalAuth).
 * Encerrar de verdade: Sessões → Encerrar este aparelho.
 */
export async function parkSessionForBiometricLogin(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  const session = useAuthStore.getState().session;
  if (!session || !useBiometricStore.getState().enabled) return false;
  const meta = await getBiometricMeta();
  if (!meta || meta.userId !== session.user.id) return false;
  await saveBiometricSession(session);
  usePatientStore.getState().setSelectedPatientId(null);
  useAuthStore.getState().clearSession();
  return true;
}

/**
 * Slot biométrico pertence à conta atual?
 * Não chama setEnabled(false) — isso apagaria o vault de outra conta no aparelho.
 */
export async function isBiometricEnabledForCurrentUser(): Promise<boolean> {
  const userId = useAuthStore.getState().session?.user.id;
  if (!userId) return false;
  const meta = await getBiometricMeta();
  return meta?.userId === userId;
}
