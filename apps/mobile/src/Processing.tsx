import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, X } from "lucide-react-native";
import {
  subscribe,
  snapshot,
  statusText,
} from "../../../packages/shared/processing";
import { Overlay, ReduceMotion } from "./Overlay";
import { Clay } from "./Category";
import { palette as c, s, Button } from "../ui";
import { Text } from "../Type";
import { radius, elevation } from "./design";
import { HeaderButton } from "./Headers";

export function Processing() {
  const state = useSyncExternalStore(subscribe, snapshot);
  if (!state) return null;
  return (
    <Overlay close={() => state.question?.answer(false)} ownAnimation>
      <Scene key={state.id} state={state} />
    </Overlay>
  );
}
type State = NonNullable<ReturnType<typeof snapshot>>;
function Scene({ state }: { state: State }) {
  const q = state.question;
  const reduce = useContext(ReduceMotion);
  const safe = useSafeAreaInsets(),
    { width, height } = useWindowDimensions();
  const maxWidth = Math.min(
    width - safe.left - safe.right - 32,
    694,
    Math.max(340, height * 0.95),
  );
  const art = Math.round(Math.min(220, maxWidth * 0.52, height * 0.28));
  const [motion] = useState(() => ({
    entry: new Animated.Value(0),
    piece: new Animated.Value(0),
    wave: new Animated.Value(0),
    exit: new Animated.Value(0),
  }));
  const { entry, piece, wave, exit } = motion;
  const done = state.phase === "success" || state.phase === "failure";
  useEffect(() => {
    Keyboard.dismiss();
    if (reduce) {
      entry.setValue(1);
      piece.setValue(1);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(entry, {
        toValue: 1,
        duration: 370,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(piece, {
        toValue: 1,
        duration: 480,
        delay: 130,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [entry, piece, reduce]);
  useEffect(() => {
    if (reduce || q || done) {
      wave.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(wave, {
            toValue,
            duration: 860,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, wave, q, done]);
  useEffect(() => {
    if (!done || reduce) return;
    const animation = Animated.timing(exit, {
      toValue: 1,
      duration: 300,
      delay: 200,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [done, exit, reduce]);
  const shift = Animated.subtract(piece, exit);
  const panel = {
    width: "100%" as const,
    maxWidth,
    backgroundColor: c.raised,
    borderRadius: radius.sheet,
    ...elevation(c),
  };
  const centered = {
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  const Icon = state.phase === "failure" ? X : Check;
  return (
    <Animated.View
      style={[
        s.fill,
        {
          backgroundColor: "rgba(0,0,0,.39)",
          opacity: Animated.multiply(
            entry.interpolate({
              inputRange: [0, 0.48],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            Animated.subtract(1, exit),
          ),
        },
      ]}
    >
      <ScrollView
        accessibilityElementsHidden={!!q}
        importantForAccessibility={q ? "no-hide-descendants" : "auto"}
        contentContainerStyle={{
          flexGrow: 1,
          ...centered,
          paddingTop: safe.top + 16,
          paddingBottom: safe.bottom + 16,
        }}
      >
        <Animated.View
          style={[
            panel,
            centered,
            {
              minHeight: Math.min(525, height * 0.72, width * 0.95),
              padding: 22,
              gap: Math.min(height * 0.05, 42),
              transform: [
                {
                  scale: entry.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.94, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={{ width: art, height: art * 0.9 }}>
            <Animated.View
              style={{
                position: "absolute",
                right: 0,
                opacity: entry,
                transform: [
                  { perspective: 450 },
                  {
                    rotateY: entry.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["60deg", "0deg"],
                    }),
                  },
                  {
                    scale: entry.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.48, 1],
                    }),
                  },
                  { translateY: Animated.multiply(wave, -art * 0.04) },
                  {
                    rotate: wave.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0deg", "3deg"],
                    }),
                  },
                ],
              }}
            >
              <Clay name={state.art[0]} size={art * 0.81} />
            </Animated.View>
            <Animated.View
              style={{
                position: "absolute",
                bottom: 0,
                left: art * 0.03,
                opacity: shift.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                  extrapolate: "clamp",
                }),
                transform: [
                  {
                    translateX: shift.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-art * 0.26, 0],
                    }),
                  },
                  {
                    translateY: Animated.add(
                      shift.interpolate({
                        inputRange: [0, 1],
                        outputRange: [art * 0.16, 0],
                      }),
                      Animated.multiply(wave, 4),
                    ),
                  },
                  {
                    rotate: shift.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["-16deg", "0deg"],
                    }),
                  },
                ],
              }}
            >
              <Clay name={state.art[1]} size={art * 0.46} />
            </Animated.View>
            {done && (
              <View
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  borderRadius: 40,
                  padding: 9,
                  backgroundColor: c.ink,
                }}
              >
                <Icon color={c.paper} size={22} />
              </View>
            )}
          </View>
          <Text
            accessibilityLiveRegion="polite"
            style={[
              s.heading,
              { textAlign: "center", maxWidth: 240, minHeight: 56 },
            ]}
          >
            {statusText(state)}
          </Text>
        </Animated.View>
      </ScrollView>
      {q && (
        <View
          style={[
            StyleSheet.absoluteFill,
            centered,
            {
              backgroundColor: "rgba(0,0,0,.38)",
              paddingVertical: Math.max(safe.bottom, safe.top) + 12,
            },
          ]}
        >
          <Pressable
            accessible={false}
            onPress={() => q.answer(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              panel,
              {
                maxWidth: Math.min(480, maxWidth),
                maxHeight: "100%",
                padding: 18,
                gap: 14,
              },
            ]}
          >
            <View
              style={[
                s.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderColor: c.line,
                  paddingBottom: 10,
                },
              ]}
            >
              <HeaderButton
                label="Close"
                subtle
                icon={X}
                action={() => q.answer(false)}
              />
              <Text
                accessibilityRole="header"
                style={[
                  s.fill,
                  s.label,
                  { textAlign: "center", paddingRight: 44 },
                ]}
              >
                {q.title}
              </Text>
            </View>
            <ScrollView style={{ flexGrow: 0 }}>
              <Text style={s.body}>{q.detail}</Text>
            </ScrollView>
            <Button primary label={q.action} onPress={() => q.answer(true)} />
          </View>
        </View>
      )}
    </Animated.View>
  );
}
