import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { AlertCircle, CheckCircle2, Clock3, Pill } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { pageContent } from "../../src/api/pagination";
import { listAdministrations, listMedications } from "../../src/api/medications";
import { PageSkeleton } from "../../src/components/Skeleton";
import {
  Button,
  Card,
  ErrorText,
  Muted,
  PageHeading,
  SoftPanel,
} from "../../src/components/ui";
import { authErrorMessage } from "../../src/api/auth";
import { localDate } from "../../src/local/careData";
import {
  buildDaySlots,
  courseWindowForDay,
  doseStatusLabel,
  nextOpenSlot,
  type DayDoseStatus,
} from "../../src/lib/medicationDaySlots";
import {
  formatMedicationCourse,
  formatMedicationDose,
} from "../../src/lib/medicationDose";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function formatTodayLabel(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export default function MedicationsTodayScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const today = typeof dateParam === "string" && dateParam ? dateParam : localDate();

  const medsQuery = useQuery({
    queryKey: ["medications", patientId],
    queryFn: () => listMedications(patientId!),
    enabled: !!patientId,
  });
  const adminsQuery = useQuery({
    queryKey: ["administrations", patientId, today],
    queryFn: () => listAdministrations(patientId!, today, today),
    enabled: !!patientId,
  });

  const activeMeds = useMemo(
    () => (medsQuery.data ?? []).filter((m) => m.active !== false),
    [medsQuery.data],
  );

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <Muted>Escolha uma criança primeiro.</Muted>
        <Button label="Crianças" onPress={() => router.push("/(app)/children")} />
      </SafeAreaView>
    );
  }

  if (medsQuery.isLoading || adminsQuery.isLoading) {
    return (
      <PageSkeleton
        variant="list"
        title="Medicações prescritas"
        onBack={() => router.back()}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageHeading
          title="Medicações prescritas"
          subtitle={`Hoje · ${formatTodayLabel(today)} · registre doses ou ajuste o plano`}
          onBack={() => router.back()}
        />

        <Button
          label="Adicionar medicação"
          secondary
          onPress={() => router.push("/(app)/medication-plan")}
        />

        <ErrorText>
          {medsQuery.error
            ? authErrorMessage(medsQuery.error)
            : adminsQuery.error
              ? authErrorMessage(adminsQuery.error)
              : null}
        </ErrorText>

        {!activeMeds.length ? (
          <SoftPanel style={{ gap: 10 }}>
            <Muted>
              Nenhuma medicação ativa. Você ou o médico podem cadastrar o plano; as mudanças ficam
              registradas para o médico acompanhar.
            </Muted>
          </SoftPanel>
        ) : (
          activeMeds.map((med) => {
            const courseWindow = courseWindowForDay(med, today);
            const slots = buildDaySlots(med, pageContent(adminsQuery.data), today);
            const next = nextOpenSlot(slots);
            const doseLabel = formatMedicationDose(med.dose, med.doseUnit);
            const overdueCount = slots.filter((s) => s.status === "overdue").length;
            const pendingCount = slots.filter((s) => s.status === "pending").length;
            const doneCount = slots.filter(
              (s) => s.status === "given" || s.status === "late" || s.status === "different",
            ).length;

            return (
              <Card key={med.id} style={styles.medCard}>
                <View style={styles.medHeader}>
                  <View style={styles.pillChip}>
                    <Pill size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.medName}>{med.name}</Text>
                    {doseLabel ? <Text style={styles.medDose}>{doseLabel}</Text> : null}
                    <Text style={styles.medDose}>{formatMedicationCourse(med)}</Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/medication-plan",
                        params: { medicationId: med.id },
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Editar plano de ${med.name}`}
                  >
                    <Text style={styles.editPlanLink}>Editar plano</Text>
                  </Pressable>
                </View>

                <View style={styles.nextRow}>
                  {courseWindow === "not_started" ? (
                    <>
                      <AlertCircle size={16} color={colors.muted} />
                      <Text style={styles.nextText}>Curso ainda não iniciado</Text>
                    </>
                  ) : courseWindow === "ended" ? (
                    <>
                      <AlertCircle size={16} color={colors.muted} />
                      <Text style={styles.nextText}>Curso encerrado</Text>
                    </>
                  ) : next ? (
                    <>
                      <Clock3
                        size={16}
                        color={next.status === "overdue" ? colors.danger : colors.muted}
                      />
                      <Text
                        style={[
                          styles.nextText,
                          next.status === "overdue" && { color: colors.danger },
                        ]}
                      >
                        {next.status === "overdue" ? "Atrasada" : "Próxima"} · {next.timeLabel}
                      </Text>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} color={colors.success} />
                      <Text style={[styles.nextText, { color: colors.success }]}>
                        Todas as doses de hoje registradas
                      </Text>
                    </>
                  )}
                </View>

                <Text style={styles.summary}>
                  {doneCount} administrada{doneCount === 1 ? "" : "s"}
                  {overdueCount
                    ? ` · ${overdueCount} atrasada${overdueCount === 1 ? "" : "s"}`
                    : ""}
                  {pendingCount
                    ? ` · ${pendingCount} faltando`
                    : ""}
                </Text>

                <View style={styles.slotList}>
                  {slots.map((slot) => {
                    const canRegister =
                      slot.status === "pending" || slot.status === "overdue";
                    const tone = statusTone(slot.status, colors);
                    return (
                      <View key={slot.key} style={styles.slotRow}>
                        <View style={styles.slotLeft}>
                          <Text style={styles.slotTime}>{slot.timeLabel}</Text>
                          <View style={[styles.badge, { backgroundColor: tone.bg }]}>
                            <Text style={[styles.badgeText, { color: tone.fg }]}>
                              {doseStatusLabel(slot.status)}
                            </Text>
                          </View>
                          {slot.admin?.actualDose ? (
                            <Text style={styles.slotMeta}>Dose: {slot.admin.actualDose}</Text>
                          ) : null}
                          {slot.admin?.administeredAt &&
                          (slot.status === "given" ||
                            slot.status === "late" ||
                            slot.status === "different") ? (
                            <Text style={styles.slotMeta}>
                              Registrada às{" "}
                              {new Date(slot.admin.administeredAt).toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Text>
                          ) : null}
                        </View>
                        {canRegister ? (
                          <Pressable
                            style={({ pressed }) => [
                              styles.registerBtn,
                              slot.status === "overdue" && styles.registerBtnLate,
                              pressed && { opacity: 0.88 },
                            ]}
                            onPress={() =>
                              router.push({
                                pathname: "/(app)/medication-admin",
                                params: {
                                  medicationId: med.id,
                                  ...(slot.timeId ? { medicationTimeId: slot.timeId } : {}),
                                  date: today,
                                },
                              })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Registrar dose das ${slot.timeLabel}`}
                          >
                            {slot.status === "overdue" ? (
                              <AlertCircle size={14} color={colors.onDanger} />
                            ) : null}
                            <Text
                              style={[
                                styles.registerBtnText,
                                slot.status === "overdue" && styles.registerBtnTextLate,
                              ]}
                            >
                              Registrar
                            </Text>
                          </Pressable>
                        ) : slot.admin ? (
                          <Pressable
                            style={({ pressed }) => [
                              styles.editBtn,
                              pressed && { opacity: 0.88 },
                            ]}
                            onPress={() =>
                              router.push({
                                pathname: "/(app)/medication-admin",
                                params: {
                                  administrationId: slot.admin!.id,
                                  date: today,
                                  medicationId: med.id,
                                  ...(slot.timeId ? { medicationTimeId: slot.timeId } : {}),
                                },
                              })
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Corrigir dose das ${slot.timeLabel}`}
                          >
                            <Text style={styles.editBtnText}>Corrigir</Text>
                          </Pressable>
                        ) : (
                          <CheckCircle2 size={20} color={colors.success} />
                        )}
                      </View>
                    );
                  })}
                </View>
              </Card>
            );
          })
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

function statusTone(status: DayDoseStatus, c: ThemeColors) {
  switch (status) {
    case "given":
      return { bg: c.successSoft, fg: c.success };
    case "different":
    case "late":
      return { bg: c.warningSoft, fg: c.warning };
    case "skipped":
    case "overdue":
      return { bg: c.dangerSoft, fg: c.danger };
    default:
      return { bg: c.soft, fg: c.muted };
  }
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    scroll: {
      paddingHorizontal: space.lg,
      paddingTop: space.sm,
      paddingBottom: 40,
      gap: space.md,
    },
    medCard: { gap: 12 },
    medHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
    pillChip: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft ?? c.soft,
    },
    medName: { fontSize: 17, fontWeight: "700", color: c.textStrong },
    medDose: { fontSize: 13, color: c.muted, fontWeight: "600" },
    nextRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    nextText: { flex: 1, fontSize: 13, fontWeight: "600", color: c.text },
    summary: { fontSize: 12, color: c.muted },
    slotList: { gap: 8 },
    slotRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.soft,
    },
    slotLeft: { flex: 1, gap: 4 },
    slotTime: { fontSize: 16, fontWeight: "700", color: c.textStrong },
    slotMeta: { fontSize: 11, color: c.muted },
    badge: {
      alignSelf: "flex-start",
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    badgeText: { fontSize: 11, fontWeight: "700" },
    registerBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.primary,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 999,
    },
    registerBtnLate: { backgroundColor: c.danger },
    registerBtnText: { color: c.onPrimary, fontSize: 13, fontWeight: "700" },
    registerBtnTextLate: { color: c.onDanger },
    editBtn: {
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 999,
    },
    editBtnText: { color: c.textStrong, fontSize: 13, fontWeight: "700" },
    editPlanLink: { color: c.primary, fontSize: 12, fontWeight: "700" },
  });
}
