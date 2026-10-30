import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import {
  authErrorMessage,
  completeGoogleLogin,
  getGoogleAuthorizeUrl,
  isConsentRequired,
} from "../api/auth";
import { ApiError } from "../api/client";
import type { AuthTokensResponse, LegalTermVersionResponse } from "../api/types";

WebBrowser.maybeCompleteAuthSession();

/** Expo Go / nativo — GOOGLE_OAUTH_MOBILE_REDIRECT_URI */
export const GOOGLE_MOBILE_REDIRECT = "acolhertea://google-callback";

/** Deve bater com GOOGLE_OAUTH_REDIRECT_URI no Backend (Expo Web). */
export function googleWebRedirect(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/google-callback`;
  }
  return "http://localhost:8082/google-callback";
}

export function mapGoogleCallbackError(code: string | undefined): string {
  if (code === "ACCOUNT_NOT_REGISTERED") {
    return "Não há conta de cuidador com este Google. Crie a conta com CPF (mesmo e-mail do Google) e depois entre com Google.";
  }
  if (code === "GOOGLE_CLIENT_SECRET_MISSING") {
    return "Falta GOOGLE_OAUTH_CLIENT_SECRET no Backend_Server/.env. Reinicie a API.";
  }
  if (code === "GOOGLE_OAUTH_DENIED") {
    return "Login com Google cancelado.";
  }
  return code || "Falha no login com Google.";
}

/** CONSENT_REQUIRED no Google: ticket ainda válido para completar após aceitar o termo. */
export class GoogleConsentRequiredError extends Error {
  readonly code = "CONSENT_REQUIRED";
  constructor(
    readonly ticket: string,
    readonly requiredTerms: LegalTermVersionResponse[],
  ) {
    super("Aceite o termo de privacidade atualizado para continuar.");
    this.name = "GoogleConsentRequiredError";
  }
}

export function isGoogleConsentRequired(error: unknown): error is GoogleConsentRequiredError {
  return error instanceof GoogleConsentRequiredError;
}

async function completeOrConsent(ticket: string): Promise<AuthTokensResponse> {
  try {
    return await completeGoogleLogin(ticket);
  } catch (err) {
    if (isConsentRequired(err)) {
      throw new GoogleConsentRequiredError(ticket, err.data.requiredTerms ?? []);
    }
    throw err;
  }
}

/**
 * Web: redireciona a página inteira (popup do expo-web-browser costuma travar
 * em "Aguarde…" — o callback `/google-callback` completa o ticket).
 * Nativo: sessão de auth no browser in-app.
 */
export async function signInWithGoogle(): Promise<AuthTokensResponse> {
  const isWeb = Platform.OS === "web";
  const platform = isWeb ? "web" : "mobile";
  const authUrl = await getGoogleAuthorizeUrl(platform);

  if (isWeb) {
    if (typeof window === "undefined") {
      throw new Error("Login Google indisponível neste ambiente.");
    }
    window.location.assign(authUrl);
    // A página sai; a Promise não resolve (evita setBusy(false) prematuro).
    return new Promise<AuthTokensResponse>(() => undefined);
  }

  const result = await WebBrowser.openAuthSessionAsync(authUrl, GOOGLE_MOBILE_REDIRECT);

  if (result.type !== "success" || !result.url) {
    throw new Error("Login com Google cancelado.");
  }

  const parsed = Linking.parse(result.url);
  const params = (parsed.queryParams ?? {}) as Record<string, string | undefined>;
  if (params.error) {
    throw new Error(mapGoogleCallbackError(params.error));
  }
  const ticket = params.ticket;
  if (!ticket) {
    throw new Error(
      "Resposta do Google sem ticket. Confira GOOGLE_OAUTH_MOBILE_REDIRECT_URI.",
    );
  }
  return completeOrConsent(ticket);
}

export { authErrorMessage, ApiError };
