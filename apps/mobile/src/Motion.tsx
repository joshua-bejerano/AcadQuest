import { useContext, useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";
import { ReduceMotion } from "./Overlay";
import { motion } from "./design";

export function usePressScale(inactive = false) {
  const reduce = useContext(ReduceMotion) || inactive;
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [scale, reduce]);
  function press(down: boolean) {
    if (reduce) return;
    scale.stopAnimation();
    if (down)
      Animated.timing(scale, {
        toValue: motion.pressedScale,
        duration: motion.pressMs,
        useNativeDriver: true,
      }).start();
    else
      Animated.spring(scale, {
        toValue: 1,
        ...motion.spring,
        useNativeDriver: true,
      }).start();
  }
  return { scale, press, reduce };
}

export function Reveal({
  children,
  style,
  pulse = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pulse?: boolean;
}) {
  const reduce = useContext(ReduceMotion);
  const [value] = useState(() => new Animated.Value(reduce || pulse ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      value.setValue(1);
      return;
    }
    const ease = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: pulse ? motion.pulseMs : motion.feedbackMs,
        easing: pulse ? Easing.inOut(Easing.sin) : Easing.out(Easing.cubic),
        isInteraction: false,
        useNativeDriver: true,
      });
    const animation = pulse
      ? Animated.loop(Animated.sequence([ease(0.55), ease(1)]))
      : ease(1);
    animation.start();
    return () => animation.stop();
  }, [reduce, value, pulse]);
  return (
    <Animated.View style={[style, { opacity: value }]}>
      {children}
    </Animated.View>
  );
}
