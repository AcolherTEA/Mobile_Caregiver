import { Redirect, Stack } from "expo-router";

import { Loading } from "../../src/components/ui";
import { useAuthStore } from "../../src/stores/authStore";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AppLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);
  const { colors } = useTheme();

  if (!hydrated) return <Loading />;
  if (!session) return <Redirect href="/(auth)/welcome" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="children" />
      <Stack.Screen name="child-profile" />
      <Stack.Screen name="tracking" />
      <Stack.Screen name="reminders" />
      <Stack.Screen name="diary-fill" />
      <Stack.Screen name="complete-profile" />
      <Stack.Screen name="continuity" />
      <Stack.Screen name="adhoc" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="crisis" />
      <Stack.Screen name="crisis-register" />
      <Stack.Screen name="incident" />
      <Stack.Screen name="contacts" />
      <Stack.Screen name="guide" />
      <Stack.Screen name="my-week" />
      <Stack.Screen name="weekly" />
      <Stack.Screen name="ffq" />
      <Stack.Screen name="attach" />
      <Stack.Screen name="day" />
      <Stack.Screen name="medication-admin" />
      <Stack.Screen name="reminder-settings" />
      <Stack.Screen name="record" />
      <Stack.Screen name="notified" />
    </Stack>
  );
}
