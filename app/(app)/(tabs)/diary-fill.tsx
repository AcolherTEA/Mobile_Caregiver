import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import {
  getDiaryBoard,
  getOutcomeByCode,
  listAdhocOutcomes,
  saveDiaryCycle,
} from "../../../src/api/diary";
import type { DiaryCard, DiaryField } from "../../../src/api/types";
import { ConfirmSaveModal } from "../../../src/components/ConfirmSaveModal";
import {
  answersFromCard,
  answersToPayload,
  DynamicOutcomeForm,
  type AnswerMap,
} from "../../../src/components/DynamicOutcomeForm";
import { Button, ErrorText, Loading, Muted, PageHeading } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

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

type PendingLeave =
  | { kind: "back" }
  | { kind: "repeat"; repeat: () => void }
  | { kind: "tab"; name: string };

export default function DiaryFillScreen() {
  const { outcomeCode, adhoc } = useLocalSearchParams<{ outcomeCode: string; adhoc?: string }>();
  const isAdhoc = adhoc === "1";
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();
  const navigation = useNavigation();

  const [answers, setAnswers] = useState<AnswerMap>({});
  const [baseline, setBaseline] = useState<AnswerMap>({});
  const [error, setError] = useState<string | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveGuard, setLeaveGuard] = useState(true);
  const pendingLeave = useRef<PendingLeave | null>(null);

  const dirty = useMemo(() => !answersEqual(answers, baseline), [answers, baseline]);

  const diaryQuery = useQuery({
    queryKey: ["diary", patientId],
    queryFn: () => getDiaryBoard(patientId!),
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
      if (pending?.kind === "tab") {
        navigation.navigate(pending.name as never);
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
      return saveDiaryCycle(patientId, {
        outcomeCode: card.outcomeCode,
        date: isAdhoc ? undefined : diaryQuery.data?.date,
        cycleId: card.cycleId,
        answers: answersToPayload(answers),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["diary", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["adhoc", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["continuity", patientId] });
      await queryClient.invalidateQueries({ queryKey: ["week-summary", patientId] });
      setBaseline(answers);
      if (!pendingLeave.current) {
        pendingLeave.current = { kind: "back" };
      }
      finishLeave();
    },
    onError: (err) => {
      setError(authErrorMessage(err));
      setLeaveOpen(false);
    },
  });

  usePreventRemove(shouldBlockLeave, ({ repeat }) => {
    pendingLeave.current = { kind: "repeat", repeat };
    setLeaveOpen(true);
  });

  useEffect(() => {
    const parent = navigation.getParent();
    if (!parent) return;
    const unsub = parent.addListener(
      "tabPress" as never,
      ((e: { preventDefault: () => void; target?: string }) => {
        if (!shouldBlockLeave) return;
        e.preventDefault();
        const state = parent.getState() as {
          routes: Array<{ key: string; name: string }>;
        };
        const route = state.routes.find((r) => r.key === e.target);
        pendingLeave.current = { kind: "tab", name: route?.name ?? "daily" };
        setLeaveOpen(true);
      }) as never,
    );
    return unsub;
  }, [navigation, shouldBlockLeave]);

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
    return <Loading />;
  }
  if (!card || !card.questions.length) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Registrar" onBack={() => router.back()} />
        <ErrorText>Não encontramos as perguntas deste registro.</ErrorText>
      </SafeAreaView>
    );
  }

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
              isAdhoc
                ? "Quando quiser — pode registrar mais de uma vez"
                : friendlyStatus(card.fillStatus, card.late)
            }
            onBack={onBack}
          />
          {!card.editable ? <Muted>Neste momento este registro não pode ser editado.</Muted> : null}
          <ErrorText>{error}</ErrorText>

          <DynamicOutcomeForm
            questions={card.questions}
            answers={answers}
            onChange={setAnswers}
            disabled={!card.editable}
          />
        </ScrollView>

        <View style={styles.stickyFooter}>
          <Button
            label={saveMutation.isPending ? "Salvando…" : "Salvar"}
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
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
    borderTopColor: "#EFEDF8",
    backgroundColor: "#FFFFFFF2",
  },
});
