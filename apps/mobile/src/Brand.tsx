import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { palette as c } from "../palette";

// Three offset trapezoids form an abstract ascending path.
const mark =
  "M26 8H94L84 36H39Z M6 36H39L30 64H16Z M30 64H81L70 92H39Z";

export function BrandMark({ size = 32 }: { size?: number }) {
  const color = c.accent;
  return (
    <Svg viewBox="0 0 100 100" width={size} height={size} accessible={false}>
      <Path fill={color} d={mark} />
    </Svg>
  );
}

// Keep the existing component API while all mobile identity placements use the mark alone.
export function Wordmark({ size = 32 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="AcadQuest">
      <BrandMark size={size} />
    </View>
  );
}
