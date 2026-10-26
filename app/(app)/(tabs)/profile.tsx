import { useMemo } from "react";
import { router } from "expo-router";
import {
  Bell,
  BookOpen,
  ChevronRight,
  LogOut,
  Baby,
  ListChecks,
  Users,
  CalendarHeart,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { logout } from "../../../src/api/auth";
import { Logo } from "../../../src/components/Logo";
import { ThemeToggle } from "../../../src/components/ThemeToggle";
import { Avatar } from "../../../src/components/ui";
import { initials } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { cardShadowStyle, radius, space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

const links = [
  {
    href: "/(app)/my-week",
    label: "Minha semana",
    icon: CalendarHeart,
    hint: "Presença e encorajamento",
    dangerHint: false,
  },
  {
    href: "/(app)/contacts",
    label: "Rede de cuidado",
    icon: Users,
    hint: "Avisar família e equipe",
    dangerHint: false,
  },
  {
    href: "/(app)/children",
    label: "Crianças",
    icon: Baby,
    hint: "Trocar, editar ficha e laudo",
    dangerHint: false,
  },
  {
    href: "/(app)/tracking",
    label: "O que acompanhar",
    icon: ListChecks,
    hint: "Sono, crises, comida…",
    dangerHint: false,
  },
  {
    href: "/(app)/guide",
    label: "Guia e crise",
    icon: BookOpen,
    hint: "Passos e SAMU 192",
    dangerHint: true,
  },
  {
    href: "/(app)/reminder-settings",
    label: "Lembretes no celular",
    icon: Bell,
    hint: "Preferências locais",
    dangerHint: false,
  },
] as const;

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);

  const session = useAuthStore((s) => s.session);
  const clear = useAuthStore((s) => s.clearSession);
  const clearPatient = usePatientStore((s) => s.setSelectedPatientId);
  const user = session?.user;

  const onLogout = async () => {
    await logout();
    clearPatient(null);
    clear();
    router.replace("/(auth)/welcome");
  };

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
          onPress={onLogout}
          accessibilityRole="button"
          accessibilityLabel="Sair"
        >
          <LogOut size={16} color={colors.danger} />
          <Text style={styles.logout}>Sair</Text>
        </Pressable>
      </ScrollView>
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
    },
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
