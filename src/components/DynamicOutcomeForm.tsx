import { Pressable, StyleSheet, Text, View } from "react-native";

import type { DiaryField } from "../api/types";
import { colors, space } from "../theme";
import { Chip, Field } from "./ui";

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

export function DynamicOutcomeForm({ questions, answers, onChange, disabled }: Props) {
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

            {q.fields.map((f) => (
              <View key={f.code} style={styles.fieldBlock}>
                {q.fields.length > 1 || f.label !== q.prompt ? (
                  <Text style={styles.label}>
                    {f.label}
                    {f.required ? " *" : ""}
                  </Text>
                ) : null}

                {f.fieldType === "BOOLEAN" ? (
                  <View style={styles.row}>
                    <Chip
                      label="Sim"
                      selected={answers[f.code]?.boolValue === true}
                      onPress={() => setField(f.code, { boolValue: true })}
                    />
                    <Chip
                      label="Não"
                      selected={answers[f.code]?.boolValue === false}
                      onPress={() => setField(f.code, { boolValue: false })}
                    />
                  </View>
                ) : null}

                {f.fieldType === "LIKERT" ? (
                  <View style={styles.likertWrap}>
                    <View style={styles.likertLabels}>
                      <Text style={styles.likertHint}>
                        {f.likertMinLabel ?? String(f.likertMin ?? 1)}
                      </Text>
                      <Text style={styles.likertHint}>
                        {f.likertMaxLabel ?? String(f.likertMax ?? 5)}
                      </Text>
                    </View>
                    <View style={styles.row}>
                      {likertRange(f).map((n) => {
                        const on = answers[f.code]?.numberValue === n;
                        return (
                          <Pressable
                            key={n}
                            style={[styles.likertBtn, on && styles.likertOn]}
                            onPress={() => setField(f.code, { numberValue: n })}
                            disabled={disabled}
                          >
                            <Text style={[styles.likertText, on && styles.likertTextOn]}>{n}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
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

const styles = StyleSheet.create({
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
    backgroundColor: "#E4DAFF",
  },
  dividerJewel: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: "#C9B8F5",
    alignItems: "center",
    justifyContent: "center",
  },
  dividerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  questionBlock: {
    gap: 14,
    backgroundColor: "#FAF8FF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EDE6FF",
    padding: 16,
  },
  badge: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#D9CBF8",
  },
  questionIndex: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.primary,
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#8B7FA8",
  },
  prompt: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textStrong,
    letterSpacing: -0.35,
    lineHeight: 28,
  },
  fieldBlock: { gap: 8 },
  label: { fontSize: 13, fontWeight: "600", color: "#6F688E" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  likertWrap: { gap: 8 },
  likertLabels: { flexDirection: "row", justifyContent: "space-between" },
  likertHint: { fontSize: 11, color: colors.muted },
  likertBtn: {
    minWidth: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  likertOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  likertText: { fontWeight: "700", fontSize: 16, color: colors.primary },
  likertTextOn: { color: "#fff" },
  textArea: { minHeight: 96, textAlignVertical: "top", backgroundColor: "#fff" },
});
