import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  StyleSheet,
  View,
} from "react-native";

type Layer = {
  ownAnimation?: boolean;
  id: string;
  children: ReactNode;
  close: () => void;
};
const Portal = createContext<(id: string, entry?: Layer) => void>(() => {});
export const ReduceMotion = createContext(true);

// Updating a form must not move it above its own confirmation or remount inputs.
export function OverlayHost({ children }: { children: ReactNode }) {
  const [stack, set] = useState<Layer[]>([]);
  const publish = useCallback((id: string, entry?: Layer) => {
    set((layers) => {
      if (!entry) return layers.filter((item) => item.id !== id);
      const index = layers.findIndex((item) => item.id === id);
      if (index === -1) return [...layers, entry];
      const next = layers.slice();
      next[index] = entry;
      return next;
    });
  }, []);
  const top = stack.at(-1);
  return (
    <Portal.Provider value={publish}>
      <View
        style={styles.root}
        accessibilityElementsHidden={!!top}
        importantForAccessibility={top ? "no-hide-descendants" : "auto"}
      >
        {children}
      </View>
      {stack.map((item) => (
        <OverlayLayer key={item.id} entry={item} active={top === item} />
      ))}
    </Portal.Provider>
  );
}

function OverlayLayer({ entry, active }: { entry: Layer; active: boolean }) {
  const reduce = useContext(ReduceMotion) || entry.ownAnimation;
  const [opacity] = useState(() => new Animated.Value(reduce ? 1 : 0));
  const surface = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (reduce) return opacity.setValue(1);
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: 150,
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [reduce, opacity]);
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      if (surface.current)
        AccessibilityInfo.sendAccessibilityEvent(surface.current, "focus");
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      entry.close();
      return true;
    });
    return () => sub.remove();
  }, [entry, active]);
  return (
    <Animated.View
      ref={surface}
      collapsable={false}
      accessibilityViewIsModal={active}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? "auto" : "no-hide-descendants"}
      pointerEvents={active ? "auto" : "none"}
      onAccessibilityEscape={entry.close}
      style={[StyleSheet.absoluteFill, { opacity }]}
    >
      {entry.children}
    </Animated.View>
  );
}
export function Overlay({ children, close, ownAnimation }: Omit<Layer, "id">) {
  const publish = useContext(Portal);
  const id = useId();
  useLayoutEffect(() => {
    publish(id, { id, children, close, ownAnimation });
  }, [publish, id, children, close, ownAnimation]);
  useLayoutEffect(() => () => publish(id), [publish, id]);
  return null;
}
const styles = StyleSheet.create({ root: { flex: 1 } });
