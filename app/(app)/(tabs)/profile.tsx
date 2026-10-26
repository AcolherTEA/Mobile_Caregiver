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
import { Avatar, Button } from "../../../src/components/ui";
import { initials } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { space, type ThemeColors } from "../../../src/theme";
import { useTheme } from "../../../src/theme/ThemeProvider";

const links = [
  { href: "/(app)/my-week", label: "Minha semana", icon: CalendarHeart, hint: "Presença e encorajamento" },
  { href: "/(app)/contacts", label: "Rede de cuidado", icon: Users, hint: "Avisar família e equipe" },
  { href: "/(app)/children", label: "Crianças", icon: Baby, hint: "Trocar, editar ficha e laudo" },
  { href: "/(app)/tracking", label: "O que acompanhar", icon: ListChecks, hint: "Sono, crises, comida…" },
  { href: "/(app)/guide", label: "Guia e crise", icon: BookOpen, hint: "Passos e SAMU 192" },
  { href: "/(app)/reminder-settings", label: "Lembretes no celular", icon: Bell, hint: "Preferências locais" },
] as const;

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const accent = isDark ? colors.primaryDark : colors.primary;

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
          <Text style={styles.tag}>Cuidador</Text>
        </View>

        <View style={styles.appearanceRow}>
          <Text style={styles.appearanceLabel}>Aparência</Text>
          <ThemeToggle />
        </View>

        <Text style={styles.sectionLabel}>Conta e cuidado</Text>
        {links.map((item) => (
          <Pressable key={item.href} style={styles.row} onPress={() => router.push(item.href as never)}>
            <View style={styles.iconWrap}>
              <item.icon size={18} color={accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{item.label}</Text>
              <Text style={styles.rowHint}>{item.hint}</Text>
            </View>
            <ChevronRight size={18} color={isDark ? colors.primaryMuted : colors.muted} />
          </Pressable>
        ))}

        <View style={styles.brand}>
          <Logo size={35} />
          <View>
            <Text style={styles.brandName}>Acolher TEA</Text>
            <Text style={styles.brandSub}>cuidado em rede</Text>
          </View>
        </View>

        <Button secondary onPress={onLogout}>
          <LogOut size={16} color={colors.red} />
          <Text style={styles.logout}>Sair</Text>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: { padding: space.lg, paddingBottom: 40 },
    card: {
      alignItems: "center",
      paddingVertical: 23,
      borderRadius: 23,
      backgroundColor: isDark ? c.primarySoft : c.softBrand,
    },
    name: { fontSize: 18, fontWeight: "700", marginTop: 16, color: c.textStrong },
    email: { color: c.muted, fontSize: 11, marginTop: 7 },
    tag: {
      marginTop: 13,
      fontSize: 9,
      color: isDark ? c.textStrong : c.primary,
      backgroundColor: isDark ? c.card : c.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 5,
      overflow: "hidden",
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: c.muted,
      lineHeight: 20,
      marginTop: 20,
      marginBottom: 10,
      paddingVertical: 2,
      overflow: "visible",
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
      fontWeight: "700",
      color: c.muted,
      lineHeight: 20,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderWidth: 1,
      borderColor: isDark ? c.primaryMuted + "55" : c.line,
      borderRadius: 15,
      padding: 14,
      marginBottom: 10,
      backgroundColor: c.card,
    },
    iconWrap: {
      width: 35,
      height: 35,
      borderRadius: 10,
      backgroundColor: c.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    rowTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: c.textStrong,
      lineHeight: 18,
      overflow: "visible",
    },
    rowHint: { fontSize: 11, color: c.muted, marginTop: 2, lineHeight: 15 },
    brand: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginVertical: 25,
    },
    brandName: { fontSize: 13, color: c.muted },
    brandSub: { fontSize: 9, color: c.muted, marginTop: 4 },
    logout: { color: c.red, fontWeight: "600", fontSize: 13, marginLeft: 8 },
  });
}
