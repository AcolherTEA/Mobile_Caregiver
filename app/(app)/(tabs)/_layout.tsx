import { Tabs } from "expo-router";
import { ClipboardList, CalendarDays, Home, User } from "lucide-react-native";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../../src/theme/ThemeProvider";

function TabIcon({
  Icon,
  color,
  focused,
  activeColor,
}: {
  Icon: typeof Home;
  color: string;
  focused: boolean;
  activeColor: string;
}) {
  return (
    <View style={{ alignItems: "center", justifyContent: "center", marginTop: 2 }}>
      {focused ? (
        <View
          style={{
            width: 20,
            height: 3,
            borderRadius: 2,
            backgroundColor: activeColor,
            marginBottom: 4,
          }}
        />
      ) : (
        <View style={{ height: 7 }} />
      )}
      <Icon size={22} color={color} strokeWidth={2.1} />
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  /** Espaço mínimo para o rótulo; no web o inset costuma ser 0. */
  const bottomPad = Math.max(insets.bottom, Platform.OS === "web" ? 12 : 8);
  /** Altura do conteúdo (ícone + label) + padding inferior. Sem altura fixa apertada. */
  const contentH = 56;
  const tabBarHeight = contentH + bottomPad;
  const active = colors.primary;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: active,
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
          backgroundColor: colors.surfaceRaised,
          borderTopColor: colors.line,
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
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={Home} color={String(color)} focused={focused} activeColor={active} />
          ),
        }}
      />
      <Tabs.Screen
        name="daily"
        options={{
          title: "Registro",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={ClipboardList}
              color={String(color)}
              focused={focused}
              activeColor={active}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Histórico",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={CalendarDays}
              color={String(color)}
              focused={focused}
              activeColor={active}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={User} color={String(color)} focused={focused} activeColor={active} />
          ),
        }}
      />
    </Tabs>
  );
}
