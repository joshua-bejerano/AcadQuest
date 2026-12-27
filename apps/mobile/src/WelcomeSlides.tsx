import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  AppState,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useIsFocused } from "expo-router";
import { Pause, Play } from "lucide-react-native";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { motion, radius, type pastels } from "./design";
import { Clay, type Illustration } from "./Category";
import { tint } from "./Illustrations";
import { ReduceMotion } from "./Sheet";

type Layer = [
  name: Illustration,
  left: number,
  top: number,
  size: number,
  angle: number,
  depth: number,
];
type Scene = {
  title: string;
  copy: string;
  tone: keyof typeof pastels;
  accent: keyof typeof pastels;
  layers: Layer[];
};
const scenes: Scene[] = [
  {
    title: "Learn together",
    copy: "Join your classes, explore shared materials and take part in activities.",
    tone: "sky",
    accent: "lavender",
    layers: [
      ["school", 21, 17, 58, -5, 0.45],
      ["chat", 68, 10, 21, 10, -0.8],
      ["apple", 9, 49, 19, -13, 0.9],
      ["students", 43, 56, 44, 4, 0.72],
      ["star", 12, 21, 10, -18, -1],
      ["star", 83, 43, 7, 18, 0.8],
    ],
  },
  {
    title: "Test your skills",
    copy: "Work through a lesson, then take a quiz to see what you’ve learned.",
    tone: "lavender",
    accent: "peach",
    layers: [
      ["quiz", 34, 9, 53, 12, -0.4],
      ["lesson", 11, 35, 57, -9, 0.55],
      ["pencil", 61, 51, 32, -4, 0.85],
      ["star", 15, 18, 14, -14, -1],
      ["star", 72, 79, 7, 15, 0.9],
    ],
  },
  {
    title: "See your progress",
    copy: "Check your grades and spot the topics you want to practice next.",
    tone: "mint",
    accent: "sky",
    layers: [
      ["chart", 20, 19, 59, -4, 0.4],
      ["target", 8, 11, 27, -8, -0.65],
      ["diploma", 58, 54, 32, 13, 0.85],
      ["star", 43, 13, 10, 10, 1],
      ["star", 9, 66, 12, -16, -0.95],
    ],
  },
  {
    title: "Earn rewards",
    copy: "Collect merit points for your work and trade them for class rewards.",
    tone: "cream",
    accent: "peach",
    layers: [
      ["star", 7, 14, 14, -14, -0.75],
      ["star", 73, 10, 15, 11, 0.9],
      ["trophy", 20, 14, 57, -7, 0.42],
      ["coin", 11, 59, 25, -12, -0.85],
      ["gift", 54, 53, 36, 9, 0.75],
      ["star", 80, 39, 9, -6, -1],
    ],
  },
];

function SceneArt({
  scene,
  phase,
  progress,
  direction,
}: {
  scene: Scene;
  phase: Animated.Value;
  progress: Animated.Value;
  direction: number;
}) {
  return (
    <View style={[styles.scene, { backgroundColor: tint(scene.tone) }]}>
      <Animated.View
        style={[
          styles.halo,
          {
            backgroundColor: tint(scene.accent),
            transform: [
              {
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-direction * motion.parallax, 0],
                }),
              },
            ],
          },
        ]}
      />
      <View style={[styles.orbit, { borderColor: c.orbit }]} />
      {scene.layers.map(([name, x, y, width, angle, depth], i) => {
        // Sample a full cycle so each object has its own phase with no jump at the loop boundary.
        const inputRange = Array.from({ length: 17 }, (_, k) => k / 16);
        const wave = inputRange.map((t) =>
          Math.sin(t * 2 * Math.PI + i * 1.32),
        );
        const float = phase.interpolate({
          inputRange,
          outputRange: wave.map((n) => n * depth * motion.drift),
        });
        const turn = phase.interpolate({
          inputRange,
          outputRange: wave.map((n) => angle + n * depth * 4 + "deg"),
        });
        const enter = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [direction * (1 + depth * 0.7) * motion.parallax, 0],
        });
        const scale = progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.82 - Math.abs(depth) * 0.14, 1],
        });
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: `${x}%`,
              top: `${y}%`,
              width: `${width}%`,
              aspectRatio: 1,
              transform: [
                { translateX: enter },
                { translateY: float },
                { rotate: turn },
                { scale },
              ],
            }}
          >
            <Clay name={name} size="100%" />
          </Animated.View>
        );
      })}
    </View>
  );
}

