import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { DiaryField, UiExample } from "../api/types";
import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { FoodExampleCarousel } from "./FoodExampleCarousel";
import { Field, OptionSelect } from "./ui";

export type AnswerValue = {
  text?: string;
  boolValue?: boolean;
  numberValue?: number;
};

export type AnswerMap = Record<string, AnswerValue>;

type QuestionBlock = {
  code: string;
  prompt: string;
  required: boolean;
  uiExamples?: UiExample[] | null;
  fields: DiaryField[];
};

type Props = {
  questions: QuestionBlock[];
  answers: AnswerMap;
  onChange: (next: AnswerMap) => void;
  disabled?: boolean;
};

function likertRange(field: DiaryField): number[] {
  const min = field.likertMin ?? 1;
  const max = field.likertMax ?? 5;
  const out: number[] = [];
  for (let i = min; i <= max; i++) out.push(i);
  return out;
}

/** Escala 0–7 (dias na semana) → grade de chips como no mock de alimentação. */
function isDayCountScale(field: DiaryField) {
  return (
    field.fieldType === "LIKERT" &&
    field.likertMin === 0 &&
    field.likertMax === 7
  );
}

export function DynamicOutcomeForm({ questions, answers, onChange, disabled }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const setField = (code: string, value: AnswerValue) => {
    if (disabled) return;
    onChange({ ...answers, [code]: value });
  };

  const multiQuestion = questions.length > 1;

  return (
    <View style={styles.wrap}>
      {questions.map((q, qIndex) => (
        <View key={q.code}>
          {multiQuestion && qIndex > 0 ? (
            <View style={styles.divider} accessibilityElementsHidden>
              <View style={styles.dividerLine} />
              <View style={styles.dividerJewel}>
                <View style={styles.dividerDot} />
              </View>
              <View style={styles.dividerLine} />
            </View>
          ) : null}

          <View style={styles.questionBlock}>
            {multiQuestion ? (
              <View style={styles.badge}>
                <Text style={styles.questionIndex}>{qIndex + 1}</Text>
                <Text style={styles.badgeLabel}>de {questions.length}</Text>
              </View>
            ) : null}
            <Text style={styles.prompt}>
              {q.prompt}
              {q.required ? " *" : ""}
            </Text>

            {q.uiExamples?.length ? (
              <FoodExampleCarousel
                examples={q.uiExamples}
                accessibilityLabel={`Exemplos: ${q.uiExamples.map((e) => e.label).join(", ")}`}
              />
            ) : null}

            {q.fields.map((f) => (
              <View key={f.code} style={styles.fieldBlock}>
                {q.fields.length > 1 || f.label !== q.prompt || isDayCountScale(f) ? (
                  <Text style={styles.label}>
                    {f.label}
                    {f.required ? " *" : ""}
                  </Text>
                ) : null}

                {f.fieldType === "BOOLEAN" ? (
                  <OptionSelect
                    label=""
                    placeholder="Sim ou não…"
                    value={
                      answers[f.code]?.boolValue === true
                        ? "yes"
                        : answers[f.code]?.boolValue === false
                          ? "no"
                          : undefined
                    }
                    options={[
                      { value: "yes", label: "Sim" },
                      { value: "no", label: "Não" },
                    ]}
                    onChange={(v) => setField(f.code, { boolValue: v === "yes" })}
                    disabled={disabled}
                  />
                ) : null}

                {f.fieldType === "LIKERT" && isDayCountScale(f) ? (
                  <View style={styles.daysGrid}>
                    {likertRange(f).map((n) => {
                      const selected = answers[f.code]?.numberValue === n;
                      return (
                        <Pressable
                          key={n}
                          style={[styles.dayChip, selected && styles.dayChipOn]}
                          onPress={() => setField(f.code, { numberValue: n })}
                          disabled={disabled}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`${n} dias`}
                        >
                          <Text style={[styles.dayChipText, selected && styles.dayChipTextOn]}>
                            {n}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {f.fieldType === "LIKERT" && !isDayCountScale(f) ? (
                  <OptionSelect
                    label=""
                    placeholder={
                      f.likertMinLabel && f.likertMaxLabel
                        ? `${f.likertMinLabel} → ${f.likertMaxLabel}`
                        : "Escolher nota…"
                    }
                    value={
                      answers[f.code]?.numberValue != null
                        ? String(answers[f.code]!.numberValue)
                        : undefined
                    }
                    options={likertRange(f).map((n) => ({
                      value: String(n),
                      label: String(n),
                      hint:
                        n === (f.likertMin ?? 1)
                          ? f.likertMinLabel ?? undefined
                          : n === (f.likertMax ?? 5)
                            ? f.likertMaxLabel ?? undefined
                            : undefined,
                    }))}
                    onChange={(v) => setField(f.code, { numberValue: Number(v) })}
                    disabled={disabled}
                  />
                ) : null}

                {f.fieldType === "NUMBER" ? (
                  <Field
                    label=""
                    keyboardType="number-pad"
                    editable={!disabled}
                    value={answers[f.code]?.numberValue?.toString() ?? ""}
                    onChangeText={(text) =>
                      setField(f.code, {
                        numberValue: text === "" ? undefined : Number(text),
                      })
                    }
                  />
                ) : null}

                {f.fieldType === "TEXT" ||
                !["BOOLEAN", "LIKERT", "NUMBER"].includes(f.fieldType) ? (
                  <Field
                    label=""
                    editable={!disabled}
                    multiline
                    style={styles.textArea}
                    placeholder="Escreva aqui…"
                    value={answers[f.code]?.text ?? ""}
                    onChangeText={(text) => setField(f.code, { text })}
                  />
                ) : null}
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function answersToPayload(answers: AnswerMap) {
  return Object.entries(answers).map(([fieldCode, value]) => ({
    fieldCode,
    text: value.text ?? null,
    boolValue: value.boolValue ?? null,
    numberValue: value.numberValue ?? null,
  }));
}

export function answersFromCard(questions: Array<{ fields: DiaryField[] }>): AnswerMap {
  const next: AnswerMap = {};
  for (const q of questions) {
    for (const f of q.fields) {
      next[f.code] = {
        text: f.text ?? undefined,
        boolValue: f.boolValue ?? undefined,
        numberValue: f.numberValue ?? undefined,
      };
    }
  }
  return next;
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 8 },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginVertical: 18,
      paddingHorizontal: 4,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: c.line,
    },
    dividerJewel: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: c.primarySoft,
      borderWidth: 1.5,
      borderColor: c.inputBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    dividerDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: c.primary,
    },
    questionBlock: {
      gap: 14,
      backgroundColor: c.softBrand,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.line,
      padding: 16,
    },
    badge: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
      alignSelf: "flex-start",
      backgroundColor: c.card,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderWidth: 1,
      borderColor: c.inputBorder,
    },
    questionIndex: {
      fontSize: 13,
      fontWeight: "800",
      color: c.primary,
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: c.muted,
    },
    prompt: {
      fontSize: 20,
      fontWeight: "700",
      color: c.textStrong,
      letterSpacing: -0.35,
      lineHeight: 28,
    },
    fieldBlock: { gap: 8 },
    label: { fontSize: 13, fontWeight: "600", color: c.muted },
    daysGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    dayChip: {
      width: "11.5%",
      minWidth: 36,
      flexGrow: 1,
      height: 40,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      alignItems: "center",
      justifyContent: "center",
    },
    dayChipOn: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    dayChipText: {
      fontSize: 15,
      fontWeight: "700",
      color: c.textStrong,
    },
    dayChipTextOn: {
      color: c.onPrimary,
    },
    textArea: { minHeight: 96, textAlignVertical: "top", backgroundColor: c.card },
  });
}
