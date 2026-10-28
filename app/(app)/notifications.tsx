import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { listNotifications } from "../../src/api/notificationsApi";
import type { NotificationItem } from "../../src/api/types";
import { Card, Loading, Muted } from "../../src/components/ui";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

function parsePayload(raw: NotificationItem["payload"]): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function displayFor(item: NotificationItem) {
  const payload = parsePayload(item.payload);
  const title =
    (typeof payload.title === "string" && payload.title) ||
    (typeof payload.subject === "string" && payload.subject) ||
    friendlyType(item.type);
  const body = typeof payload.body === "string" ? payload.body : null;
  const patientName =
    typeof payload.patientName === "string" ? payload.patientName : null;
  const time =
    typeof payload.time === "string"
      ? payload.time
      : item.createdAt
        ? new Date(item.createdAt).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : null;
  const when = item.createdAt
    ? new Date(item.createdAt).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  return { title, body, patientName, time, when };
}

function friendlyType(type: string) {
  switch (type) {
    case "MEDICATION_DUE":
      return "Medicação";
    case "MEDICATION_DUE_SOON":
      return "Medicação em breve";
    case "DIARY_DUE":
      return "Diário";
    case "CARE_REMINDER_DUE":
      return "Lembrete de cuidado";
    case "CONSULTATION_DUE":
      return "Consulta médica";
    case "CRISIS_ALERT":
      return "Crise";
    default:
      return type.replaceAll("_", " ");
  }
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: listNotifications,
  });

  if (query.isLoading) return <Loading />;

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.screen}
      data={query.data ?? []}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Muted>Nenhum alerta por aqui ainda.</Muted>}
      renderItem={({ item }) => {
        const view = displayFor(item);
        return (
          <Card style={styles.card}>
            <Text style={styles.name}>{view.title}</Text>
            {view.body ? <Text style={styles.body}>{view.body}</Text> : null}
            <Text style={styles.meta}>
              {[view.patientName, view.time ? `Horário ${view.time}` : null, view.when]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </Card>
        );
      }}
      ListFooterComponent={<View style={{ height: 24 }} />}
    />
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: { padding: space.lg, gap: space.sm },
    card: { gap: 6 },
    name: { fontWeight: "700", color: c.text, fontSize: 15 },
    body: { fontSize: 13, color: c.textStrong, lineHeight: 19 },
    meta: { fontSize: 12, color: c.muted, marginTop: 2 },
  });
}
