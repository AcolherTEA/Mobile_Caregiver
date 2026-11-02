import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Bell,
  BookOpen,
  ChevronRight,
  Fingerprint,
  LogOut,
  Baby,
  ListChecks,
  Users,
  CalendarHeart,
  Inbox,
  Smartphone,
} from "lucide-react-native";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { logout } from "../../../src/api/auth";
import { getCaregiverUpdateSummary } from "../../../src/api/updates";
import { ConfirmModal } from "../../../src/components/ConfirmModal";
import { Logo } from "../../../src/components/Logo";
import { ThemeToggle } from "../../../src/components/ThemeToggle";
import { UnreadDot } from "../../../src/components/UnreadDot";
import { Avatar } from "../../../src/components/ui";
import {
  getConflictingBiometricAccount,
  isBiometricEnabledForCurrentUser,
  parkSessionForBiometricLogin,
  wipeBiometricLogin,
} from "../../../src/lib/biometricLogin";
import {
  authenticateWithBiometrics,
  getBiometricCapability,
  type BiometricCapability,
} from "../../../src/lib/biometrics";
import {
  discardLegacyVault,
  saveBiometricSession,
} from "../../../src/lib/biometricSession";
import { initials } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { useBiometricStore } from "../../../src/stores/biometricStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

