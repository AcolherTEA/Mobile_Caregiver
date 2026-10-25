import { Tabs } from "expo-router";
import { ClipboardList, CalendarDays, Home, User } from "lucide-react-native";
import { View } from "react-native";

function TabIcon({
  Icon,
  color,
  focused,
}: {
  Icon: typeof Home;
  color: string;
  focused: boolean;
}) {
  const tint = typeof color === "string" ? color : "#784EFF";
  return (
    <View style={{ alignItems: "center", paddingTop: 4 }}>
      {focused ? (
        <View
          style={{
            position: "absolute",
            top: -6,
            width: 22,
            height: 2,
            borderRadius: 3,
            backgroundColor: "#875BFF",
          }}
        />
      ) : null}
      <Icon size={20} color={tint} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#784EFF",
        tabBarInactiveTintColor: "#86809C",
        tabBarLabelStyle: { fontSize: 9, marginBottom: 4 },
        tabBarStyle: {
          backgroundColor: "#FFFFFFEF",
          borderTopColor: "#EFEDF8",
          height: 63,
          paddingTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Início",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={Home} color={String(color)} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="daily"
        options={{
          title: "Registro",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={ClipboardList} color={String(color)} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "Histórico",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={CalendarDays} color={String(color)} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon Icon={User} color={String(color)} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}
