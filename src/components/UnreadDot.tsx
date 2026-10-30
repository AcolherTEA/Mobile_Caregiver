import { StyleSheet, View } from "react-native";

import { useTheme } from "../theme/ThemeProvider";

/** Bolinha vermelha de não lido (sem número). */
export function UnreadDot({
  visible,
  size = 9,
  style,
}: {
  visible: boolean;
  size?: number;
  style?: object;
}) {
  const { colors } = useTheme();
  if (!visible) return null;
  return (
    <View
      accessibilityLabel="Novas atualizações"
      style={[
        styles.dot,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.danger,
          borderColor: colors.surfaceRaised,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  dot: {
    borderWidth: 1.5,
  },
});
