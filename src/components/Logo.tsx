import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { View } from "react-native";

export function Logo({ large = false, size }: { large?: boolean; size?: number }) {
  const dim = size ?? (large ? 114 : 43);
  return (
    <View style={{ width: dim, height: dim }} accessibilityLabel="Acolher-TEA">
      <Svg viewBox="0 0 90 90" width={dim} height={dim} fill="none">
        <Defs>
          <LinearGradient id="logoGrad" x1="25" y1="18" x2="62" y2="49" gradientUnits="userSpaceOnUse">
            <Stop stopColor="#8653eb" />
            <Stop offset="0.5" stopColor="#ff687e" />
            <Stop offset="1" stopColor="#ffb823" />
          </LinearGradient>
        </Defs>
        <Path
          d="M15 48a30 30 0 0 0 60 0"
          stroke="#10b5a4"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <Circle cx="15" cy="46" r="4" fill="#10b5a4" />
        <Circle cx="75" cy="46" r="4" fill="#10b5a4" />
        <Path
          d="M33 48c-5 0-5-7-1-8 5-1 4-9-1-9-6 0-6-9 0-10h7c-1-9 12-9 12 0h4c4 0 6 3 6 7v15c0 3-2 5-5 5H33Z"
          fill="url(#logoGrad)"
        />
      </Svg>
    </View>
  );
}
