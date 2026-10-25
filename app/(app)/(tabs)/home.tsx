import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import {
  ChevronRight,
  Flame,
  History,
  Moon,
  Pill,
  TriangleAlert,
  Thermometer,
  Users,
} from "lucide-react-native";
import { useCallback, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getDiaryBoard, getWeekSummary } from "../../../src/api/diary";
import { createAdministration, listAdministrations, listMedications } from "../../../src/api/medications";
import { getPatient } from "../../../src/api/patients";
import { Logo } from "../../../src/components/Logo";
import { ActionCard, Avatar, Eyebrow } from "../../../src/components/ui";
import { localDate } from "../../../src/local/careData";
import { useAuthStore } from "../../../src/stores/authStore";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

function mondayOf(date = new Date()) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

export default function HomeScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const user = useAuthStore((s) => s.session?.user);
  const queryClient = useQueryClient();

  const patientQuery = useQuery({
    queryKey: ["patient", patientId],
    queryFn: () => getPatient(patientId!),
    enabled: !!patientId,
  });
  const diaryQuery = useQuery({
    queryKey: ["diary", patientId],
    queryFn: () => getDiaryBoard(patientId!),
    enabled: !!patientId,
  });
  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });
  const weekQuery = useQuery({
    queryKey: ["week-summary", patientId],
    queryFn: () => getWeekSummary(patientId!, mondayOf()),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, localDate()],
    queryFn: () => listAdministrations(patientId!, localDate(), localDate()),
    enabled: !!patientId,
  });

  const activeMeds = (medsQuery.data ?? []).filter((m) => m.active !== false);
  const firstMed = activeMeds[0];
  const medGivenToday = useMemo(() => {
    if (!firstMed) return false;
    return (adminsQuery.data ?? []).some(
      (a) => a.medicationId === firstMed.id && a.status !== "SKIPPED",
    );
  }, [adminsQuery.data, firstMed]);

  const adminMutation = useMutation({
    mutationFn: () => {
      if (!patientId || !firstMed) throw new Error("Sem medicação");
      return createAdministration(patientId, {
        medicationId: firstMed.id,
        plannedTimeId: firstMed.schedule?.[0]?.id,
        administeredAt: new Date().toISOString(),
        status: "AS_PLANNED",
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["administrations", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["week-summary", patientId] });
    },
  });

  // Só redireciona com a aba em foco — home permanece montada no Tabs e
  // replace contínuo sem foco estoura a fila do Expo Router ("Maximum update depth").
  useFocusEffect(
    useCallback(() => {
      if (!patientId) {
        router.replace("/(app)/(tabs)/children");
        return;
      }
      const missing = patientQuery.data?.missingFields ?? [];
      if (patientQuery.data && missing.length > 0) {
        router.replace({ pathname: "/(app)/(tabs)/complete-profile", params: { patientId } });
      }
    }, [patientId, patientQuery.data]),
  );

  if (!patientId) return null;

  const name = patientQuery.data?.fullName ?? "Criança";
  const pendingDiary =
    diaryQuery.data?.items?.filter(
      (i) => i.cadence !== "ADHOC" && (i.fillStatus === "EMPTY" || i.fillStatus === "PARTIAL"),
    ).length ?? 0;

  const week = weekQuery.data;
  const presenceScore = week
    ? Math.min(
        100,
        Math.round(
          ((week.diaryCompletions + week.administrations) / Math.max(1, 14)) * 100,
        ),
      )
    : 0;

  const weeklyPending = (diaryQuery.data?.items ?? []).some(
    (i) =>
      i.cadence === "WEEKLY" && (i.fillStatus === "EMPTY" || i.fillStatus === "PARTIAL"),
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.homeTop}>
          <Pressable style={styles.childSwitch} onPress={() => router.push("/(app)/(tabs)/children")}>
            <Logo size={30} />
            <Text style={styles.childName}>{name}</Text>
            <ChevronRight size={16} color="#ACA3BC" />
          </Pressable>
          <View style={styles.streak}>
            <Flame size={14} color="#E5970A" />
            <Text style={styles.streakText}>{week?.diaryCompletions ?? 0}</Text>
          </View>
          <Pressable onPress={() => router.push("/(app)/(tabs)/profile")}>
            <Avatar
              label={(user?.fullName ?? "U")
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
              size={36}
              round
            />
          </Pressable>
        </View>

        <Pressable style={styles.weekCard} onPress={() => router.push("/(app)/(tabs)/my-week")}>
          <View style={styles.ring}>
            <Text style={styles.ringNum}>{presenceScore}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Eyebrow style={{ marginTop: 0, marginBottom: 4 }}>Minha semana</Eyebrow>
            <Text style={styles.weekTitle}>Sua presença nesta semana</Text>
            <Text style={styles.weekSub}>
              {week
                ? `${week.diaryCompletions} desfechos · ${week.administrations} doses · ${week.crisisAlerts} crises`
                : "Toque para ver o resumo da API."}
            </Text>
          </View>
        </Pressable>

        {weeklyPending ? (
          <Pressable style={styles.weekQuestion} onPress={() => router.push("/(app)/(tabs)/weekly")}>
            <View style={{ flex: 1 }}>
              <Eyebrow style={{ marginTop: 0, marginBottom: 3, color: "#8A70CF" }}>
                Pergunta da semana
              </Eyebrow>
              <Text style={styles.wqTitle}>Há desfechos semanais pendentes nesta criança</Text>
            </View>
            <ChevronRight size={18} color="#8470AF" />
          </Pressable>
        ) : null}

        <View style={{ gap: 10 }}>
          <ActionCard
            tone="purple"
            title="Registro diário"
            subtitle={
              pendingDiary > 0
                ? `${pendingDiary} desfecho(s) para preencher`
                : "Desfechos dinâmicos da API"
            }
            onPress={() => router.push("/(app)/(tabs)/daily")}
            icon={<Moon size={21} color="#fff" />}
          />
          <ActionCard
            title="Lembretes"
            subtitle={
              activeMeds.length
                ? `${activeMeds.length} medicação(ões) · consulta, terapia…`
                : "Medicação, consulta, terapia…"
            }
            badge={activeMeds.length || undefined}
            onPress={() => router.push("/(app)/(tabs)/reminders")}
            icon={<Pill size={21} color={colors.primary} />}
            chevron={<ChevronRight size={19} color="#8F83AB" />}
          />
          <ActionCard
            title="Histórico"
            subtitle="Diário, doses e avulsos da API"
            onPress={() => router.push("/(app)/(tabs)/history")}
            icon={<History size={21} color={colors.tealDark} />}
            chevron={<ChevronRight size={19} color="#8F83AB" />}
          />
          <ActionCard
            tone="incident"
            title="Intercorrência clínica"
            subtitle="Febre, queda, vômito… (ADHOC)"
            onPress={() => router.push("/(app)/(tabs)/incident")}
            icon={<Thermometer size={21} color="#A56A00" />}
            chevron={<ChevronRight size={19} color="#B78019" />}
          />
          <ActionCard
            tone="red"
            title="Alerta de crise"
            subtitle="Avisar a rede agora"
            onPress={() => router.push("/(app)/(tabs)/crisis")}
            icon={<TriangleAlert size={21} color="#fff" />}
          />
        </View>

        {firstMed ? (
          <Pressable
            style={styles.medMini}
            onPress={() => !medGivenToday && adminMutation.mutate()}
            disabled={medGivenToday || adminMutation.isPending}
          >
            <View>
              <Eyebrow style={{ marginTop: 0, marginBottom: 3, color: "#5480BA" }}>Medicação</Eyebrow>
              <Text style={styles.medName}>
                {firstMed.name} · {firstMed.dose ?? "conforme receita"}
              </Text>
            </View>
            <View style={[styles.medDone, medGivenToday && { backgroundColor: colors.teal }]}>
              <Text style={styles.medDoneText}>
                {medGivenToday ? "Administrado ✓" : adminMutation.isPending ? "…" : "Administrado"}
              </Text>
            </View>
          </Pressable>
        ) : null}

        <Pressable style={styles.network} onPress={() => router.push("/(app)/(tabs)/contacts")}>
          <Users size={18} color="#9B8CBD" />
          <View style={{ flex: 1 }}>
            <Text style={styles.networkTitle}>Sua rede de cuidado</Text>
            <Text style={styles.networkSub}>Contatos desta criança na API</Text>
          </View>
          <ChevronRight size={18} color="#B0A6C4" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: space.lg, paddingBottom: 28, paddingTop: space.screenTop },
  homeTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 18 },
  childSwitch: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  childName: { fontSize: 15, fontWeight: "700", color: colors.textStrong, flexShrink: 1 },
  streak: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFF6E5",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakText: { fontSize: 12, fontWeight: "700", color: "#A36A00" },
  weekCard: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
    backgroundColor: colors.softPurple,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  ring: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  ringNum: { fontSize: 16, fontWeight: "700", color: colors.primary },
  weekTitle: { fontSize: 14, fontWeight: "700", color: colors.textStrong },
  weekSub: { fontSize: 10, color: "#7E729B", marginTop: 3, lineHeight: 14 },
  weekQuestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F7F3FF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E4DAFF",
  },
  wqTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.textStrong,
    letterSpacing: -0.3,
    lineHeight: 22,
  },
  medMini: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#DEEBFF",
    borderRadius: 17,
    padding: 12,
    marginTop: 13,
  },
  medName: { fontSize: 12, fontWeight: "700", color: colors.textStrong },
  medDone: {
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 13,
    backgroundColor: colors.blue,
  },
  medDoneText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  network: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 18,
    paddingBottom: 8,
  },
  networkTitle: { fontSize: 12, fontWeight: "600", color: "#726681" },
  networkSub: { fontSize: 9, color: "#A39BAE", marginTop: 2 },
});
