import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import {
  authErrorMessage,
  completeGoogleLogin,
  fetchRequiredTerms,
  isConsentRequired,
} from "../../src/api/auth";
import type { LegalTermVersionResponse } from "../../src/api/types";
import { PuzzleBackground } from "../../src/components/PuzzleBackground";
import { TermsConsentModal } from "../../src/components/TermsConsentModal";
import { useToast } from "../../src/components/Toast";
import { Loading, Muted } from "../../src/components/ui";
import { mapGoogleCallbackError } from "../../src/lib/googleAuth";
import { registerPushTokenWithApi } from "../../src/lib/notifications";
import { useAuthStore } from "../../src/stores/authStore";
import { space } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

/**
 * Callback web (`/google-callback?ticket=`) e deep link nativo
 * (`acolhertea://google-callback?ticket=`).
 */
export default function GoogleCallbackScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const params = useLocalSearchParams<{ ticket?: string; error?: string }>();
  const setSession = useAuthStore((s) => s.setSessionFromResponse);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState<LegalTermVersionResponse[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const startedTicket = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (params.error) {
        const msg = mapGoogleCallbackError(String(params.error));
        toast.error(msg);
        setFailed(true);
        return;
      }
      // AUTH-006: preferir #ticket= (fragment); fallback query ?ticket= (deep links antigos).
      let nextTicket = typeof params.ticket === "string" ? params.ticket : "";
      if (!nextTicket && typeof window !== "undefined" && window.location?.hash) {
        const hash = window.location.hash.replace(/^#/, "");
        const frag = new URLSearchParams(hash);
        nextTicket = frag.get("ticket") ?? "";
      }
      if (!nextTicket) {
        toast.error("Ticket Google ausente.");
        setFailed(true);
        return;
      }
      // Evita double-complete (Strict Mode / remount) queimando o ticket.
      if (startedTicket.current === nextTicket) return;
      startedTicket.current = nextTicket;
      setTicket(nextTicket);
      try {
        const tokens = await completeGoogleLogin(nextTicket);
        if (cancelled) return;
        setSession(tokens);
        void registerPushTokenWithApi();
        router.replace("/");
      } catch (err) {
        if (cancelled) return;
        if (isConsentRequired(err)) {
          const required =
            err.data.requiredTerms ?? (await fetchRequiredTerms("LOGIN").catch(() => []));
          setTerms(required);
          setAccepted(false);
          setModalOpen(true);
          toast.error("Aceite o termo de privacidade atualizado para continuar.");
          return;
        }
        startedTicket.current = null;
        toast.error(authErrorMessage(err));
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.ticket, params.error, setSession, toast]);

  const onAccept = async () => {
    if (!ticket || !accepted || terms.length === 0) return;
    setBusy(true);
    try {
      const ids = terms.map((t) => t.termVersionId).filter(Boolean) as string[];
      const tokens = await completeGoogleLogin(ticket, ids);
      setSession(tokens);
      void registerPushTokenWithApi();
      setModalOpen(false);
      router.replace("/");
    } catch (err) {
      toast.error(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: space.lg, justifyContent: "center", overflow: "hidden" }}>
      <PuzzleBackground />
      <View style={{ zIndex: 1 }}>
        {!failed && !modalOpen ? <Loading /> : null}
        {failed && !modalOpen ? (
          <Muted>Volte e tente o login com Google de novo.</Muted>
        ) : null}
      </View>

      <TermsConsentModal
        visible={modalOpen}
        terms={terms}
        accepted={accepted}
        busy={busy}
        onToggleAccepted={() => setAccepted((v) => !v)}
        onAccept={onAccept}
        onCancel={() => {
          setModalOpen(false);
          router.replace("/(auth)/login");
        }}
      />
    </View>
  );
}
