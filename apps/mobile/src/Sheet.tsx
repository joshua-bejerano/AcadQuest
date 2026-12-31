import { surfaceRadius } from "../../../packages/shared/design";
import { fieldOffset, dismissSwipe } from "./formGeometry";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  useMemo,
  type ReactNode,
  type RefObject,
  type ComponentRef,
} from "react";
import {
  AccessibilityInfo,
  Easing,
  useWindowDimensions,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
  Pressable,
  ScrollView,
  type TextInput,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { Overlay, OverlayHost, ReduceMotion } from "./Overlay";
export { ReduceMotion } from "./Overlay";
import { ThemeMode } from "../palette";
import { radius,motion as timing } from "./design";
import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { HeaderButton } from "./Headers";
import { FormFields, Button } from "./controls";

type Panel = {
  form?: boolean;
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  step?: string;
  footer?: ReactNode;
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
  closeLabel?: string;
};

function SheetPanel({
  form,
  scrollRef,
  step,
  footer,
  title,
  close,
  children,
  busy,
  closeLabel,
}: Panel) {
  useContext(ThemeMode);
  const insets = useSafeAreaInsets();
  const reduce = useContext(ReduceMotion);
  const localScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scroll = scrollRef || localScroll;
  const offset = useRef(0);
  const focused = useRef<ComponentRef<typeof TextInput> | null>(null);
  const reveal = useCallback(
    (field: ComponentRef<typeof TextInput> | null) => {
      focused.current = field;
      if (!field) return;
      const view = scroll.current;
      view?.measureInWindow((_, top, __, height) => {
        field.measureInWindow((_, y, __, size) => {
          if (
            focused.current !== field ||
            view !== scroll.current ||
            !height ||
            !size
          )
            return;
          const next = fieldOffset(offset.current, top, height, y, size);
          if (next !== offset.current)
            view.scrollTo({ y: next, animated: !reduce });
        });
      });
    },
    [scroll, reduce],
  );
  useEffect(() => {
    offset.current = 0;
    focused.current = null;
  }, [step]);
  const [drag] = useState(() => new Animated.Value(0));
  // Limit dragging to the header so scrolling a form never dismisses it.
  const gesture = useMemo(() => {
    function reset() {
      if (reduce) drag.setValue(0);
      else
        Animated.spring(drag, {
          toValue: 0,
          overshootClamping: true,
          useNativeDriver: true,
        }).start();
    }
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        !busy && dy > 8 && dy > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => {
        if (!reduce) drag.setValue(Math.max(0, dy));
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        reset();
        if (!busy && dismissSwipe(dy, vy)) close();
      },
      onPanResponderTerminate: reset,
    });
  }, [busy, close, reduce, drag]);
  return (
    <Animated.View
      style={{
        transform: [{ translateY: drag }],
        width: "100%",
        maxWidth: form ? undefined : 600,
        maxHeight: "100%",
        alignSelf: "center",
        backgroundColor: c.raised,
        borderColor: c.line,
        borderWidth: form ? 0 : StyleSheet.hairlineWidth,
        borderTopLeftRadius: radius.sheet,
        borderTopRightRadius: radius.sheet,
        overflow: "hidden",
      }}
    >
      <View
        {...gesture.panHandlers}
        style={{
          paddingHorizontal: form ? Math.max(insets.left, insets.right) : 0,
        }}
      >
        {(!busy || form) && (
          <View
            style={{
              alignSelf: "center",
              marginTop: 10,
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: c.border,
            }}
          />
        )}
        <View
          style={[
            s.row,
            {
              paddingLeft: busy && !form ? 12 : 64,
              paddingRight: 12,
              paddingVertical: 8,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderColor: c.line,
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            ellipsizeMode="tail"
            style={[s.label, s.fill, { textAlign: "center" }]}
          >
            {title}
          </Text>
          {(!busy || form) && (
            <View
              accessibilityElementsHidden={busy}
              importantForAccessibility={busy ? "no-hide-descendants" : "auto"}
              pointerEvents={busy ? "none" : "auto"}
              style={
                form
                  ? {
                      opacity: busy ? 0.45 : 1,
                      borderRadius: surfaceRadius,
                      backgroundColor: c.surface,
                    }
                  : undefined
              }
            >
              <HeaderButton
                subtle={form}
                label={closeLabel || "Close"}
                icon={X}
                action={close}
              />
            </View>
          )}
        </View>
      </View>
      <ScrollView
        key={step}
        ref={scroll}
        scrollEventThrottle={16}
        onScroll={
          form
            ? (e) => {
                offset.current = e.nativeEvent.contentOffset.y;
              }
            : undefined
        }
        onLayout={form ? () => reveal(focused.current) : undefined}
        pointerEvents={form && busy ? "none" : "auto"}
        automaticallyAdjustContentInsets={false}
        style={{ flexShrink: 1, flexGrow: 0 }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: sizes.gutter,
          paddingHorizontal:
            sizes.gutter + (form ? Math.max(insets.left, insets.right) : 0),
          paddingBottom: footer ? sizes.gap : Math.max(insets.bottom + 12, 24),
          gap: sizes.gap,
        }}
      >
        <FormFields.Provider value={form ? reveal : null}>
          {children}
        </FormFields.Provider>
      </ScrollView>
      {footer && (
        <View
          pointerEvents={form && busy ? "none" : "auto"}
          style={{
            paddingHorizontal:
              sizes.gutter + (form ? Math.max(insets.left, insets.right) : 0),
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 14),
            borderTopWidth: 1,
            borderColor: c.line,
          }}
        >
          {footer}
        </View>
      )}
    </Animated.View>
  );
}

