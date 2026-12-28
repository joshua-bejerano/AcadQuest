import { useContext, useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { ReduceMotion } from "./Overlay";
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
        duration: 1050,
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
        height: 20,
        flexDirection: "row",
        gap: 4,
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
              width: 6,
              height: 6,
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
                    outputRange: [0, -5, 0],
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
