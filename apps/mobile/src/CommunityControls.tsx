import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Pressable,
  View,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { ChevronRight, Check, type LucideIcon } from "lucide-react-native";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { communityColors } from "./design";
import { ThemeMode } from "../palette";
import { ReduceMotion } from "./Sheet";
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
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          backgroundColor: secondary ? colors.secondary : c.ink,
          minHeight: secondary ? 48 : 54,
          borderRadius: 12,
          paddingHorizontal: 24,
          justifyContent: "center",
          opacity: pressed ? 0.72 : disabled ? 0.5 : 1,
        },
      ]}
    >
      {loading && <ActivityIndicator color={color} />}
      <Text
        style={{ color, fontWeight: "600", fontSize: 17, textAlign: "center" }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function useSlide(value: number) {
  const reduced = useContext(ReduceMotion);
  const offset = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    const slide = Animated.timing(offset, {
      toValue: value,
      duration: reduced ? 0 : 170,
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [value, reduced, offset]);
  return offset;
}
type Options = {
  items: string[];
  value: string;
  onChange: (value: string) => void;
};
export function Segmented({ items, value, onChange }: Options) {
  const colors = communityColors[useContext(ThemeMode)];
  const [width, measure] = useState(0);
  const unit = Math.max(0, width - 8) / items.length;
  const offset = useSlide(items.indexOf(value));
  return (
    <View
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      style={{
        backgroundColor: colors.secondary,
        borderRadius: 40,
        padding: 4,
        flexDirection: "row",
      }}
    >
      {!!unit && (
        <Animated.View
          style={{
            position: "absolute",
            left: 4,
            top: 4,
            bottom: 4,
            width: unit,
            borderRadius: 40,
            backgroundColor: c.paper,
            shadowColor: c.shadow,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.14,
            shadowRadius: 5,
            elevation: 2,
            transform: [{ translateX: Animated.multiply(offset, unit) }],
          }}
        />
      )}
      {items.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="tab"
          accessibilityState={{ selected: item === value }}
          onPress={() => {
            if (value !== item) {
              void Haptics.selectionAsync().catch(() => {});
              onChange(item);
            }
          }}
          style={{
            flex: 1,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
            zIndex: 1,
          }}
        >
          <Text
            style={[
              s.label,
              {
                fontSize: 15,
                textAlign: "center",
                fontWeight: item === value ? "600" : "500",
              },
            ]}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
export function Pills({ items, value, onChange }: Options) {
  const colors = communityColors[useContext(ThemeMode)];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={{ gap: 8 }}
    >
      {items.map((item) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: value === item }}
          key={item}
          onPress={() => onChange(item)}
          style={{
            paddingHorizontal: 16,
            minHeight: 44,
            justifyContent: "center",
            borderRadius: 30,
            borderColor: item === value ? c.ink : colors.divider,
            borderWidth: item === value ? 2 : 1,
            backgroundColor: item === value ? colors.surface : c.paper,
          }}
        >
          <Text
            style={{ fontSize: 15, fontWeight: item === value ? "600" : "500" }}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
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
      <Icon color={c.ink} size={24} strokeWidth={1.55} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[s.label, { fontWeight: hint ? "600" : "500" }]}>
          {label}
        </Text>
        {!!hint && <Hint>{hint}</Hint>}
      </View>
      {!!onPress && <ChevronRight size={19} color={c.ink} strokeWidth={1.5} />}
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
          borderRadius: 20,
          backgroundColor: value
            ? c.mode === "dark"
              ? "#484848"
              : "#222222"
            : "#929292",
        }}
      >
        <Animated.View
          style={{
            width: 28,
            height: 28,
            backgroundColor: "#FFFFFF",
            borderRadius: 16,
            justifyContent: "center",
            alignItems: "center",
            transform: [{ translateX: slide }],
          }}
        >
          {value && <Check color="#222222" size={16} strokeWidth={2.4} />}
        </Animated.View>
      </View>
    </Pressable>
  );
}
