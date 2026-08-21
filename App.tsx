import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { getApiBaseUrl, getApiHealth } from "./src/lib/api";

export default function App() {
  const [healthMessage, setHealthMessage] = useState("Verificando API...");
  const [healthOk, setHealthOk] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getApiHealth()
      .then((health) => {
        if (cancelled) return;
        setHealthOk(health.status === "UP");
        setHealthMessage(`${health.service} · ${health.status}`);
      })
      .catch(() => {
        if (cancelled) return;
        setHealthOk(false);
        setHealthMessage("API indisponível");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Acolher TEA</Text>
      <Text style={styles.title}>Mobile Caregiver</Text>
      <Text style={styles.subtitle}>
        Base Expo pronta para consumir a mesma API do painel web.
      </Text>
      <Text style={styles.meta}>API: {getApiBaseUrl()}</Text>
      <Text style={[styles.meta, healthOk ? styles.ok : styles.error]}>
        Health: {healthMessage}
      </Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "flex-start",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 8,
  },
  eyebrow: {
    fontSize: 12,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: "#71717a",
  },
  title: {
    fontSize: 28,
    fontWeight: "600",
    color: "#18181b",
  },
  subtitle: {
    fontSize: 16,
    color: "#52525b",
    marginBottom: 8,
  },
  meta: {
    fontSize: 14,
    color: "#3f3f46",
  },
  ok: {
    color: "#047857",
  },
  error: {
    color: "#be123c",
  },
});
