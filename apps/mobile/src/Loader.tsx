import { useContext, useEffect, useState } from "react";
import { motion } from "./design";
import { Clay } from "./Category";
import { Animated, Easing, View } from "react-native";
import { ReduceMotion } from "./Overlay";
export function useFloat(stopped = false) {
  const reduce = useContext(ReduceMotion);
  const [wave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce || stopped) {
      wave.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(wave, {
            toValue,
            duration: motion.floatMs,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, wave, stopped]);
  return wave;
}

export function LoadingArt() {
  const wave = useFloat();
  return (
    <Animated.View
      style={{
        transform: [
          { translateY: Animated.multiply(wave, -5) },
          {
            rotate: wave.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "3deg"],
            }),
          },
        ],
      }}
    >
      <Clay name="books" size={112} />
    </Animated.View>
  );
}

export function Loader({ color }: { color: string }) {
  const reduced = useContext(ReduceMotion);
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      phase.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: motion.loaderMs,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [phase, reduced]);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={{
        height: 18,
        width: 18,
        flexDirection: "row",
        gap: 3,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {[0, 0.13, 0.26].map((t) => {
        const inputRange = [t, t + 0.22, t + 0.44];
        return (
          <Animated.View
            key={t}
            style={{
              width: 4,
              height: 4,
              borderRadius: 3,
              backgroundColor: color,
              opacity: phase.interpolate({
                inputRange,
                outputRange: [0.5, 1, 0.5],
                extrapolate: "clamp",
              }),
              transform: [
                {
                  translateY: phase.interpolate({
                    inputRange,
                    outputRange: [0, -4, 0],
                    extrapolate: "clamp",
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
