import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Keyboard,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type PressableProps,
} from "react-native";
import {
  Archive,
  Eye,
  EyeOff,
  MessageCircle,
  Pencil,
  Share2,
  Trash2,
  UserRound,
  Users,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeMode, palette as c } from "../palette";
import { Text } from "../Type";
import { communityColors, motion, radius, symbols, typography } from "./design";
import { Overlay, ReduceMotion } from "./Overlay";
import { useDialog, Sheet } from "./Sheet";
import { previewLayout, type Bounds } from "./previewLayout";

const icons = {
  eye: Eye,
  "eye.slash": EyeOff,
  pencil: Pencil,
  person: UserRound,
  "person.2": Users,
  message: MessageCircle,
  trash: Trash2,
  "square.and.arrow.up": Share2,
  archivebox: Archive,
};
export type QuickAction = {
  label: string;
  icon?: keyof typeof icons;
  run: () => void;
  confirmation?: string;
};

function useChoose(close?: () => void) {
  const notify = useDialog();
  return (action: QuickAction) => {
    close?.();
    if (action.confirmation)
      notify(action.label + "?", action.confirmation, [
        { text: "Cancel", style: "cancel" },
        { text: action.label, style: "destructive", onPress: action.run },
      ]);
    else action.run();
  };
}

function Options({
  actions,
  choose,
}: {
  actions: QuickAction[];
  choose: (action: QuickAction) => void;
}) {
  const colors = communityColors[useContext(ThemeMode)];
  const chosen = useRef(false);
  return actions.map((action) => {
    const Icon = action.icon && icons[action.icon];
    const color = action.confirmation ? c.danger : c.ink;
    return (
      <Pressable
        key={action.label}
        accessibilityRole="button"
        onPress={() => {
          if (chosen.current) return;
          chosen.current = true;
          choose(action);
        }}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 50,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: pressed ? c.selected : c.raised,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: colors.divider,
        })}
      >
        <Text style={[typography.label, { flex: 1, color }]}>
          {action.label}
        </Text>
        {Icon && (
          <Icon
            size={symbols.control}
            strokeWidth={symbols.stroke}
            color={color}
          />
        )}
      </Pressable>
    );
  });
}
export function useActionSheet() {
  const [actions, set] = useState<QuickAction[]>([]);
  const close = () => set([]);
  const choose = useChoose(close);
  return {
    show(options: QuickAction[]) {
      Keyboard.dismiss();
      void Haptics.selectionAsync().catch(() => {});
      set(options);
    },
    sheet: actions.length ? (
      <Sheet title="Options" close={close}>
        <Options
          key={actions.map((a) => a.label).join("|")}
          actions={actions}
          choose={choose}
        />
      </Sheet>
    ) : null,
  };
}

function Preview({
  bounds,
  actions,
  close,
  children,
}: {
  bounds: Bounds;
  actions: QuickAction[];
  close: () => void;
  children: ReactNode;
}) {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useContext(ReduceMotion);
  const choose = useChoose();
  const [menuHeight, measure] = useState(actions.length * 50);
  const layout = previewLayout(
    bounds,
    {
      x: safe.left + 10,
      y: safe.top + 10,
      width: width - safe.left - safe.right - 20,
      height: height - safe.top - safe.bottom - 20,
    },
    menuHeight,
  );
  const exiting = useRef(false);
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));
  useEffect(() => {
    if (reduce) return progress.setValue(1);
    const lift = Animated.timing(progress, {
      toValue: 1,
      duration: motion.panelMs,
      useNativeDriver: true,
    });
    lift.start();
    return () => lift.stop();
  }, [progress, reduce]);
  function dismiss(action?: QuickAction) {
    if (exiting.current) return;
    exiting.current = true;
    const finish = () => {
      close();
      if (action) choose(action);
    };
    if (reduce) return finish();
    Animated.timing(progress, {
      toValue: 0,
      duration: motion.feedbackMs,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) finish();
    });
  }
  const interpolate = (from: number, to: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <Overlay ownAnimation close={() => dismiss()}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { opacity: progress, backgroundColor: c.backdrop },
        ]}
      >
        <Pressable
          accessible={false}
          onPress={() => dismiss()}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: "absolute",
          ...layout.card,
          width: bounds.width,
          height: bounds.height,
          transform: [
            { translateX: interpolate(bounds.x - layout.card.left, 0) },
            { translateY: interpolate(bounds.y - layout.card.top, 0) },
            { scale: interpolate(1, layout.scale) },
          ],
        }}
      >
        {children}
      </Animated.View>
      <Animated.ScrollView
        style={{
          opacity: progress,
          position: "absolute",
          ...layout.menu,
          backgroundColor: c.raised,
          borderRadius: radius.media,
        }}
        onContentSizeChange={(_, h) => {
          if (h > 0) measure(h);
        }}
        keyboardShouldPersistTaps="always"
      >
        <Options actions={actions} choose={dismiss} />
      </Animated.ScrollView>
    </Overlay>
  );
}


