import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { Smartphone } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { listAuthSessions, revokeAuthSession } from "../../src/api/auth";
import type { AuthSessionInfo } from "../../src/api/types";
import { useToast } from "../../src/components/Toast";
import { PageHeading } from "../../src/components/ui";
import { wipeBiometricLogin } from "../../src/lib/biometricLogin";
import { useAuthStore } from "../../src/stores/authStore";
import { usePatientStore } from "../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function formatSessionActivity(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function sessionDeviceHint(session: AuthSessionInfo): string {
  const ua = (session.userAgent ?? "").toLowerCase();
  if (ua.includes("android")) return "Android";
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios")) return "iOS";
  if (ua.includes("macintosh") || ua.includes("mac os")) return "Mac";
  if (ua.includes("windows")) return "Windows";
  if (ua.includes("linux")) return "Linux";
  if (ua.trim()) return ua.slice(0, 40);
  return session.clientLabel || "Dispositivo";
}

export default function SessionsScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const toast = useToast();
  const clear = useAuthStore((s) => s.clearSession);
  const clearPatient = usePatientStore((s) => s.setSelectedPatientId);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ["auth-sessions"],
    queryFn: listAuthSessions,
  });

  useFocusEffect(
    useCallback(() => {
      void sessionsQuery.refetch();
    }, [sessionsQuery.refetch]),
  );

  const onRevoke = (item: AuthSessionInfo) => {
    const label = item.clientLabel || sessionDeviceHint(item);
    if (item.current) {
      Alert.alert("Encerrar este aparelho?", "Você sairá da conta neste dispositivo.", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Encerrar",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setBusyId(item.sessionId);
              try {
                await revokeAuthSession(item.sessionId);
                clearPatient(null);
                await wipeBiometricLogin();
                clear();
                router.replace("/(auth)/welcome");
              } catch {
                toast.error("Não foi possível encerrar a sessão. Tente de novo.");
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]);
      return;
    }
    Alert.alert("Encerrar sessão?", `Desconectar ${label}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Encerrar",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusyId(item.sessionId);
            try {
              await revokeAuthSession(item.sessionId);
              await sessionsQuery.refetch();
              toast.info("Sessão encerrada.");
            } catch {
              toast.error("Não foi possível encerrar a sessão.");
            } finally {
              setBusyId(null);
            }
          })();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <PageHeading
          title="Sessões ativas"
          subtitle="Dispositivos onde sua conta está conectada. Encerre as que não reconhecer."
          onBack={() => router.back()}
        />

        {sessionsQuery.isLoading && !sessionsQuery.data ? (
          <Text style={styles.hint}>Carregando sessões…</Text>
        ) : null}

        {sessionsQuery.isError ? (
          <Text style={styles.hint}>Não foi possível carregar as sessões.</Text>
        ) : null}

        {!sessionsQuery.isLoading && (sessionsQuery.data?.length ?? 0) === 0 ? (
          <Text style={styles.hint}>Nenhuma sessão ativa no momento.</Text>
        ) : null}

        {(sessionsQuery.data ?? []).map((item) => {
          const when = formatSessionActivity(item.lastActivityAt);
          const device = sessionDeviceHint(item);
          const busy = busyId === item.sessionId;
          return (
            <View key={item.sessionId} style={styles.row}>
              <View style={styles.iconWrap}>
                <Smartphone size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.clientLabel || "Dispositivo"}
                  </Text>
                  {item.current ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>Este aparelho</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.meta}>
                  {device}
                  {when ? ` · Último acesso ${when}` : ""}
                </Text>
              </View>
              <Pressable
                onPress={() => onRevoke(item)}
                disabled={busy || busyId != null}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={
                  item.current ? "Encerrar sessão neste aparelho" : "Encerrar sessão"
                }
              >
                <Text style={styles.revoke}>{busy ? "…" : "Encerrar"}</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { padding: space.lg, paddingBottom: 40 },
    hint: { fontSize: 13, color: c.muted, marginTop: 8, lineHeight: 18 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 15,
      padding: 14,
      marginTop: 10,
      backgroundColor: c.card,
      ...elev,
    },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    title: { fontSize: 14, fontWeight: "700", color: c.textStrong, lineHeight: 18 },
    meta: { fontSize: 13, color: c.text, marginTop: 2, lineHeight: 17 },
    badge: {
      backgroundColor: c.primarySoft,
      borderRadius: radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    badgeText: { fontSize: 11, fontWeight: "600", color: c.primary },
    revoke: { fontSize: 13, fontWeight: "600", color: c.danger },
  });
}
