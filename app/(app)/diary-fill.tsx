import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { Phone, Users } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { createCrisisAlert } from "../../src/api/careNetwork";
import {
  getDiaryBoard,
  getOutcomeByCode,
  listAdhocOutcomes,
  saveDiaryCycle,
} from "../../src/api/diary";
import type { DiaryCard, DiaryField } from "../../src/api/types";
import { ConfirmSaveModal } from "../../src/components/ConfirmSaveModal";
import { PageSkeleton } from "../../src/components/Skeleton";
import { useToast } from "../../src/components/Toast";
import {
  answersFromCard,
  answersToPayload,
  DynamicOutcomeForm,
  type AnswerMap,
} from "../../src/components/DynamicOutcomeForm";
import {
  Button,
  ErrorText,
  Field,
  Muted,
  PageHeading,
  SoftPanel,
} from "../../src/components/ui";
import { localDate } from "../../src/local/careData";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function dateBadgeParts(iso?: string) {
  const [y, m, d] = (iso || localDate()).split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "")
    .replace(/^./, (c) => c.toUpperCase());
  return { day: date.getDate(), weekday };
}

function friendlyStatus(status?: string, late?: boolean) {
  if (late) return "Em atraso — ainda dá para preencher";
  switch (status) {
    case "COMPLETE":
      return "Já preenchido — você pode revisar";
    case "PARTIAL":
      return "Falta responder algumas perguntas";
    default:
      return "Responda as perguntas abaixo";
  }
}

function mergeQuestions(
  fromCard: DiaryCard["questions"] | undefined,
  fromCatalog:
    | Array<{
        code: string;
        prompt: string;
        required: boolean;
        uiExamples?: DiaryCard["questions"][number]["uiExamples"];
        fields: Array<Omit<DiaryField, "text" | "boolValue" | "numberValue">>;
      }>
    | undefined,
): DiaryCard["questions"] {
  const catalogQs = fromCatalog ?? [];
  const cardQs = fromCard ?? [];
  if (!catalogQs.length) return cardQs;
  if (!cardQs.length) {
    return catalogQs.map((q) => ({
      ...q,
      uiExamples: q.uiExamples ?? null,
      fields: q.fields.map((f) => ({ ...f })),
    }));
  }
  const byCode = new Map(cardQs.map((q) => [q.code, q]));
  return catalogQs.map((cq) => {
    const existing = byCode.get(cq.code);
    const fieldByCode = new Map((existing?.fields ?? []).map((f) => [f.code, f]));
    return {
      code: cq.code,
      prompt: cq.prompt,
      required: cq.required,
      uiExamples: cq.uiExamples ?? existing?.uiExamples ?? null,
      fields: cq.fields.map((f) => {
        const prev = fieldByCode.get(f.code);
        return {
          ...f,
          text: prev?.text ?? null,
          boolValue: prev?.boolValue ?? null,
          numberValue: prev?.numberValue ?? null,
        };
      }),
    };
  });
}

function answersEqual(a: AnswerMap, b: AnswerMap) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) {
    const left = a[key] ?? {};
    const right = b[key] ?? {};
    if (
      (left.text ?? "") !== (right.text ?? "") ||
      left.boolValue !== right.boolValue ||
      left.numberValue !== right.numberValue
    ) {
      return false;
    }
  }
  return true;
}

type PendingLeave = { kind: "back" } | { kind: "repeat"; repeat: () => void };

