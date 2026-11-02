import { apiFetch, ApiError } from "./client";
import type {
  AuthSessionInfo,
  AuthTokensResponse,
  LegalTermVersionResponse,
  MessageResponse,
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

export function forgotPassword(email: string) {
  return apiFetch<MessageResponse>("/api/v1/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
}

export function verifyResetCode(email: string, code: string) {
  return apiFetch<MessageResponse>("/api/v1/auth/verify-reset-code", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase(), code }),
  });
}

export function resetPassword(email: string, code: string, newPassword: string) {
  return apiFetch<MessageResponse>("/api/v1/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      code,
      newPassword,
    }),
  });
}

export function verifyEmail(email: string, code: string) {
  return apiFetch<AuthTokensResponse>("/api/v1/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase(), code }),
  });
}

export function resendVerification(email: string) {
  return apiFetch<MessageResponse>("/api/v1/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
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
  termsAccepted: boolean;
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
      termsAccepted: input.termsAccepted,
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

export async function listAuthSessions(): Promise<AuthSessionInfo[]> {
  return apiFetch<AuthSessionInfo[]>("/api/v1/auth/sessions");
}

export async function revokeAuthSession(sessionId: string): Promise<void> {
  await apiFetch(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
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
      INVALID_RESET_CODE: "Código inválido ou expirado. Solicite um novo.",
      INVALID_VERIFICATION_CODE: "Código inválido ou expirado. Solicite um novo.",
      EMAIL_NOT_VERIFIED:
        "Confirme seu e-mail com o código que enviamos antes de entrar.",
      ACCOUNT_NOT_REGISTERED: "Não há conta com este Google. Cadastre-se com CPF primeiro.",
      INVALID_GOOGLE_TICKET: "O login com Google expirou. Tente de novo.",
      GOOGLE_NOT_CONFIGURED: "Login com Google ainda não configurado no servidor.",
      GOOGLE_CLIENT_SECRET_MISSING:
        "Falta GOOGLE_OAUTH_CLIENT_SECRET no Backend_Server/.env (não deixe a variável vazia). Reinicie a API.",
      PROFILE_INCOMPLETE: "Preencha município e contato de emergência para concluir o cadastro.",
      ATTACHMENT_EMPTY: "O arquivo do laudo veio vazio. Escolha o PDF ou a imagem de novo.",
      ATTACHMENT_TYPE_INVALID: "Envie apenas PDF, PNG ou JPEG.",
      ATTACHMENT_STORE_FAILED: "Não foi possível guardar o laudo no servidor. Tente de novo.",
    };
    if (map[code]) return map[code];
    if (error.status === 429) return map.RATE_LIMITED;
    if (error.message?.includes("not configured") || error.data.error?.includes("not configured")) {
      return map.GOOGLE_NOT_CONFIGURED;
    }
    return error.message;
  }
  if (error instanceof TypeError) {
    const detail = error.message?.trim();
    if (detail && detail !== "Network request failed") {
      return `Não foi possível falar com o servidor (${detail}).`;
    }
    return "Não foi possível falar com o servidor. Confira a API e a rede.";
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return "Não deu certo. Tente de novo.";
}

export function isConsentRequired(error: unknown): error is ApiError {
  return error instanceof ApiError && error.data.code === "CONSENT_REQUIRED";
}

export function isEmailNotVerified(error: unknown): error is ApiError {
  return error instanceof ApiError && error.data.code === "EMAIL_NOT_VERIFIED";
}

export function isEmailVerificationRequired(data: AuthTokensResponse): boolean {
  return data.emailVerificationRequired === true;
}
