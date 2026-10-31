import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BiometricLockGate } from "../src/components/BiometricLockGate";
import { ToastProvider } from "../src/components/Toast";
import {
  attachNotificationResponseListener,
  startReminderSyncOnAppState,
} from "../src/lib/notifications";
import { useAuthStore } from "../src/stores/authStore";
import { useBiometricStore } from "../src/stores/biometricStore";
import {
  applyNunitoOnWeb,
  installNunitoDefaults,
  nunito,
  useNunitoFonts,
} from "../src/theme/nunito";
import { ThemeProvider, useTheme } from "../src/theme/ThemeProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 15_000 },
  },
});

function RootNavigation() {
  const { colors, isDark } = useTheme();
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const session = useAuthStore((s) => s.session);
  const setBioHydrated = useBiometricStore((s) => s.setHydrated);

  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
    }
    return unsub;
  }, [setHydrated]);

  useEffect(() => {
    const unsub = useBiometricStore.persist.onFinishHydration(() => setBioHydrated(true));
    if (useBiometricStore.persist.hasHydrated()) {
      setBioHydrated(true);
    }
    return unsub;
  }, [setBioHydrated]);

  useEffect(() => {
    if (!session) return;
    let cleanupListener: (() => void) | undefined;
    const stopSync = startReminderSyncOnAppState();
    attachNotificationResponseListener().then((fn) => {
      cleanupListener = fn;
    });
    return () => {
      cleanupListener?.();
      stopSync();
    };
  }, [session]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <BiometricLockGate>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.primaryDark,
            headerTitleStyle: {
              color: colors.text,
              fontWeight: "700",
              fontFamily: nunito.bold,
            },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(app)" options={{ headerShown: false }} />
        </Stack>
      </BiometricLockGate>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useNunitoFonts();

  if (fontsLoaded || fontError) {
    installNunitoDefaults();
    applyNunitoOnWeb();
  }

  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F4F8FA" }}>
        <ActivityIndicator color="#05606E" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, width: "100%", height: "100%" }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <RootNavigation />
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