const count = scenes.length;
export function WelcomeSlides() {
  const reduce = useContext(ReduceMotion);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(
    () => AppState.currentState === "active",
  );
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [{ index, direction }, select] = useState({ index: 0, direction: 1 });
  const [previous, setPrevious] = useState<number>();
  const last = useRef(index);
  const progress = useRef(new Animated.Value(1)).current;
  const phase = useRef(new Animated.Value(0)).current;
  const { height, width, fontScale } = useWindowDimensions();
  const active = focused && foreground && !reduce;
  const playing = active && !paused && !dragging;
  const scene = scenes[index];
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 10 && Math.abs(g.dx) > 1.4 * Math.abs(g.dy),
      onPanResponderGrant: () => setDragging(true),
      onPanResponderTerminate: () => setDragging(false),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 32 || Math.abs(g.vx) > 0.55) {
          const direction = g.dx < 0 ? 1 : -1;
          select(({ index }) => ({
            index: (index + direction + count) % count,
            direction,
          }));
        }
        setDragging(false);
      },
    }),
  );
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setForeground(state === "active"),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!playing) {
      if (reduce) phase.setValue(0);
      return;
    }
    phase.setValue(0);
    const float = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: motion.floatMs * 2,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    float.start();
    return () => float.stop();
  }, [playing, phase, reduce]);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => select({ index: (index + 1) % count, direction: 1 }),
      motion.advanceMs,
    );
    return () => clearTimeout(timer);
  }, [playing, index]);
  useLayoutEffect(() => {
    if (!active || last.current === index) {
      last.current = index;
      progress.setValue(1);
      setPrevious(undefined);
      return;
    }
    setPrevious(last.current);
    last.current = index;
    progress.setValue(0);
    const transition = Animated.spring(progress, {
      toValue: 1,
      ...motion.spring,
      useNativeDriver: true,
    });
    transition.start(({ finished }) => {
      if (finished) setPrevious(undefined);
    });
    return () => transition.stop();
  }, [index, active, progress]);

  const compact = width / fontScale < 370;
  const fade = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const PauseIcon = paused ? Play : Pause;
  return (
    <View style={styles.intro}>
      <View {...swipe.panHandlers} style={{ gap: height < 700 ? 8 : 24 }}>
        <View
          accessible={false}
          style={{
            width: "100%",
            maxWidth: Math.min(
              430,
              Math.max(152, Math.min(height * 0.45, height - 390)),
            ),
            aspectRatio: 1,
            alignSelf: "center",
          }}
        >
          {previous !== undefined && (
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                {
                  opacity: Animated.subtract(1, fade),
                  transform: [
                    {
                      translateX: Animated.multiply(
                        progress,
                        -direction * motion.parallax,
                      ),
                    },
                  ],
                },
              ]}
            >
              <SceneArt
                scene={scenes[previous]}
                phase={phase}
                progress={progress}
                direction={direction}
              />
            </Animated.View>
          )}
          <Animated.View style={{ flex: 1, opacity: fade }}>
            <SceneArt
              scene={scene}
              phase={phase}
              progress={progress}
              direction={direction}
            />
          </Animated.View>
        </View>
        <Animated.View
          style={{
            gap: 10,
            opacity: fade,
            transform: [
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [16, 0],
                }),
              },
            ],
          }}
        >
          <Text
            accessibilityRole="header"
            style={[
              s.title,
              {
                fontSize: compact ? 28 : 34,
                lineHeight: compact ? 34 : 41,
                letterSpacing: -1,
                textAlign: "center",
              },
            ]}
          >
            {scene.title}
          </Text>
          <Text
            style={[
              s.body,
              {
                color: c.muted,
                textAlign: "center",
                paddingHorizontal: 6,
                minHeight: Math.ceil((compact ? 72 : 48) * fontScale),
              },
            ]}
          >
            {scene.copy}
          </Text>
        </Animated.View>
      </View>
      <View style={styles.pager}>
        {scenes.map(({ title }, i) => (
          <Pressable
            key={title}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityHint={`Slide ${i + 1} of ${count}`}
            accessibilityState={{ selected: i === index }}
            onPress={() => select({ index: i, direction: i > index ? 1 : -1 })}
            style={styles.target}
          >
            <Animated.View
              style={{
                height: 8,
                width: i === index ? 24 : 8,
                borderRadius: 4,
                backgroundColor: i === index ? c.accent : c.strong,
                transform: [
                  {
                    scaleX:
                      i === index
                        ? progress.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.33, 1],
                          })
                        : 1,
                  },
                ],
              }}
            />
          </Pressable>
        ))}
        {!reduce && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={paused ? "Play slideshow" : "Pause slideshow"}
            onPress={() => setPaused((p) => !p)}
            style={styles.target}
          >
            <PauseIcon size={17} color={c.muted} fill={c.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  intro: { flexGrow: 1, justifyContent: "center", gap: 12 },
  scene: { flex: 1, borderRadius: radius.sheet, overflow: "hidden" },
  halo: {
    position: "absolute",
    width: "104%",
    aspectRatio: 1,
    borderRadius: radius.pill,
    left: "-33%",
    bottom: "-43%",
    opacity: 0.82,
  },
  orbit: {
    position: "absolute",
    width: "84%",
    aspectRatio: 1,
    borderRadius: radius.pill,
    top: "8%",
    left: "8%",
    borderWidth: 1.5,
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  target: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
