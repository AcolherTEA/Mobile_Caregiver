import { Tabs } from "expo-router";
import { ClipboardList, CalendarDays, Home, User } from "lucide-react-native";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../../src/theme/ThemeProvider";

function TabIcon({ Icon, color }: { Icon: typeof Home; color: string }) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", marginTop: 2 }}>
      <Icon size={22} color={color} strokeWidth={2.1} />
    </View>
  );
}

export default function TabsLayout() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  /** Espaço mínimo para o rótulo; no web o inset costuma ser 0. */
  const bottomPad = Math.max(insets.bottom, Platform.OS === "web" ? 12 : 8);
  /** Altura do conteúdo (ícone + label) + padding inferior. Sem altura fixa apertada. */
  const contentH = 52;
  const tabBarHeight = contentH + bottomPad;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: isDark ? colors.primaryDark : colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          lineHeight: 14,
          marginTop: 2,
          marginBottom: 0,
          overflow: "visible",
        },
        tabBarIconStyle: {
          marginTop: 0,
        },
        tabBarItemStyle: {
          paddingTop: 4,
          justifyContent: "center",
        },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBarBorder,
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingTop: 0,
          paddingBottom: bottomPad,
          overflow: "visible",
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Início",
          tabBarIcon: ({ color }) => <TabIcon Icon={Home} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="daily"
        options={{
          title: "Registro",
          tabBarIcon: ({ color }) => <TabIcon Icon={ClipboardList} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Histórico",
          tabBarIcon: ({ color }) => <TabIcon Icon={CalendarDays} color={String(color)} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) => <TabIcon Icon={User} color={String(color)} />,
        }}
      />
    </Tabs>
  );
}
