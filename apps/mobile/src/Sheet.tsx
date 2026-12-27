import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { ThemeMode } from "../palette";
import { radius } from "./design";
import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { HeaderButton } from "./Headers";
import { Button } from "./controls";

type Panel = {
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
  closeLabel?: string;
};

function SheetPanel({ title, close, children, busy, closeLabel }: Panel) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        width: "100%",
        maxWidth: 600,
        maxHeight: "100%",
        alignSelf: "center",
        backgroundColor: c.raised,
        borderColor: c.line,
        borderWidth: StyleSheet.hairlineWidth,
        borderTopLeftRadius: radius.sheet,
        borderTopRightRadius: radius.sheet,
        overflow: "hidden",
      }}
    >
      <View
        style={[
          s.row,
          {
            paddingLeft: busy ? 12 : 64,
            paddingRight: 12,
            paddingVertical: 8,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderColor: c.line,
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[s.label, s.fill, { textAlign: "center" }]}
        >
          {title}
        </Text>
        {!busy && (
          <HeaderButton label={closeLabel || "Close"} icon={X} action={close} />
        )}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: sizes.gutter,
          paddingBottom: Math.max(insets.bottom + 12, 24),
          gap: sizes.gap,
        }}
      >
        {children}
      </ScrollView>
    </View>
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
      duration: 210,
      useNativeDriver: true,
    });
    rise.start();
    return () => rise.stop();
  }, [offset, visible, reduce, prompt]);
  if (!visible) return null;
  return (
    <Modal
      transparent
      visible
      animationType={reduce ? "none" : "fade"}
      statusBarTranslucent
      onRequestClose={() => {
        if (!active.busy) active.close();
      }}
      supportedOrientations={["portrait", "landscape"]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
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
    </Modal>
  );
}

type Action = {
  text: string;
  style?: "cancel" | "destructive";
  onPress?: () => void;
};
type Show = (title: string, message?: string, actions?: Action[]) => void;

// Sheets and full-screen readers own their prompts so they appear above
// the current native presentation, including when the keyboard is open.
function PromptText({ message }: { message: string }) {
  useContext(ThemeMode);
  return <Text style={s.body}>{message}</Text>;
}
export function usePrompt() {
  const [prompt, setPrompt] = useState<Panel>();
  const show = useCallback<Show>(
    (title, message, actions = [{ text: "OK" }]) => {
      Keyboard.dismiss();
      const close = () => setPrompt(undefined);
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

export const ReduceMotion = createContext(true);
const DialogContext = createContext<Show | null>(null);
export function DialogProvider({ children }: { children: ReactNode }) {
  useContext(ThemeMode); // Repaint an open dialog when the system theme changes.
  const [show, prompt] = usePrompt();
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
        {children}
        {prompt && <Sheet {...prompt} />}
      </DialogContext.Provider>
    </ReduceMotion.Provider>
  );
}
export function useDialog() {
  return useContext(DialogContext)!;
}
