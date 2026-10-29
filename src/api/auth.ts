import { apiFetch, ApiError } from "./client";
import type {
  AuthTokensResponse,
  LegalTermVersionResponse,
  RequiredTermsResponse,
} from "./types";

export async function fetchRequiredTerms(
  moment: "REGISTER" | "LOGIN" = "REGISTER",
): Promise<LegalTermVersionResponse[]> {
  const data = await apiFetch<RequiredTermsResponse>(
    `/api/v1/legal-terms/required?role=CAREGIVER&moment=${moment}`,
  );
  return data.requiredTerms ?? [];
}

export async function login(email: string, password: string): Promise<AuthTokensResponse> {
  return apiFetch<AuthTokensResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim(), password }),
  });
}

/** Aceita cada termo pendente; a última chamada devolve a sessão. */
export async function acceptConsentsAndLogin(input: {
  email: string;
  password: string;
  terms: LegalTermVersionResponse[];
}): Promise<AuthTokensResponse> {
  let last: AuthTokensResponse | null = null;
  for (const [index, term] of input.terms.entries()) {
    try {
      last = await apiFetch<AuthTokensResponse>("/api/v1/auth/consents", {
        method: "POST",
        body: JSON.stringify({
          email: input.email.trim(),
          password: input.password,
          termVersionId: term.termVersionId,
          accepted: true,
        }),
      });
      return last;
    } catch (error) {
      if (!(error instanceof ApiError) || error.data.code !== "CONSENT_REQUIRED" || index === input.terms.length - 1) {
        throw error;
      }
    }
  }
  if (!last) {
    throw new ApiError("CONSENT_REQUIRED", 403, { code: "CONSENT_REQUIRED" });
  }
  return last;
}

export async function registerCaregiver(input: {
  fullName: string;
  cpf: string;
  email: string;
  password: string;
  phone?: string;
  termAcceptances: Record<string, boolean>;
  registrationInviteToken?: string;
}): Promise<AuthTokensResponse> {
  const params = new URLSearchParams();
  if (input.registrationInviteToken?.trim()) {
    params.set("registrationInviteToken", input.registrationInviteToken.trim());
  }
  const qs = params.toString();
  return apiFetch<AuthTokensResponse>(`/api/v1/auth/register${qs ? `?${qs}` : ""}`, {
    method: "POST",
    body: JSON.stringify({
      role: "CAREGIVER",
      fullName: input.fullName.trim(),
      cpf: input.cpf.replace(/\D/g, ""),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      phone: input.phone?.trim() || null,
      termAcceptances: input.termAcceptances,
      termsAccepted: true,
    }),
  });
}

export async function logout(): Promise<void> {
  try {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
  } catch {
    /* sessão local limpa mesmo se a API falhar */
  }
}

export async function getGoogleAuthorizeUrl(platform: "mobile" | "web" = "mobile"): Promise<string> {
  const data = await apiFetch<{ url: string }>(
    `/api/v1/auth/google/authorize-url?platform=${encodeURIComponent(platform)}`,
  );
  if (!data?.url) {
    throw new ApiError("Google OAuth não retornou URL", 500, { code: "GOOGLE_NOT_CONFIGURED" });
  }
  return data.url;
}

export async function completeGoogleLogin(
  ticket: string,
  acceptedTermVersionIds?: string[],
): Promise<AuthTokensResponse> {
  return apiFetch<AuthTokensResponse>("/api/v1/auth/google/complete", {
    method: "POST",
    body: JSON.stringify({
      ticket,
      acceptedTermVersionIds: acceptedTermVersionIds?.length ? acceptedTermVersionIds : undefined,
    }),
  });
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const code = error.data.code ?? (error.data.details?.[0] ?? "");
    const map: Record<string, string> = {
      INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
      EMAIL_ALREADY_REGISTERED: "Já existe uma conta com este e-mail.",
      CPF_ALREADY_REGISTERED: "Já existe uma conta com este CPF.",
      INVALID_CPF: "CPF inválido.",
      CONSENT_REQUIRED: "Aceite o termo de privacidade atualizado para continuar.",
      CONSENT_REQUIRED_ON_REGISTER: "Aceite o termo de privacidade (LGPD) para criar a conta.",
      CLIENT_ACCOUNT_MISMATCH: "Esta conta não é de cuidador.",
      RATE_LIMITED: "Muitas tentativas. Aguarde e tente de novo.",
      ACCOUNT_NOT_REGISTERED: "Não há conta com este Google. Cadastre-se com CPF primeiro.",
      INVALID_GOOGLE_TICKET: "O login com Google expirou. Tente de novo.",
      GOOGLE_NOT_CONFIGURED: "Login com Google ainda não configurado no servidor.",
      GOOGLE_CLIENT_SECRET_MISSING:
        "Falta GOOGLE_OAUTH_CLIENT_SECRET no Backend_Server/.env (não deixe a variável vazia). Reinicie a API.",
      PROFILE_INCOMPLETE: "Preencha município e contato de emergência para concluir o cadastro.",
    };
    if (map[code]) return map[code];
    if (error.message?.includes("not configured") || error.data.error?.includes("not configured")) {
      return map.GOOGLE_NOT_CONFIGURED;
    }
    return error.message;
  }
  if (error instanceof TypeError) {
    return "Não foi possível falar com o servidor. Confira a API e a rede.";
  }
  return "Não deu certo. Tente de novo.";
}

export function isConsentRequired(error: unknown): error is ApiError {
  return error instanceof ApiError && error.data.code === "CONSENT_REQUIRED";
}
