import { Platform } from "react-native";

import { getApiBaseUrl } from "../api/client";
import type { AuthTokensResponse } from "../api/types";
import { useAuthStore, type AuthSession } from "../stores/authStore";
import { useBiometricStore } from "../stores/biometricStore";
import { authenticateWithBiometrics, getBiometricCapability } from "./biometrics";
import {
  clearBiometricSession,
  hasBiometricSession,
  loadBiometricSession,
  saveBiometricSession,
} from "./biometricSession";

const REFRESH_PATH = "/api/v1/auth/refresh";

/** Pode mostrar "Entrar com biometria" na tela de login? */
export async function canOfferBiometricLogin(): Promise<{
  offer: boolean;
  label: string;
  message?: string;
}> {
  if (Platform.OS === "web") {
    return { offer: false, label: "Biometria", message: "Só no app do celular." };
  }
  if (!useBiometricStore.getState().enabled) {
    return { offer: false, label: "Biometria" };
  }
  const cap = await getBiometricCapability();
  if (!cap.available || !cap.enrolled) {
    return { offer: false, label: cap.label, message: cap.message };
  }
  const hasVault = await hasBiometricSession();
  return {
    offer: hasVault,
    label: cap.label,
    message: hasVault ? undefined : "Faça login com senha uma vez e ative a biometria no Perfil.",
  };
}

export async function syncBiometricVault(session: AuthSession | null | undefined): Promise<void> {
  if (Platform.OS === "web") return;
  if (!session || !useBiometricStore.getState().enabled) return;
  await saveBiometricSession(session);
}

/** Soft logout: mantém sessão no cofre para entrar com biometria depois. */
export async function parkSessionForBiometricLogin(): Promise<void> {
  const session = useAuthStore.getState().session;
  if (session && useBiometricStore.getState().enabled) {
    await saveBiometricSession(session);
  }
  useAuthStore.getState().clearSession();
}

async function refreshParkedSession(session: AuthSession): Promise<AuthSession | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${REFRESH_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as AuthTokensResponse;
    return useAuthStore.getState().setSessionFromResponse(data);
  } catch {
    return null;
  }
}

/**
 * Pede biometria ao SO e restaura a sessão guardada.
 * Não envia impressão digital/rosto ao servidor.
 */
export async function loginWithBiometrics(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (Platform.OS === "web") {
    return { ok: false, error: "Biometria só está disponível no app do celular." };
  }
  if (!useBiometricStore.getState().enabled) {
    return { ok: false, error: "Ative a biometria no Perfil após entrar." };
  }
  const parked = await loadBiometricSession();
  if (!parked) {
    return { ok: false, error: "Nenhuma sessão salva. Entre com e-mail ou Google primeiro." };
  }
  const cap = await getBiometricCapability();
  const auth = await authenticateWithBiometrics(`Entrar com ${cap.label}`);
  if (!auth.success) {
    return { ok: false, error: auth.error ?? "Não autenticado." };
  }

  const refreshed = await refreshParkedSession(parked);
  if (!refreshed) {
    await clearBiometricSession();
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
