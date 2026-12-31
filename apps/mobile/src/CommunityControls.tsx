import { controlRadius } from "../../../packages/shared/design";
import {Loader} from "./Loader";
import { useContext, type ReactNode } from "react";
import { Animated, Pressable, View } from "react-native";
import { ChevronRight, Check, type LucideIcon } from "lucide-react-native";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { communityColors, symbols } from "./design";
import { ThemeMode } from "../palette";
import { useSlide } from "./Selection";
export { Segmented, Pills } from "./Selection";
import * as Haptics from "expo-haptics";

export const title = {
  fontSize: 30,
  lineHeight: 36,
  fontWeight: "600",
  letterSpacing: -0.75,
} as const;
export const heading = {
  fontSize: 21,
  lineHeight: 27,
  fontWeight: "600",
  letterSpacing: -0.3,
} as const;
export function Hint({ children }: { children: ReactNode }) {
  const colors = communityColors[useContext(ThemeMode)];
  return (
    <Text style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>
      {children}
    </Text>
  );
}
export function Section({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  const colors = communityColors[useContext(ThemeMode)];
  return (
    <View
      style={{
        gap: 16,
        borderTopWidth: 1,
        borderColor: colors.divider,
        paddingTop: 26,
      }}
    >
      {label && <Text style={heading}>{label}</Text>}
      {children}
    </View>
  );
}
export function Action({
  label,
  onPress,
  secondary,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  const colors = communityColors[useContext(ThemeMode)];
  const color = secondary ? c.ink : c.canvas;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          backgroundColor: secondary ? colors.secondary : c.ink,
          minHeight: secondary ? 48 : 54,flexShrink:1,paddingVertical:10,
          borderRadius: controlRadius,
          paddingHorizontal: 24,
          justifyContent: "center",
          opacity: pressed ? 0.72 : disabled ? 0.5 : 1,
        },
      ]}
    >
      {loading && <Loader color={color} />}
      <Text
        numberOfLines={2} ellipsizeMode="tail" style={{ flexShrink:1,color, fontWeight: "600", fontSize: 17, textAlign: "center" }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function SettingsRow({
  icon: Icon,
  label,
  hint,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        { minHeight: 48, gap: 16, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Icon color={c.ink} size={24} strokeWidth={symbols.stroke} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[s.label, { fontWeight: hint ? "600" : "500" }]}>
          {label}
        </Text>
        {!!hint && <Hint>{hint}</Hint>}
      </View>
      {!!onPress && (
        <ChevronRight size={19} color={c.ink} strokeWidth={symbols.stroke} />
      )}
    </Pressable>
  );
}
export function Toggle({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: () => void;
  disabled: boolean;
}) {
  const slide = useSlide(value ? 18 : 0);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        onChange();
      }}
      style={[s.row, { minHeight: 48, gap: 18 }]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[s.label, { fontWeight: "500" }]}>{label}</Text>
        {!!hint && <Hint>{hint}</Hint>}
      </View>
      <View
        style={{
          width: 50,
          height: 32,
          padding: 2,
          borderRadius: controlRadius,
          backgroundColor: value ? c.primary : c.strong,
        }}
      >
        <Animated.View
          style={{
            width: 28,
            height: 28,
            backgroundColor: c.onPrimary,
            borderRadius: controlRadius,
            justifyContent: "center",
            alignItems: "center",
            transform: [{ translateX: slide }],
          }}
        >
          {value && <Check color={c.primary} size={16} strokeWidth={2.4} />}
        </Animated.View>
      </View>
    </Pressable>
  );
}
