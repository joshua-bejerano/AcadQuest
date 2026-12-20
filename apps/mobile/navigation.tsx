import React, { useContext, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Platform,
  Pressable,
  type ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { BlurTargetView, BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { shadow } from "../../packages/shared/design";
import { palette as c } from "./ui";

import { SessionContext } from "./src/session";

const student = [
  ["Home", "/", "home"],
  ["Classes", "/classes", "book"],
  ["Tasks", "/tasks", "checkbox"],
  ["Rewards", "/rewards", "gift"],
  ["Profile", "/profile", "person"],
] as const;
const teaching = [
  ["Dashboard", "/instructor", "home"],
  ["Classes", "/instructor/classes", "book"],
  ["Assessments", "/instructor/assessments", "document-text"],
  ["Activities", "/instructor/activities", "clipboard"],
  ["Profile", "/instructor/profile", "person"],
] as const;
export const tabInset = 80;
export const SetEditing = React.createContext((_editing: boolean) => {});
// Expo Router keeps tab screens mounted. Only explicit tab navigation requests
// a reset. Popping a detail screen leaves its parent at the previous offset.
export const TabDestination =
  React.createContext<React.RefObject<string> | null>(null);

export function useOpenTab() {
  const destination = useContext(TabDestination)!;
  return (url: Parameters<typeof router.navigate>[0] & string) => {
    destination.current = url;
    router.navigate(url);
  };
}

export function usePageScroll(tab: string | undefined, focused: boolean) {
  const destination = useContext(TabDestination)!;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  React.useLayoutEffect(() => {
    if (!focused || !tab || destination.current !== tab) return;
    destination.current = "";
    scroll.current?.scrollTo({ x: 0, y: 0, animated: false });
  }, [focused, tab, destination]);
  return scroll;
}
const ios = Platform.OS === "ios";
const nativeGlass =
  ios && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function NavigationFrame({
  children,
  instructor = false,
}: {
  children: React.ReactNode;
  instructor?: boolean;
}) {
  const { user, say, appearance } = useContext(SessionContext)!;
  const openTab = useOpenTab();
  const systemScheme = useColorScheme();
  const dark =
    appearance === "dark" ||
    (appearance === "system" && systemScheme === "dark");
  const [editing, setEditing] = useState(false);
  const target = useRef<React.ComponentRef<typeof View>>(null);
  const path = usePathname();
  const items = instructor ? teaching : student;
  const index = items.findIndex(([, url]) => url === path);
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(Keyboard.isVisible());
  const [reduced, motion] = useState(true);
  const [opaque, transparency] = useState(ios);
  const [width, measure] = useState(0);
  const position = useRef(new Animated.Value(Math.max(index, 0))).current;
  const [fills] = useState(() =>
    items.map((_, i) => new Animated.Value(Number(i === index))),
  );
  const visibility = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(motion);
    if (ios)
      void AccessibilityInfo.isReduceTransparencyEnabled().then(transparency);
    const events = [
      AccessibilityInfo.addEventListener("reduceMotionChanged", motion),
      AccessibilityInfo.addEventListener(
        "reduceTransparencyChanged",
        transparency,
      ),
      Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", () =>
        setKeyboard(true),
      ),
      Keyboard.addListener("keyboardDidHide", () => setKeyboard(false)),
    ];
    return () => events.forEach((event) => event.remove());
  }, []);
  React.useLayoutEffect(() => {
    if (index < 0) return;
    // Jumping across tabs should never light up intermediate icons.
    fills.forEach((value, i) => {
      const toValue = Number(i === index);
      if (reduced) value.setValue(toValue);
      else
        Animated.timing(value, {
          toValue,
          duration: 180,
          useNativeDriver: true,
        }).start();
    });
    if (reduced) position.setValue(index);
    else
      Animated.spring(position, {
        toValue: index,
        stiffness: 550,
        damping: 45,
        mass: 0.85,
        overshootClamping: true,
        useNativeDriver: true,
      }).start();
  }, [index, reduced, position, fills]);
  useEffect(() => {
    if (keyboard || reduced) visibility.setValue(keyboard ? 0 : 1);
    else
      Animated.timing(visibility, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
  }, [keyboard, reduced, visibility]);
  const cell = width / items.length;
  const margin = Math.max(16, insets.left, insets.right);
  return (
    <SetEditing.Provider value={setEditing}>
      <BlurTargetView ref={target} style={{ flex: 1 }}>
        {children}
      </BlurTargetView>
      {!!user && index >= 0 && !editing && (
        <Animated.View
          pointerEvents={keyboard ? "none" : "box-none"}
          accessibilityElementsHidden={keyboard}
          importantForAccessibility={keyboard ? "no-hide-descendants" : "auto"}
          style={[
            s.frame,
            {
              left: margin,
              right: margin,
              bottom: insets.bottom + 8,
              opacity: visibility,
            },
          ]}
        >
          <View style={s.shadow}>
            <View style={[s.surface, { borderColor: c.border }]}>
              {opaque ? (
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: c.paper },
                  ]}
                />
              ) : nativeGlass ? (
                <GlassView
                  glassEffectStyle="regular"
                  colorScheme={dark ? "dark" : "light"}
                  style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
                />
              ) : (
                <BlurView
                  style={StyleSheet.absoluteFill}
                  intensity={75}
                  tint={dark ? "dark" : "light"}
                  blurTarget={target}
                  blurMethod="dimezisBlurViewSdk31Plus"
                />
              )}
              <View
                style={s.row}
                onLayout={(e) => measure(e.nativeEvent.layout.width)}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    s.indicator,
                    {
                      width: cell,
                      backgroundColor: c.selected,
                      borderColor: c.border,
                      transform: [
                        { translateX: Animated.multiply(position, cell) },
                      ],
                    },
                  ]}
                />
                {items.map(([name, url, icon], i) => {
                  const active = i === index;
                  const fill = fills[i];
                  return (
                    <Pressable
                      key={name}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={name}
                      onPress={() => {
                        say("");
                        if (!active) {
                          openTab(url);
                          void Haptics.selectionAsync().catch(() => {});
                        }
                      }}
                      style={({ pressed }) => [
                        s.item,
                        pressed && { opacity: 0.62 },
                      ]}
                    >
                      <View style={{ width: 24, height: 24 }}>
                        <Animated.View
                          style={[
                            StyleSheet.absoluteFill,
                            { opacity: Animated.subtract(1, fill) },
                          ]}
                        >
                          <Ionicons
                            name={`${icon}-outline`}
                            size={24}
                            color={c.muted}
                          />
                        </Animated.View>
                        <Animated.View style={{ opacity: fill }}>
                          <Ionicons name={icon} size={24} color={c.accent} />
                        </Animated.View>
                      </View>
                      <Animated.Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        maxFontSizeMultiplier={1.2}
                        style={[
                          s.label,
                          {
                            color: fill.interpolate({
                              inputRange: [0, 1],
                              outputRange: [c.muted, c.primary],
                            }),
                          },
                        ]}
                      >
                        {name}
                      </Animated.Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </Animated.View>
      )}
    </SetEditing.Provider>
  );
}
const s = StyleSheet.create({
  frame: { position: "absolute", alignItems: "center" },
  shadow: {
    width: "100%",
    maxWidth: 560,
    borderRadius: 32,
    boxShadow: shadow,
  },
  surface: {
    height: 64,
    borderRadius: 32,
    borderCurve: "continuous",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 0.75,
  },
  row: { flex: 1, flexDirection: "row" },
  indicator: {
    position: "absolute",
    height: 52,
    borderRadius: 26,
    borderWidth: 0.75,
  },
  item: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  label: {
    fontSize: 10.5,
    fontFamily: "Figtree_600SemiBold",
    textAlign: "center",
    width: "100%",
  },
});
