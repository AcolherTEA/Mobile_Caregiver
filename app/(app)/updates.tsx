import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import { SectionList, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import { MAX_PAGE_SIZE, pageContent } from "../../src/api/pagination";
import {
  friendlyUpdateType,
  listCaregiverUpdates,
  markCaregiverUpdatesReadBatch,
  type CaregiverUpdate,
} from "../../src/api/updates";
import { PageSkeleton } from "../../src/components/Skeleton";
import { UnreadDot } from "../../src/components/UnreadDot";
import { Card, ErrorText, Muted, PageHeading } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

type ChildSection = {
  patientId: string;
  title: string;
  data: CaregiverUpdate[];
};

export default function UpdatesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ patientId?: string }>();
  const patientId = typeof params.patientId === "string" ? params.patientId : undefined;

  const query = useQuery({
    queryKey: ["caregiver-updates", patientId ?? "all"],
    queryFn: () =>
      listCaregiverUpdates({
        size: MAX_PAGE_SIZE,
        patientId,
      }),
  });

  const markSeen = useMutation({
    mutationFn: () =>
      patientId
        ? markCaregiverUpdatesReadBatch({ patientId })
        : markCaregiverUpdatesReadBatch({ all: true }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["caregiver-updates"] });
      await queryClient.invalidateQueries({ queryKey: ["caregiver-updates-summary"] });
    },
  });

  const markSeenRef = useRef(markSeen.mutate);
  markSeenRef.current = markSeen.mutate;

  // Marca como vistas só ao sair da tela (voltar), para o ponto vermelho aparecer enquanto lê.
  useFocusEffect(
    useCallback(() => {
      return () => {
        markSeenRef.current();
      };
    }, [patientId]),
  );

  const sections = useMemo(() => {
    const rows = pageContent(query.data);
    const byChild = new Map<string, ChildSection>();
    for (const item of rows) {
      const key = item.patientId || "unknown";
      let section = byChild.get(key);
      if (!section) {
        section = {
          patientId: key,
          title: (item.patientName || "").trim() || "Criança",
          data: [],
        };
        byChild.set(key, section);
      }
      section.data.push(item);
    }
    return Array.from(byChild.values()).sort((a, b) =>
      a.title.localeCompare(b.title, "pt-BR"),
    );
  }, [query.data]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <PageHeading title="Atualizações" onBack={() => router.back()} />
      <ErrorText>{query.error ? authErrorMessage(query.error) : null}</ErrorText>

      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={<Muted>Nenhuma atualização por aqui ainda.</Muted>}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionTitle}>{section.title}</Text>
          )}
          renderItem={({ item }) => (
            <View style={styles.itemWrap}>
              <Card style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.kind}>{friendlyUpdateType(item.type)}</Text>
                  <UnreadDot visible={item.unread} style={styles.unreadDot} />
                </View>
                <Text style={styles.title}>{item.title}</Text>
                {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
                <Text style={styles.meta}>{formatWhen(item.createdAt)}</Text>
              </Card>
            </View>
          )}
          SectionSeparatorComponent={() => <View style={styles.sectionGap} />}
        />
      )}
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    list: { paddingHorizontal: space.lg, paddingBottom: 40 },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "700",
      color: c.textStrong,
      marginTop: space.md,
      marginBottom: space.sm,
    },
    sectionGap: { height: space.sm },
    itemWrap: { marginBottom: space.sm },
    card: { gap: 6 },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    unreadDot: { flexShrink: 0 },
    kind: {
      flex: 1,
      fontSize: 11,
      fontWeight: "700",
      color: c.muted,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    title: { fontWeight: "700", color: c.text, fontSize: 15 },
    body: { fontSize: 13, color: c.textStrong, lineHeight: 19 },
    meta: { fontSize: 12, color: c.muted, marginTop: 2 },
  });
}
