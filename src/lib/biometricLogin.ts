import { Platform } from "react-native";

import { refreshAccessToken } from "../api/client";
import { useAuthStore, type AuthSession } from "../stores/authStore";
import { useBiometricStore } from "../stores/biometricStore";
import { usePatientStore } from "../stores/patientStore";
import { getBiometricCapability } from "./biometrics";
import {
  clearBiometricSession,
  getBiometricMeta,
  hasBiometricSession,
  loadBiometricSession,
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

/** Pode mostrar "Entrar com biometria" na tela de login? */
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
  const hasVault = await hasBiometricSession();
  const account = hasVault ? await getBiometricMeta() : null;
  return {
    offer: hasVault && account != null,
    label: cap.label,
    account,
    message: hasVault
      ? undefined
      : "Faça login com senha uma vez e ative a biometria no Perfil.",
  };
}

export async function syncBiometricVault(session: AuthSession | null | undefined): Promise<void> {
  if (Platform.OS === "web") return;
  if (!session || !useBiometricStore.getState().enabled) return;
  const meta = await getBiometricMeta();
  // Só atualiza tokens se o slot for desta conta (evita sobrescrever outra sem confirmação).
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
 * Pede biometria ao SO e restaura a sessão guardada no único slot.
 * Não envia impressão digital/rosto ao servidor.
 */
export async function loginWithBiometrics(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (Platform.OS === "web") {
    return { ok: false, error: "Biometria só está disponível no app do celular." };
  }
  if (!useBiometricStore.getState().enabled) {
    return { ok: false, error: "Ative a biometria no Perfil após entrar." };
  }
  // AUTH-003: leitura do vault já exige biometria do SO (SecureStore.requireAuthentication).
  const parked = await loadBiometricSession();
  if (!parked) {
    return {
      ok: false,
      error: "Nenhuma sessão salva ou biometria cancelada. Entre com e-mail ou Google primeiro.",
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
 * Slot biométrico pertence à conta atual?
 * Não chama setEnabled(false) — isso apagaria o vault de outra conta no aparelho.
 */
export async function isBiometricEnabledForCurrentUser(): Promise<boolean> {
  const userId = useAuthStore.getState().session?.user.id;
  if (!userId) return false;
  const meta = await getBiometricMeta();
  return meta?.userId === userId;
}
