import Constants from "expo-constants";
import { downloads } from "../../packages/shared/downloads";
import { useDialog } from "./src/Sheet";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Linking,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { DesktopPreview } from "./src/DesktopPreview";
import { perspective, phonePitch } from "../../packages/shared/phone";
import { CircleCheck, Circle, ChevronLeft, Clock } from "lucide-react-native";
import {
  Backdrop,
  createShowcase,
  duration,
  easing,
  type Frame,
  type LayerProps,
} from "../../packages/shared/Showcase";
import { palette as c, s } from "./ui";
import { Text } from "./Type";
const icons = {
  CircleCheck,
  Circle,
  ChevronLeft,
  Clock,
};
const ScrollDepth = createContext<Animated.Value | null>(null);
type TimelineValue = Animated.AnimatedInterpolation<number>;
const Timeline = createContext<TimelineValue | null>(null);
const shadow = "0 16px 46px #15121b24";
const ease = Easing.bezier(...easing);
function motion(
  clock: TimelineValue,
  frames: Frame[],
  device = false,
  hinge = false,
  stepped = false,
) {
  // Sample the common easing once so the scroll animation runs on the native driver.
  const samples = frames.slice(1).flatMap((to, i) => {
    const from = frames[i];
    if (stepped)
      return [
        [from[0], from[1], 1, 1, 0, 0, 0],
        [to[0] - 0.001, from[1], 1, 1, 0, 0, 0],
      ];
    return Array.from({ length: 16 }, (_, j) => {
      const t = j / 16;
      return [
        from[0] + (to[0] - from[0]) * t,
        ...[0, 1, 1, 0, 0, 0].map((base, k) => {
          const a = from[k + 1] ?? base,
            b = to[k + 1] ?? base;
          return a + (b - a) * ease(t);
        }),
      ];
    });
  });
  samples.push([
    frames.at(-1)![0],
    ...[0, 1, 1, 0, 0, 0].map((v, i) => frames.at(-1)![i + 1] ?? v),
  ]);
  const inputRange = samples.map((row) => row[0]);
  const track = (k: number) => {
    const outputRange = samples.map((row) => row[k]);
    return outputRange.every((v) => v === outputRange[0])
      ? outputRange[0]
      : clock.interpolate({
          inputRange,
          outputRange,
          extrapolate: "clamp",
        });
  };
  const rotation = (k: number) =>
    clock.interpolate({
      inputRange,
      outputRange: samples.map((row) => row[k] + "deg"),
      extrapolate: "clamp",
    });
  if (hinge)
    return { transform: [{ perspective: 4400 }, { rotateX: rotation(5) }] };
  const tilted = frames.some((frame) => frame[6]);
  return {
    opacity: track(2),
    transform: [
      { translateX: track(4) },
      { translateY: track(1) },
      ...(tilted ? [{ perspective: device ? perspective : 3000 }] : []),
      { scale: track(3) },
      ...(device ? [{ rotate: rotation(5) }] : []),
      ...(tilted ? [{ rotateY: rotation(6) }] : []),
      ...(device ? [{ rotateX: phonePitch + "deg" }] : []),
    ],
  };
}
function Box({
  x = 0,
  y = 0,
  w,
  h,
  r,
  fill,
  edge,
  lift,
  overflow,
  device,
  hinge,
  stepped,
  frames,
  children,
}: LayerProps) {
  const clock = useContext(Timeline)!;
  const style: ViewStyle = {
    position: "absolute",
    left: x,
    top: y,
    width: w,
    height: h,
    borderRadius: r,
    transformOrigin: hinge ? "50% 73%" : undefined,
    backgroundColor: fill,
    borderWidth: edge ? 1 : 0,
    borderColor: edge,
    overflow: overflow ?? (lift ? "visible" : "hidden"),
    boxShadow: lift ? shadow : undefined,
  };
  if (device && frames) {
    // Isolate the tilted phone from the flat background on iOS.
    return (
      <View collapsable={false} style={[style, { overflow: "visible" }]}>
        <Animated.View
          style={[{ flex: 1, borderRadius: r }, motion(clock, frames, true)]}
        >
          {children}
        </Animated.View>
      </View>
    );
  }
  return frames ? (
    <Animated.View
      style={[style, motion(clock, frames, false, hinge, stepped)]}
    >
      {children}
    </Animated.View>
  ) : (
    <View style={style}>{children}</View>
  );
}
const Vector = ({ xml, w, h }: { xml: string; w: number; h: number }) => (
  <SvgXml xml={xml} width={w} height={h} />
);
const Scene = createShowcase({
  Box,
  DesktopPreview,
  Vector,
  Label: ({ x, y, size, bold, color, children }) => (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 500,
        fontSize: size,
        lineHeight: size * 1.2,
        color,
        fontWeight: bold ? "700" : "400",
        letterSpacing: size > 25 ? -0.035 * size : 0,
      }}
    >
      {children}
    </Text>
  ),
  Icon: ({ name, x, y, size, color }) => {
    const Symbol = icons[name];
    return (
      <Symbol
        color={color}
        size={size}
        style={{ position: "absolute", left: x, top: y }}
      />
    );
  },
});
// Measure the flexible space in the scroll content so the header, larger
// text and validation messages can never cover either device.
export function DeviceStage({ mode }: { mode: "login" | "assessment" }) {
  const [{ width, height }, resize] = useState({ width: 0, height: 0 });
  const depth = useContext(ScrollDepth);
  const scene = useMemo(
    () =>
      width && height ? (
        <Scene c={c} portrait mode={mode} width={width} height={height} />
      ) : null,
    [mode, width, height, c.canvas],
  );
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={
        mode === "login"
          ? { minHeight: 204, flexGrow: 1, marginHorizontal: -20 }
          : s.fill
      }
      onLayout={({ nativeEvent }) => resize(nativeEvent.layout)}
    >
      <Animated.View
        style={[
          s.fill,
          depth && {
            opacity: depth.interpolate({
              inputRange: [0, 400],
              outputRange: mode === "login" ? [1, 0.72] : [0.88, 1],
              extrapolate: "clamp",
            }),
            transform: [
              {
                translateY: depth.interpolate({
                  inputRange: [0, 500],
                  outputRange: mode === "login" ? [0, 16] : [-6, 4],
                  extrapolate: "clamp",
                }),
              },
            ],
          },
        ]}
      >
        {scene}
      </Animated.View>
    </View>
  );
}
const platforms = downloads(
  Constants.expoConfig?.extra?.iosDownload,
  Constants.expoConfig?.extra?.androidDownload,
);
function DownloadButtons() {
  const notify = useDialog();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {platforms.map(({ url, label, path, viewBox }) => {
        const color = url ? c.onPrimary : c.ink;
        return (
          <Pressable
            key={label}
            accessibilityRole={url ? "link" : "button"}
            accessibilityState={{ disabled: !url }}
            disabled={!url}
            onPress={() =>
              url &&
              Linking.openURL(url).catch(() =>
                notify("Unable to open download", "Please try again later."),
              )
            }
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: 205,
              flexDirection: "row",
              gap: 8,
              justifyContent: "center",
              alignItems: "center",
              minHeight: 54,
              padding: 10,
              borderWidth: 1,
              borderRadius: 14,
              borderColor: url ? c.primary : c.border,
              backgroundColor: url
                ? pressed
                  ? c.pressed
                  : c.primary
                : c.paper,
            })}
          >
            <SvgXml
              width={21}
              height={22}
              xml={`<svg viewBox="${viewBox}"><path d="${path}" fill="${color}" fill-rule="evenodd"/></svg>`}
            />
            <View style={{ flexShrink: 1 }}>
              <Text style={[s.label, { color, fontSize: 14 }]}>{label}</Text>
              {!url && (
                <Text style={[s.note, { fontSize: 12 }]}>Coming Soon</Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Welcome({
  children,
  header,
}: {
  children: React.ReactNode;
  header: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [reduce, setReduce] = useState(true);
  const [depth] = useState(() => new Animated.Value(0));
  const [viewport, measure] = useState(height - insets.top - 64);
  const [content, measureContent] = useState(0);
  const demoHeight = Math.min(width * 1.12, 490);
  const bottom = Math.max(32, insets.bottom + 12);
  useEffect(() => {
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    return () => sub.remove();
  }, []);
  // Both timelines are derived from the native scroll offset. Keyboard resizing
  // leaves the measured viewport and the scene's playhead unchanged.
  const range = Math.max(1, content - viewport);
  const { clock, phone, copy, bar } = useMemo(() => {
    const track = (start: number, end: number, to: number, from = 0) =>
      depth.interpolate({
        inputRange: [start, end],
        outputRange: [from, reduce ? from : to],
        extrapolate: "clamp",
      });
    return {
      clock: track(0, Math.max(1, viewport * 0.68), duration * 0.86),
      phone: track(
        Math.max(0, range - bottom - demoHeight),
        range,
        duration * 0.86,
      ),
      copy: track(0, range, -8, reduce ? 0 : 12),
      bar: track(0, 72, 1, reduce ? 1 : 0.87),
    };
  }, [depth, range, viewport, bottom, demoHeight, reduce]);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: depth } } }], {
        useNativeDriver: true,
      }),
    [depth],
  );
  const background = useMemo(
    () => (
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width,
          height,
          overflow: "hidden",
        }}
      >
        <Animated.View
          style={[
            s.fill,
            !reduce && {
              transform: [
                {
                  translateY: depth.interpolate({
                    inputRange: [0, 500],
                    outputRange: [0, -36],
                    extrapolate: "clamp",
                  }),
                },
                { scale: 1.12 },
              ],
            },
          ]}
        >
          <Backdrop
            Box={Box}
            Vector={Vector}
            width={width}
            height={height}
            c={c}
          />
        </Animated.View>
        <View style={{ position: "absolute", bottom: 0, left: 0 }}>
          <SvgXml
            width={width}
            height={height * 0.8}
            xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="fade" x2="0" y2="100%"><stop stop-color="${c.surface}" stop-opacity="0"/><stop offset="1" stop-color="${c.surface}" stop-opacity="0.94"/></linearGradient></defs><rect width="100" height="100" fill="url(#fade)"/></svg>`}
          />
        </View>
      </View>
    ),
    [width, height, c.canvas, depth, reduce],
  );
  return (
    <Timeline.Provider value={clock}>
      {background}
      <View style={{ zIndex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: c.paper, opacity: bar },
          ]}
        />
        {header}
      </View>
      <View
        style={s.fill}
        onLayout={(e) => measure(e.nativeEvent.layout.height)}
      >
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollDepth.Provider value={reduce ? null : depth}>
            <Animated.ScrollView
              keyboardShouldPersistTaps="handled"
              contentInsetAdjustmentBehavior="never"
              scrollEventThrottle={16}
              onContentSizeChange={(_, h) => measureContent(h)}
              onScroll={onScroll}
            >
              <View style={{ minHeight: viewport }}>{children}</View>
              <View
                style={[
                  s.page,
                  { maxWidth: 560, paddingTop: 12, paddingBottom: bottom },
                ]}
              >
                <Animated.View
                  style={{ gap: 8, transform: [{ translateY: copy }] }}
                >
                  <Text accessibilityRole="header" style={s.heading}>
                    AcadQuest on Mobile
                  </Text>
                  <Text style={s.note}>
                    Answer questions, check your progress and review saved
                    answers.
                  </Text>
                </Animated.View>
                <DownloadButtons />
                <View
                  style={[
                    s.group,
                    { height: demoHeight, backgroundColor: c.selected },
                  ]}
                >
                  <Timeline.Provider value={phone}>
                    <DeviceStage mode="assessment" />
                  </Timeline.Provider>
                </View>
              </View>
            </Animated.ScrollView>
          </ScrollDepth.Provider>
        </KeyboardAvoidingView>
      </View>
    </Timeline.Provider>
  );
}