export default function DiaryFillScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const { outcomeCode, adhoc, date: dateParam, patientId: patientParam } = useLocalSearchParams<{
    outcomeCode: string;
    adhoc?: string;
    date?: string;
    patientId?: string;
  }>();
  const isAdhoc = adhoc === "1";
  const selectedId = usePatientStore((s) => s.selectedPatientId);
  const setSelected = usePatientStore((s) => s.setSelectedPatientId);
  const patientId = (typeof patientParam === "string" ? patientParam : null) || selectedId;
  useEffect(() => {
    if (patientId && patientId !== selectedId) setSelected(patientId);
  }, [patientId, selectedId, setSelected]);
  const queryClient = useQueryClient();
  const navigation = useNavigation();
  const targetDate = typeof dateParam === "string" && dateParam ? dateParam : undefined;

  const toast = useToast();
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [baseline, setBaseline] = useState<AnswerMap>({});
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveGuard, setLeaveGuard] = useState(true);
  const [notifyNetwork, setNotifyNetwork] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const pendingLeave = useRef<PendingLeave | null>(null);

  const isCrisis = outcomeCode === "CRISIS";
  const dirty = useMemo(() => !answersEqual(answers, baseline), [answers, baseline]);

  const diaryQuery = useQuery({
    queryKey: ["diary", patientId, targetDate ?? "today"],
    queryFn: () => getDiaryBoard(patientId!, targetDate),
    enabled: !!patientId && !isAdhoc,
  });
  const adhocQuery = useQuery({
    queryKey: ["adhoc", patientId],
    queryFn: () => listAdhocOutcomes(patientId!),
    enabled: !!patientId && isAdhoc,
  });
  const catalogQuery = useQuery({
    queryKey: ["outcome", outcomeCode],
    queryFn: () => getOutcomeByCode(outcomeCode!),
    enabled: !!outcomeCode,
  });

  const card: DiaryCard | null = useMemo(() => {
    if (isAdhoc) {
      const item = (adhocQuery.data ?? []).find((i) => i.outcomeCode === outcomeCode);
      const catalog = catalogQuery.data;
      const questions = mergeQuestions(item?.questions, catalog?.questions);
      if (!questions.length && !item && !catalog) return null;
      return {
        outcomeCode: item?.outcomeCode ?? catalog?.code ?? outcomeCode!,
        outcomeName: item?.outcomeName ?? catalog?.name ?? outcomeCode!,
        cadence: "ADHOC" as const,
        fillStatus: "PENDING" as const,
        late: false,
        editable: true,
        cycleId: null,
        questions,
      };
    }
    const board = (diaryQuery.data?.items ?? []).find((i) => i.outcomeCode === outcomeCode);
    const catalog = catalogQuery.data;
    if (!board && !catalog) return null;
    return {
      outcomeCode: board?.outcomeCode ?? catalog!.code,
      outcomeName: board?.outcomeName ?? catalog!.name,
      cadence: board?.cadence ?? catalog!.defaultCadence,
      fillStatus: board?.fillStatus ?? "PENDING",
      late: board?.late ?? false,
      editable: board?.editable ?? true,
      cycleId: board?.cycleId,
      questions: mergeQuestions(board?.questions, catalog?.questions),
    };
  }, [isAdhoc, adhocQuery.data, catalogQuery.data, diaryQuery.data, outcomeCode]);

  useEffect(() => {
    if (!card) return;
    const initial = answersFromCard(card.questions);
    setAnswers(initial);
    setBaseline(initial);
  }, [card]);

  const shouldBlockLeave = dirty && !!card?.editable && leaveGuard;

  const finishLeave = useCallback(() => {
    setLeaveGuard(false);
    setLeaveOpen(false);
    const pending = pendingLeave.current;
    pendingLeave.current = null;
    queueMicrotask(() => {
      if (pending?.kind === "repeat") {
        pending.repeat();
        return;
      }
      if (navigation.canGoBack()) {
        router.back();
      } else {
        router.replace("/(app)/(tabs)/daily");
      }
    });
  }, [navigation]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!patientId || !card) throw new Error("Dados incompletos");
      const board = await saveDiaryCycle(patientId, {
        outcomeCode: card.outcomeCode,
        date: targetDate ?? (isAdhoc ? undefined : diaryQuery.data?.date),
        cycleId: isAdhoc ? null : card.cycleId,
        answers: answersToPayload(answers),
      });
      if (isCrisis && notifyNetwork) {
        const savedCycleId =
          board.items.find((i) => i.outcomeCode === card.outcomeCode)?.cycleId ??
          card.cycleId ??
          null;
        await createCrisisAlert(patientId, {
          message:
            alertMessage.trim() ||
            "Crise registrada pelo cuidador — a rede foi avisada junto com o registro.",
          notifyContacts: true,
          diaryCycleId: savedCycleId,
        });
      }
      return board;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["diary", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary-calendar", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["diary-history", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["adhoc", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["continuity", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["week-summary", patientId] });
      setBaseline(answers);
      toast.success("Registro salvo.");
      if (!pendingLeave.current) {
        pendingLeave.current = { kind: "back" };
      }
      if (isCrisis && notifyNetwork) {
        setLeaveGuard(false);
        setLeaveOpen(false);
        router.replace({
          pathname: "/(app)/notified",
          params: { count: "1" },
        });
        return;
      }
      finishLeave();
    },
    onError: (err) => {
      toast.error(authErrorMessage(err));
      setLeaveOpen(false);
    },
  });

  usePreventRemove(shouldBlockLeave, ({ repeat }) => {
    pendingLeave.current = { kind: "repeat", repeat };
    setLeaveOpen(true);
  });

  const onBack = () => {
    if (shouldBlockLeave) {
      pendingLeave.current = { kind: "back" };
      setLeaveOpen(true);
      return;
    }
    pendingLeave.current = { kind: "back" };
    finishLeave();
  };

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe}>
        <Muted>Sem paciente.</Muted>
      </SafeAreaView>
    );
  }
  if (diaryQuery.isLoading || adhocQuery.isLoading || catalogQuery.isLoading) {
    return (
      <PageSkeleton variant="diary" title="Registrar" onBack={() => router.back()} />
    );
  }
  if (!card || !card.questions.length) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Registrar" onBack={() => router.back()} />
        <ErrorText>Não encontramos as perguntas deste registro.</ErrorText>
      </SafeAreaView>
    );
  }

  const dateBadge = dateBadgeParts(targetDate ?? diaryQuery.data?.date);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.body}>
        <ScrollView
          contentContainerStyle={styles.screen}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
        >
          <PageHeading
            title={card.outcomeName}
            subtitle={
              isCrisis
                ? "Registre o que aconteceu. Se quiser, avise a rede abaixo."
                : isAdhoc
                  ? "Quando quiser — pode registrar mais de uma vez"
                  : friendlyStatus(card.fillStatus, card.late)
            }
            onBack={onBack}
            right={
              <View
                style={styles.dateBadge}
                accessibilityLabel={`${dateBadge.weekday} ${dateBadge.day}`}
              >
                <Text style={styles.dateWeekday}>{dateBadge.weekday}</Text>
                <Text style={styles.dateDay}>{dateBadge.day}</Text>
              </View>
            }
          />
          {!card.editable ? <Muted>Neste momento este registro não pode ser editado.</Muted> : null}

          <DynamicOutcomeForm
            questions={card.questions}
            answers={answers}
            onChange={setAnswers}
            disabled={!card.editable}
          />

          {isCrisis && card.editable ? (
            <SoftPanel style={styles.crisisPanel}>
              <Text style={styles.crisisTitle}>Avisar a rede de cuidado?</Text>
              <Text style={styles.crisisSub}>
                Opcional. Envia e-mail/SMS/push aos contatos marcados para crise, junto com este
                registro.
              </Text>
              <Pressable
                style={[styles.toggleRow, notifyNetwork && styles.toggleRowOn]}
                onPress={() => setNotifyNetwork((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: notifyNetwork }}
              >
                <View style={[styles.checkbox, notifyNetwork && styles.checkboxOn]}>
                  {notifyNetwork ? <Text style={styles.checkboxMark}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleTitle}>Disparar alerta de crise ao salvar</Text>
                  <Text style={styles.toggleHint}>Usa a rede cadastrada desta criança</Text>
                </View>
                <Users size={18} color={notifyNetwork ? colors.red : colors.muted} />
              </Pressable>
              {notifyNetwork ? (
                <Field
                  label="Mensagem para a rede (opcional)"
                  value={alertMessage}
                  onChangeText={setAlertMessage}
                  placeholder="Onde está, o que precisa…"
                />
              ) : null}
              <View style={styles.crisisActions}>
                <Button tone="red" secondary onPress={() => Linking.openURL("tel:192")}>
                  <Phone size={16} color={colors.red} />
                  <Text style={styles.samuText}>Ligar 192 (SAMU)</Text>
                </Button>
                <Button
                  label="Gerenciar contatos"
                  secondary
                  onPress={() =>
                    router.push({ pathname: "/(app)/contacts", params: { context: "crise" } })
                  }
                />
              </View>
            </SoftPanel>
          ) : null}
        </ScrollView>

        <View style={styles.stickyFooter}>
          <Button
            label={
              saveMutation.isPending
                ? "Salvando…"
                : isCrisis && notifyNetwork
                  ? "Salvar e avisar a rede"
                  : "Salvar"
            }
            tone={isCrisis && notifyNetwork ? "red" : undefined}
            onPress={() => {
              pendingLeave.current = { kind: "back" };
              saveMutation.mutate();
            }}
            disabled={!card.editable || saveMutation.isPending}
          />
        </View>
      </View>

      <ConfirmSaveModal
        visible={leaveOpen}
        saving={saveMutation.isPending}
        onSave={() => saveMutation.mutate()}
        onDiscard={finishLeave}
        onCancel={() => {
          pendingLeave.current = null;
          setLeaveGuard(true);
          setLeaveOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  body: { flex: 1 },
  screen: {
    paddingHorizontal: space.lg,
    paddingTop: space.screenTop,
    paddingBottom: 24,
    gap: space.lg,
  },
  stickyFooter: {
    paddingHorizontal: space.lg,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: c.tabBarBorder,
    backgroundColor: c.tabBar,
  },
  crisisPanel: { gap: 12, marginTop: 4 },
  crisisTitle: { fontSize: 15, fontWeight: "700", color: c.textStrong },
  crisisSub: { fontSize: 12, color: c.muted, lineHeight: 17 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.softBrand,
  },
  toggleRowOn: { borderColor: c.red, backgroundColor: c.redSoft },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: c.inputBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.card,
  },
  checkboxOn: { borderColor: c.red, backgroundColor: c.red },
  checkboxMark: { color: c.card, fontSize: 13, fontWeight: "700" },
  toggleTitle: { fontSize: 13, fontWeight: "700", color: c.textStrong },
  toggleHint: { fontSize: 11, color: c.muted, marginTop: 2 },
  crisisActions: { gap: 8 },
  samuText: { marginLeft: 8, color: c.red, fontWeight: "700", fontSize: 13 },
  dateBadge: { alignItems: "center", minWidth: 52 },
  dateWeekday: {
    fontSize: 11,
    fontWeight: "700",
    color: c.primaryDark,
    textTransform: "capitalize",
    letterSpacing: 0.2,
  },
  dateDay: {
    fontSize: 36,
    fontWeight: "800",
    color: c.primary,
    letterSpacing: -1.2,
    lineHeight: 38,
    marginTop: 1,
  },
});
}

