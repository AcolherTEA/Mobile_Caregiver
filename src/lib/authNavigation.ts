import { router } from "expo-router";

type AuthHref = "/(auth)/welcome" | "/(auth)/login" | "/(auth)/signup";

/**
 * Voltar nas telas de auth sem disparar GO_BACK quando o stack está vazio
 * (ex.: após logout com `replace` direto no login).
 */
export function safeAuthBack(fallback: AuthHref = "/(auth)/welcome") {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallback);
}
