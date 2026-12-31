import React, { createContext, useContext, useEffect, useState } from "react";
import { ReduceMotion } from "./Sheet";
import {
  Animated,
  AccessibilityInfo,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeMode, palette as c } from "../palette";
import { layout, radius, glass, motion } from "./design";

// Only the tail of a scrolling page needs to clear the floating controls.
export const DockClearance = createContext(0);
export const useDockInset = () => useContext(DockClearance);
export const dockBottom = (inset: number) => Math.max(glass.clearance, inset);

export function GlassDock({
  target,
  index,
  count,
  children,
}: {
  index: number;
  count: number;
  target: React.RefObject<React.ComponentRef<typeof View> | null>;
  children: React.ReactNode;
}) {
  const reduce = useContext(ReduceMotion);
  const position = React.useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (reduce || index < 0) {
      position.setValue(index);
      return;
    }
    const slide = Animated.spring(position, {
      ...motion.spring,
      toValue: index,
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [index, position, reduce]);
  const stride = glass.button + glass.gap;
  const safe = useSafeAreaInsets();
  const dark = useContext(ThemeMode) === "dark";
  const [opaque, setOpaque] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let live = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
      if (live) setOpaque(value);
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceTransparencyChanged",
      setOpaque,
    );
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  const liquid =
    !opaque &&
    Platform.OS === "ios" &&
    isGlassEffectAPIAvailable() &&
    isLiquidGlassAvailable();
  const fallback =
    opaque || (Platform.OS === "android" && Number(Platform.Version) < 31);
  const fill = dark ? glass.dark : glass.light;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        bottom: dockBottom(safe.bottom),
        left: safe.left + glass.margin,
        right: safe.right + glass.margin,
        alignItems: "center",
      }}
    >
      <View
        style={[
          styles.shell,
          {
            shadowColor: dark ? glass.darkShadow : glass.shadow,
            shadowOpacity: liquid ? 0 : 0.04,
            elevation: liquid ? 0 : 2,
          },
        ]}
      >
        <View
          style={[
            styles.clip,
            {
              borderColor: fill.rim,
              borderWidth: liquid ? 0 : StyleSheet.hairlineWidth,
            },
          ]}
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {liquid ? (
              <>
                <GlassView
                  style={[StyleSheet.absoluteFill, styles.surface]}
                  colorScheme={dark ? "dark" : "light"}
                  glassEffectStyle="clear"
                  tintColor={fill.tint}
                />
                {index >= 0 && count > 0 && (
                  <Animated.View
                    style={[
                      styles.round,
                      styles.lens,
                      {
                        position: "absolute",
                        left: glass.padding,
                        top: (glass.height - glass.button) / 2,
                        width: glass.button,
                        height: glass.button,
                        transform: [
                          { translateX: Animated.multiply(position, stride) },
                        ],
                      },
                    ]}
                  >
                    <GlassView
                      style={[StyleSheet.absoluteFill, styles.round]}
                      colorScheme={dark ? "dark" : "light"}
                      glassEffectStyle={dark ? "regular" : "clear"}
                      isInteractive
                    />
                    {!dark && (
                      <View
                        pointerEvents="none"
                        style={[
                          StyleSheet.absoluteFill,
                          styles.round,
                          { backgroundColor: fill.selection },
                        ]}
                      />
                    )}
                  </Animated.View>
                )}
              </>
            ) : (
              <>
                {!fallback && (
                  <BlurView
                    style={StyleSheet.absoluteFill}
                    intensity={glass.blur}
                    tint={dark ? "dark" : "light"}
                    blurTarget={target}
                    blurMethod="dimezisBlurViewSdk31Plus"
                  />
                )}
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    styles.surface,
                    {
                      backgroundColor: opaque
                        ? c.paper
                        : fallback
                          ? fill.fallback
                          : fill.frost,
                    },
                  ]}
                />
                {index >= 0 && count > 0 && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.round,
                      styles.lens,
                      {
                        position: "absolute",
                        left: glass.padding,
                        top: (glass.height - glass.button) / 2,
                        width: glass.button,
                        height: glass.button,
                        transform: [
                          { translateX: Animated.multiply(position, stride) },
                        ],
                      },
                    ]}
                  >
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        styles.round,
                        { backgroundColor: fill.indicator, borderColor:fill.rim, borderWidth:StyleSheet.hairlineWidth },
                      ]}
                    />
                  </Animated.View>
                )}
              </>
            )}
          </View>
          {children}
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  shell: {
    maxWidth: layout.nativePageWidth,
    borderRadius: radius.circle,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  clip: {
    overflow: "hidden",
    borderRadius: radius.circle,
    height: glass.height,
    padding: glass.padding,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: glass.gap,
  },
  surface: { borderRadius: radius.circle },
  round: { borderRadius: glass.button / 2 },
  lens: { overflow: "hidden" },
});
