import { useAuthStore } from "../stores/authStore";
import type { ApiErrorBody, AuthTokensResponse } from "./types";

const CLIENT_ID = "mobile-caregiver";
const AUTH_PUBLIC_PATH_RE =
  /\/api\/v1\/(?:health|legal-terms\/|auth\/(?:register|login|consents|refresh|forgot-password|verify-reset-code|reset-password|verify-email|resend-verification|google\/))/;
const REFRESH_PATH = "/api/v1/auth/refresh";

export function getApiBaseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8080").replace(/\/$/, "");
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: ApiErrorBody = {},
  ) {
    super(message);
  }
}

let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const session = useAuthStore.getState().session;
  if (!session?.refreshToken) {
    return "";
  }
  if (!refreshing) {
    refreshing = fetch(`${getApiBaseUrl()}${REFRESH_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    })
      .then(async (response): Promise<string> => {
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            const failedUserId = session.user.id;
            useAuthStore.getState().clearSession();
            const { getBiometricMeta } = await import("../lib/biometricSession");
            const meta = await getBiometricMeta();
            if (meta?.userId === failedUserId) {
              const { wipeBiometricLogin } = await import("../lib/biometricLogin");
              await wipeBiometricLogin();
            }
          }
          return "";
        }
        const data = (await response.json()) as AuthTokensResponse;
        const nextSession = useAuthStore.getState().setSessionFromResponse(data);
        const { syncBiometricVault } = await import("../lib/biometricLogin");
        await syncBiometricVault(nextSession);
        return data.accessToken ?? "";
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

function isFormDataBody(body: BodyInit | null | undefined): boolean {
  if (!body || typeof FormData === "undefined") return false;
  if (body instanceof FormData) return true;
  // RN Web às vezes usa outro FormData global — evita Content-Type: application/json no multipart.
  return Object.prototype.toString.call(body) === "[object FormData]";
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const formData = isFormDataBody(init.body);
  if (formData) {
    // Deixa o fetch definir multipart boundary.
    headers.delete("Content-Type");
  } else if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Client-Id", CLIENT_ID);

  const authorized = !AUTH_PUBLIC_PATH_RE.test(path);
  const send = (accessToken?: string) => {
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    } else {
      headers.delete("Authorization");
    }
    return fetch(`${getApiBaseUrl()}${path}`, { ...init, headers });
  };

  let response = await send(authorized ? useAuthStore.getState().session?.accessToken : undefined);
  if (authorized && response.status === 401) {
    const next = await refreshAccessToken();
    if (next) {
      response = await send(next);
    }
  }

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as ApiErrorBody;
    const message = data.detail || data.message || data.error || `Erro ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/** Fetch autenticado que devolve o Response (útil para download binário). */
export async function apiFetchRaw(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("X-Client-Id", CLIENT_ID);

  const authorized = !AUTH_PUBLIC_PATH_RE.test(path);
  const send = (accessToken?: string) => {
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    } else {
      headers.delete("Authorization");
    }
    return fetch(`${getApiBaseUrl()}${path}`, { ...init, headers });
  };

  let response = await send(authorized ? useAuthStore.getState().session?.accessToken : undefined);
  if (authorized && response.status === 401) {
    const next = await refreshAccessToken();
    if (next) {
      response = await send(next);
    }
  }

  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as ApiErrorBody;
    const message = data.detail || data.message || data.error || `Erro ${response.status}`;
    throw new ApiError(message, response.status, data);
  }
  return response;
}