export function QuickPress({
  actions = [],
  onPress,
  viewLabel = "View",
  style,
  children,
  ...props
}: Omit<PressableProps, "onPress"> & {
  actions?: QuickAction[];
  onPress?: () => void;
  viewLabel?: string;
}) {
  const source = useRef<React.ComponentRef<typeof View>>(null);
  const size = useRef({ width: 0, height: 0 });
  const held = useRef(false);
  const [bounds, show] = useState<Bounds>();
  if (!onPress || props.disabled)
    return (
      <Pressable {...props} style={style} onPress={onPress}>
        {children}
      </Pressable>
    );
  function preview() {
    held.current = true;
    const view = source.current;
    view?.measureInWindow((x, y, w, h) => {
      if (!held.current || source.current !== view || !w || !h) return;
      const width = size.current.width || w,
        height = size.current.height || h;
      Keyboard.dismiss();
      void Haptics.selectionAsync().catch(() => {});
      show({ x: x + (w - width) / 2, y: y + (h - height) / 2, width, height });
    });
  }
  const idle = { pressed: false };
  return (
    <>
      <Pressable
        {...props}
        ref={source}
        collapsable={false}
        accessibilityActions={[
          ...(props.accessibilityActions ?? []),
          { name: "longpress", label: "Show options" },
        ]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "longpress") preview();
          else props.onAccessibilityAction?.(event);
        }}
        onLayout={(event) => {
          size.current = event.nativeEvent.layout;
          props.onLayout?.(event);
        }}
        onPressIn={(event) => {
          held.current = false;
          props.onPressIn?.(event);
        }}
        onPress={() => {
          if (!held.current) onPress();
        }}
        onTouchCancel={(event) => {
          held.current = false;
          props.onTouchCancel?.(event);
        }}
        onLongPress={preview}
        style={(state) => [
          typeof style === "function" ? style(state) : style,
          bounds ? { opacity: 0 } : state.pressed && typeof style !== "function" && {opacity: motion.pressedOpacity},
        ]}
      >
        {children}
      </Pressable>
      {bounds && (
        <Preview
          bounds={bounds}
          close={() => show(undefined)}
          actions={[
            {
              label: viewLabel,
              icon: viewLabel === "Message" ? "message" : "eye",
              run: onPress,
            },
            ...actions,
          ]}
        >
          <View
            style={[
              typeof style === "function" ? style(idle) : style,
              {
                shadowOpacity: 0,
                shadowRadius: 0,
                boxShadow: "none",
                elevation: 0,
                width: bounds.width,
                height: bounds.height,
                flexGrow: 0,
                flexShrink: 0,
                flexBasis: "auto",
                margin: 0,
              },
            ]}
          >
            {typeof children === "function" ? children(idle) : children}
          </View>
        </Preview>
      )}
    </>
  );
}