type FormProps = Panel & { visible?: boolean; dirty?: boolean; prompt?: Panel };
export function FormSheet({ visible = true, ...props }: FormProps) {
  return visible ? <ActiveForm {...props} /> : null;
}
function ActiveForm({ dirty, prompt, ...panel }: FormProps) {
  useContext(ThemeMode);
  const safe = useSafeAreaInsets();
  const reduce = useContext(ReduceMotion);
  const { height } = useWindowDimensions();
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));
  const [discard, question] = usePrompt();
  const active = question || prompt;
  const [distance] = useState(() => new Animated.Value(height));
  const motion = useMemo(
    () => ({
      opacity: progress.interpolate({
        inputRange: [0, 0.3, 1],
        outputRange: [0, 1, 1],
      }),
      transform: [
        {
          translateY: Animated.multiply(
            distance,
            Animated.subtract(1, progress),
          ),
        },
      ],
    }),
    [progress, distance],
  );
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: reduce ? 0 : timing.enterMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    // The portal owns the exit animation after the form unmounts.
  }, [reduce, progress]);
  const exit = useCallback(
    (done: () => void) => {
      Keyboard.dismiss();
      Animated.timing(progress, {
        toValue: 0,
        duration: reduce ? 0 : timing.panelMs,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) done();
      });
    },
    [reduce, progress],
  );
  function close() {
    if (active) {
      if (!active.busy) active.close();
      return;
    }
    if (panel.busy) return;
    Keyboard.dismiss();
    if (!dirty) return panel.close();
    discard("Discard unsaved changes?", undefined, [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: panel.close },
    ]);
  }
  return (
    <Overlay close={close} ownAnimation exit={exit}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: c.backdrop, opacity: progress },
        ]}
      />
      <KeyboardAvoidingView
        enabled={Platform.OS==="ios"}
        behavior="padding"
        style={{ flex: 1, paddingTop: safe.top + 8 }}
      >
        <Pressable
          accessible={false}
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="box-none"
          style={{ flex: 1, justifyContent: "flex-end" }}
        >
          <Animated.View
            onLayout={(e) => distance.setValue(e.nativeEvent.layout.height)}
            style={[{ maxHeight: "100%" }, motion]}
          >
            <View
              style={{ maxHeight: "100%", display: active ? "none" : "flex" }}
            >
              <SheetPanel {...panel} form close={close} />
            </View>
            {active && <SheetPanel {...active} form />}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Overlay>
  );
}

