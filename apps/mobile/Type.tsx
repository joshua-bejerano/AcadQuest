import { Text as NativeText, StyleSheet, type TextProps } from "react-native";
import { palette } from "./palette";
export function Text({ style, ...props }: TextProps) {
  const { fontWeight, fontFamily } = StyleSheet.flatten(style) || {};
  const weight = fontWeight === "bold" ? 700 : Number(fontWeight);
  const face =
    weight >= 700
      ? "Figtree_700Bold"
      : weight >= 600
        ? "Figtree_600SemiBold"
        : weight >= 500
          ? "Figtree_500Medium"
          : "Figtree_400Regular";
  return (
    <NativeText
      ellipsizeMode="tail"
      {...props}
      style={[
        { minWidth: 0, flexShrink: 1, color: palette.ink },
        style,
        !fontFamily && { fontFamily: face, fontWeight: "normal" },
      ]}
    />
  );
}
