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
  Platform,
  StyleSheet,
  View,
} from "react-native";

import {motion,themes} from "./design";
import {ThemeMode} from "../palette";
import { FullWindowOverlay } from "react-native-screens";
export const FormOpen = createContext(false);
type Layer = {
  exiting?: boolean;
  exit?: (done: () => void) => void;
  ownAnimation?: boolean;
  id: string;
  children: ReactNode;
  close: () => void;
};
const Portal = createContext<(id: string, entry?: Layer) => void>(() => {});
export const ReduceMotion = createContext(true);

// Updating a form must not move it above its own confirmation or remount inputs.
export function OverlayHost({ children }: { children: ReactNode }) {
  const backgroundColor = themes[useContext(ThemeMode)].canvas;
  const [stack, set] = useState<Layer[]>([]);
  const exits = useRef(new Map<string, NonNullable<Layer["exit"]>>());
  const publish = useCallback((id: string, entry?: Layer) => {
    // Keep the last rendered form in its original stack position during exit.
    const exit = exits.current.get(id);
    if (!entry && exit) {
      exits.current.delete(id);
      set((layers) =>
        layers.map((layer) =>
          layer.id === id
            ? { ...layer, exiting: true, close: () => {} }
            : layer,
        ),
      );
      exit(() =>
        set((layers) =>
          layers.filter((layer) => layer.id !== id || layer.exit !== exit),
        ),
      );
      return;
    }
    if (entry?.exit) exits.current.set(id, entry.exit);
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
  const layers = stack.map((item) => (
    <OverlayLayer key={item.id} entry={item} active={top === item} />
  ));
  const formOpen = stack.some((item) => !!item.exit);
  return (
    <Portal.Provider value={publish}>
      <View
        style={[styles.root,{backgroundColor}]}
        accessibilityElementsHidden={!!top}
        importantForAccessibility={top ? "no-hide-descendants" : "auto"}
      >
        <FormOpen.Provider value={formOpen}>{children}</FormOpen.Provider>
        {top?.exiting && <View style={StyleSheet.absoluteFill} />}
      </View>
      {/* iOS transparent route controllers are presented above the React root. */}
      {Platform.OS === "ios" && top ? (
        <FullWindowOverlay>{layers}</FullWindowOverlay>
      ) : (
        layers
      )}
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
      duration: motion.feedbackMs,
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
      pointerEvents={active && !entry.exiting ? "auto" : "none"}
      onAccessibilityEscape={entry.close}
      style={[StyleSheet.absoluteFill, { opacity }]}
    >
      {entry.children}
    </Animated.View>
  );
}
export function Overlay({
  children,
  close,
  exit,
  ownAnimation,
}: Omit<Layer, "id">) {
  const publish = useContext(Portal);
  const id = useId();
  useLayoutEffect(() => {
    publish(id, { id, children, close, exit, ownAnimation });
  }, [publish, id, children, close, exit, ownAnimation]);
  useLayoutEffect(() => () => publish(id), [publish, id]);
  return null;
}
const styles = StyleSheet.create({ root: { flex: 1 } });