export function Sheet({
  visible = true,
  prompt,
  ...panel
}: Panel & {
  visible?: boolean;
  prompt?: Panel;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useContext(ReduceMotion);
  const [offset] = useState(() => new Animated.Value(reduce ? 0 : 26));
  const active = prompt || panel;
  useEffect(() => {
    if (!visible || reduce) {
      offset.setValue(0);
      return;
    }
    offset.setValue(26);
    const rise = Animated.timing(offset, {
      toValue: 0,
      duration: timing.panelMs,
      useNativeDriver: true,
    });
    rise.start();
    return () => rise.stop();
  }, [offset, visible, reduce, prompt]);
  if (!visible) return null;
  return (
    <Overlay
      close={() => {
        if (!active.busy) active.close();
      }}
    >
      <KeyboardAvoidingView
        enabled={Platform.OS==="ios"}
        behavior="padding"
        style={{
          flex: 1,
          backgroundColor: c.backdrop,
          paddingTop: insets.top + sizes.gap,
          paddingHorizontal: Math.max(insets.left, insets.right),
        }}
      >
        <Pressable
          accessible={false}
          disabled={active.busy}
          style={StyleSheet.absoluteFill}
          onPress={active.close}
        />
        <Animated.View
          accessibilityViewIsModal
          pointerEvents="box-none"
          style={{
            flex: 1,
            justifyContent: "flex-end",
            transform: [{ translateY: offset }],
          }}
        >
          {/* Keep form inputs and picker state mounted during a confirmation. */}
          <View
            pointerEvents="box-none"
            style={{ maxHeight: "100%", display: prompt ? "none" : "flex" }}
          >
            <SheetPanel {...panel} />
          </View>
          {prompt && <SheetPanel {...prompt} />}
        </Animated.View>
      </KeyboardAvoidingView>
    </Overlay>
  );
}

type Action = {
  text: string;
  style?: "cancel" | "destructive";
  onPress?: () => void;
};
type Show = (title: string, message?: string, actions?: Action[]) => void;

function PromptText({ message }: { message: string }) {
  useContext(ThemeMode);
  return <Text style={s.body}>{message}</Text>;
}
export function usePrompt() {
  const [prompt, setPrompt] = useState<Panel>();
  const show = useCallback<Show>(
    (title, message, actions = [{ text: "OK" }]) => {
      Keyboard.dismiss();
      let dismissed = false;
      const close = () => {
        dismissed = true;
        setPrompt(undefined);
      };
      setPrompt({
        title,
        close,
        children: (
          <>
            {!!message && <PromptText message={message} />}
            {actions.map((action, i) => (
              <Button
                key={action.text}
                label={action.text}
                primary={
                  i === actions.length - 1 && action.style !== "destructive"
                }
                destructive={action.style === "destructive"}
                onPress={() => {
                  if (dismissed) return;
                  close();
                  action.onPress?.();
                }}
              />
            ))}
          </>
        ),
      });
    },
    [],
  );
  return [show, prompt] as const;
}

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);
function Toast({ message, clear }: { message: string; clear: () => void }) {
  const insets = useSafeAreaInsets();
  const reduce = useContext(ReduceMotion);
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
    const sequence = Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: reduce ? 0 : timing.feedbackMs,
        useNativeDriver: true,
      }),
      Animated.delay(3000),
      Animated.timing(opacity, {
        toValue: 0,
        duration: reduce ? 0 : timing.feedbackMs,
        useNativeDriver: true,
      }),
    ]);
    sequence.start(({ finished }) => {
      if (finished) clear();
    });
    return () => sequence.stop();
  }, [message, opacity, reduce, clear]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        alignSelf: "center",
        top: insets.top + 12,
        maxWidth: "90%",
        padding: 16,
        borderRadius: radius.media,
        backgroundColor: c.ink,
        opacity,
      }}
    >
      <Text style={[s.label, { color: c.canvas }]}>{message}</Text>
    </Animated.View>
  );
}
const DialogContext = createContext<Show | null>(null);
export function DialogProvider({ children }: { children: ReactNode }) {
  useContext(ThemeMode); // Repaint an open dialog when the system theme changes.
  const [show, prompt] = usePrompt();
  const [toast, announce] = useState("");
  const clear = useCallback(() => announce(""), []);
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    return () => listener.remove();
  }, []);
  return (
    <ReduceMotion.Provider value={reduce}>
      <DialogContext.Provider value={show}>
        <ToastContext.Provider value={announce}>
          <OverlayHost>
            {children}
            {prompt && <Sheet {...prompt} />}
          </OverlayHost>
          {!!toast && <Toast message={toast} clear={clear} />}
        </ToastContext.Provider>
      </DialogContext.Provider>
    </ReduceMotion.Provider>
  );
}
export function useDialog() {
  return useContext(DialogContext)!;
}