const links = [
  {
    href: "/(app)/sessions",
    label: "Sessões ativas",
    icon: Smartphone,
    hint: "Dispositivos conectados à conta",
    dangerHint: false,
    showUnread: false,
  },
  {
    href: "/(app)/updates",
    label: "Atualizações",
    icon: Inbox,
    hint: "Consultas e perfil clínico",
    dangerHint: false,
    showUnread: true,
  },
  {
    href: "/(app)/my-week",
    label: "Minha semana",
    icon: CalendarHeart,
    hint: "Presença e encorajamento",
    dangerHint: false,
    showUnread: false,
  },
  {
    href: "/(app)/contacts",
    label: "Rede de cuidado",
    icon: Users,
    hint: "Avisar família e equipe",
    dangerHint: false,
    showUnread: false,
  },
  {
    href: "/(app)/children",
    label: "Crianças",
    icon: Baby,
    hint: "Trocar, editar ficha e laudo",
    dangerHint: false,
    showUnread: false,
  },
  {
    href: "/(app)/tracking",
    label: "O que acompanhar",
    icon: ListChecks,
    hint: "Definido pelo médico",
    dangerHint: false,
    showUnread: false,
  },
  {
    href: "/(app)/guide",
    label: "Guia e crise",
    icon: BookOpen,
    hint: "Passos e SAMU 192",
    dangerHint: true,
    showUnread: false,
  },
  {
    href: "/(app)/reminder-settings",
    label: "Lembretes no celular",
    icon: Bell,
    hint: "Preferências locais",
    dangerHint: false,
    showUnread: false,
  },
] as const;

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const session = useAuthStore((s) => s.session);
  const clear = useAuthStore((s) => s.clearSession);
  const clearPatient = usePatientStore((s) => s.setSelectedPatientId);
  const setBiometricEnabled = useBiometricStore((s) => s.setEnabled);
  const user = session?.user;
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [biometricEnabled, setBiometricEnabledUi] = useState(false);

  const updatesSummary = useQuery({
    queryKey: ["caregiver-updates-summary"],
    queryFn: getCaregiverUpdateSummary,
  });
  const hasUnreadUpdates = (updatesSummary.data?.totalUnread ?? 0) > 0;

  useFocusEffect(
    useCallback(() => {
      void updatesSummary.refetch();
    }, [updatesSummary.refetch]),
  );

  useEffect(() => {
    if (Platform.OS === "web") return;
    void getBiometricCapability().then(setBioCap);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "web") return;
      void isBiometricEnabledForCurrentUser().then(setBiometricEnabledUi);
    }, [user?.id]),
  );

  const activateBiometrics = async () => {
    if (!session) return;
    const cap = bioCap ?? (await getBiometricCapability());
    if (!cap.available || !cap.enrolled) {
      setBioCap(cap);
      return;
    }
    const auth = await authenticateWithBiometrics(`Ativar ${cap.label}`);
    if (!auth.success) return;
    await saveBiometricSession(session);
    // Apaga legado ACCESS_CONTROL sem ler (evita 2º prompt).
    await discardLegacyVault();
    setBiometricEnabled(true);
    setBiometricEnabledUi(true);
  };

  const onToggleBiometric = async (next: boolean) => {
    if (bioBusy) return;
    setBioBusy(true);
    try {
      if (next) {
        if (!session?.user.id) return;
        const conflict = await getConflictingBiometricAccount(session.user.id);
        if (conflict) {
          const who = conflict.fullName || conflict.email || "outra conta";
          Alert.alert(
            "Substituir biometria?",
            `A biometria de ${who} será desativada neste dispositivo. Deseja continuar?`,
            [
              { text: "Cancelar", style: "cancel" },
              {
                text: "Sim, continuar",
                onPress: () => {
                  void (async () => {
                    setBioBusy(true);
                    try {
                      await activateBiometrics();
                    } finally {
                      setBioBusy(false);
                    }
                  })();
                },
              },
            ],
          );
          return;
        }
        await activateBiometrics();
      } else {
        await wipeBiometricLogin();
        setBiometricEnabledUi(false);
      }
    } finally {
      setBioBusy(false);
    }
  };

  const finishLogoutToLogin = () => {
    setLogoutModalOpen(false);
    setLogoutBusy(false);
    router.replace("/(auth)/login");
  };

  /** Mantém vault biométrico (login rápido) — não revoga no servidor. */
  const logoutKeepBiometrics = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      clearPatient(null);
      const parked = await parkSessionForBiometricLogin();
      if (!parked) {
        await logout().catch(() => undefined);
        clear();
      }
      finishLogoutToLogin();
    } finally {
      setLogoutBusy(false);
    }
  };

  /** Revoga sessão neste aparelho e remove biometria. */
  const logoutEndDeviceSession = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      clearPatient(null);
      await logout().catch(() => undefined);
      await wipeBiometricLogin();
      setBiometricEnabledUi(false);
      clear();
      finishLogoutToLogin();
    } finally {
      setLogoutBusy(false);
    }
  };

  const onLogout = async () => {
    const bioForMe = await isBiometricEnabledForCurrentUser();
    if (!bioForMe) {
      clearPatient(null);
      await logout().catch(() => undefined);
      clear();
      finishLogoutToLogin();
      return;
    }
    setLogoutModalOpen(true);
  };

  const bioLabel = bioCap?.label ?? "biometria";
  const logoutMessage =
    `Manter login rápido: você volta com ${bioLabel.toLowerCase()} neste aparelho.\n\n` +
    "Encerrar neste aparelho: remove a sessão e desativa a biometria aqui " +
    "(use em celular compartilhado ou se não quiser mais o login rápido).";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Avatar label={initials(user?.fullName ?? "C")} size={72} tone="primary" />
          <Text style={styles.name}>{user?.fullName ?? "Cuidador"}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.tag}>
            <Text style={styles.tagText}>Cuidador</Text>
          </View>
        </View>

        <View style={styles.appearanceRow}>
          <Text style={styles.appearanceLabel}>Aparência</Text>
          <ThemeToggle />
        </View>

        {Platform.OS !== "web" ? (
          <View style={styles.bioCard}>
            <View style={styles.bioIconWrap}>
              <Fingerprint size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {bioCap?.label ?? "Biometria"}
              </Text>
              <Text style={styles.rowHint}>
                {bioCap?.message ??
                  "Na próxima vez, entre com digital/Face ID na tela de login. Só uma conta por aparelho. A biometria não é enviada ao servidor."}
              </Text>
            </View>
            <Switch
              value={biometricEnabled}
              onValueChange={(v) => void onToggleBiometric(v)}
              disabled={bioBusy || (bioCap != null && (!bioCap.available || !bioCap.enrolled))}
              trackColor={{ false: colors.line, true: colors.primarySoft }}
              thumbColor={biometricEnabled ? colors.primary : colors.muted}
              accessibilityLabel="Ativar login com biometria"
            />
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>Conta e cuidado</Text>
        {links.map((item) => (
          <Pressable
            key={item.href}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.88 }]}
            onPress={() => router.push(item.href as never)}
          >
            <View
              style={[
                styles.iconWrap,
                item.dangerHint && { backgroundColor: colors.dangerSoft },
              ]}
            >
              <item.icon
                size={18}
                color={item.dangerHint ? colors.danger : colors.primary}
              />
              {item.showUnread ? (
                <UnreadDot visible={hasUnreadUpdates} style={styles.linkDot} />
              ) : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{item.label}</Text>
              <Text style={styles.rowHint}>{item.hint}</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        ))}

        <View style={styles.brand}>
          <Logo size={35} />
          <View>
            <Text style={styles.brandName}>Acolher TEA</Text>
            <Text style={styles.brandSub}>cuidado em rede</Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.88 }]}
          onPress={() => void onLogout()}
          accessibilityRole="button"
          accessibilityLabel="Sair"
        >
          <LogOut size={16} color={colors.danger} />
          <Text style={styles.logout}>Sair</Text>
        </Pressable>
      </ScrollView>

      <ConfirmModal
        visible={logoutModalOpen}
        title="Como deseja sair?"
        message={logoutMessage}
        confirmLabel="Manter login rápido"
        altLabel="Encerrar neste aparelho"
        altDestructive
        cancelLabel="Cancelar"
        confirming={logoutBusy}
        onConfirm={() => void logoutKeepBiometrics()}
        onAlt={() => void logoutEndDeviceSession()}
        onCancel={() => {
          if (!logoutBusy) setLogoutModalOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { padding: space.lg, paddingBottom: 40 },
    card: {
      alignItems: "center",
      paddingVertical: 23,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceTint,
      borderWidth: 1,
      borderColor: c.primaryBorder,
      ...elev,
    },
    name: { fontSize: 18, fontWeight: "700", marginTop: 16, color: c.textStrong },
    email: { color: c.text, fontSize: 13, marginTop: 7 },
    tag: {
      marginTop: 13,
      backgroundColor: c.primarySoft,
      borderWidth: 1,
      borderColor: c.primaryBorder,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: radius.pill,
    },
    tagText: {
      fontSize: 12,
      fontWeight: "600",
      color: c.primary,
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: c.muted,
      lineHeight: 20,
      marginTop: 20,
      marginBottom: 10,
    },
    appearanceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 20,
      marginBottom: 4,
      paddingVertical: 4,
    },
    appearanceLabel: {
      fontSize: 13,
      fontWeight: "600",
      letterSpacing: 0.4,
      color: c.muted,
      lineHeight: 20,
    },
    bioCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 15,
      padding: 14,
      marginTop: 12,
      backgroundColor: c.card,
      ...elev,
    },
    bioIconWrap: {
      width: 40,
      height: 40,
      borderRadius: radius.sm,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: c.line,
      borderRadius: 15,
      padding: 14,
      marginBottom: 10,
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
      position: "relative",
    },
    linkDot: { position: "absolute", top: 4, right: 4 },
    rowTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: c.textStrong,
      lineHeight: 18,
    },
    rowHint: { fontSize: 13, color: c.text, marginTop: 2, lineHeight: 17 },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginVertical: 25,
    },
    brandName: { fontSize: 12.5, color: c.muted },
    brandSub: { fontSize: 12.5, color: c.muted, marginTop: 2 },
    logoutBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: 52,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.dangerBorder,
      backgroundColor: "transparent",
    },
    logout: { color: c.danger, fontWeight: "600", fontSize: 15 },
  });
}
