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
import { Avatar, Button, Eyebrow } from "../../../src/components/ui";
import { initials } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

const links = [
  { href: "/(app)/(tabs)/my-week", label: "Minha semana", icon: CalendarHeart, hint: "Presença e encorajamento" },
  { href: "/(app)/(tabs)/contacts", label: "Rede de cuidado", icon: Users, hint: "Avisar família e equipe" },
  { href: "/(app)/(tabs)/children", label: "Crianças", icon: Baby, hint: "Trocar ou adicionar" },
  { href: "/(app)/(tabs)/tracking", label: "O que acompanhar", icon: ListChecks, hint: "Sono, crises, comida…" },
  { href: "/(app)/(tabs)/guide", label: "Guia e crise", icon: BookOpen, hint: "Passos e SAMU 192" },
  { href: "/(app)/(tabs)/reminder-settings", label: "Lembretes no celular", icon: Bell, hint: "Preferências locais" },
] as const;

export default function ProfileScreen() {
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
          <Avatar label={initials(user?.fullName ?? "C")} size={72} tone="purple" />
          <Text style={styles.name}>{user?.fullName ?? "Cuidador"}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <Text style={styles.tag}>Cuidador</Text>
        </View>

        <Eyebrow>Conta e cuidado</Eyebrow>
        {links.map((item) => (
          <Pressable key={item.href} style={styles.row} onPress={() => router.push(item.href as never)}>
            <View style={styles.iconWrap}>
              <item.icon size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{item.label}</Text>
              <Text style={styles.rowHint}>{item.hint}</Text>
            </View>
            <ChevronRight size={18} color="#9B89B4" />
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
          <LogOut size={16} color="#B36779" />
          <Text style={styles.logout}>Sair</Text>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: space.lg, paddingBottom: 40 },
  card: {
    alignItems: "center",
    paddingVertical: 23,
    borderRadius: 23,
    backgroundColor: "#FBF8FF",
  },
  name: { fontSize: 18, fontWeight: "700", marginTop: 16, color: colors.textStrong },
  email: { color: "#9A87AE", fontSize: 11, marginTop: 7 },
  tag: {
    marginTop: 13,
    fontSize: 9,
    color: colors.primary,
    backgroundColor: "#EEE7FF",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    padding: 14,
    marginBottom: 10,
  },
  iconWrap: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 12, fontWeight: "700", color: "#25213B" },
  rowHint: { fontSize: 9, color: "#94889F", marginTop: 2 },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginVertical: 25,
  },
  brandName: { fontSize: 13, color: "#A393B4" },
  brandSub: { fontSize: 9, color: "#A393B4", marginTop: 4 },
  logout: { color: "#B36779", fontWeight: "600", fontSize: 13, marginLeft: 8 },
});
