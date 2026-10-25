import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, PageHeading, SoftPanel } from "../../../src/components/ui";
import { entriesKey, localDate, readLocal, typeTone, type CareEntry } from "../../../src/local/careData";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, softTone, space } from "../../../src/theme";

export default function DayScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const [entries, setEntries] = useState<CareEntry[]>([]);
  const today = localDate();

  useEffect(() => {
    if (!patientId) return;
    readLocal<CareEntry[]>(entriesKey(patientId), []).then((all) =>
      setEntries(all.filter((e) => (e.date ?? today) === today)),
    );
  }, [patientId, today]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading title="Resumo do dia" subtitle={today} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 40 }}>
        {!entries.length ? (
          <SoftPanel>
            <Text style={styles.empty}>Nenhum registro local hoje ainda.</Text>
          </SoftPanel>
        ) : (
          entries.map((e) => {
            const tone = softTone[typeTone[e.type] ?? "purple"];
            return (
              <View key={e.id} style={[styles.card, { borderColor: tone.bg }]}>
                <View style={[styles.head, { backgroundColor: tone.bg }]}>
                  <Text style={[styles.headText, { color: tone.fg }]}>
                    {e.type} · {e.time}
                  </Text>
                </View>
                <Text style={styles.detail}>{e.detail}</Text>
                {e.note ? <Text style={styles.note}>{e.note}</Text> : null}
              </View>
            );
          })
        )}
        <Button label="Novo registro" onPress={() => router.push("/(app)/(tabs)/daily")} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.lg, paddingTop: space.sm },
  empty: { fontSize: 11, color: colors.muted },
  card: { borderWidth: 1, borderRadius: 17, overflow: "hidden", backgroundColor: "#fff" },
  head: { padding: 13 },
  headText: { fontSize: 11, fontWeight: "700" },
  detail: { padding: 13, fontSize: 11, color: "#342940" },
  note: {
    margin: 13,
    marginTop: 0,
    padding: 12,
    backgroundColor: "#FAF9FC",
    borderRadius: 12,
    fontSize: 10,
    color: colors.muted,
  },
});
