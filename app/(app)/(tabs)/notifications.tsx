import { useQuery } from "@tanstack/react-query";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { listNotifications } from "../../../src/api/notificationsApi";
import { Card, Loading, Muted } from "../../../src/components/ui";
import { colors, space } from "../../../src/theme";

export default function NotificationsScreen() {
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
      ListEmptyComponent={<Muted>Nenhuma notificação na inbox.</Muted>}
      renderItem={({ item }) => (
        <Card>
          <Text style={styles.name}>{item.type}</Text>
          <Text style={styles.meta}>
            {item.channel} · {item.status}
          </Text>
          <Text style={styles.meta}>{new Date(item.createdAt).toLocaleString("pt-BR")}</Text>
        </Card>
      )}
      ListFooterComponent={<View style={{ height: 24 }} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg, gap: space.sm },
  name: { fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 4 },
});
