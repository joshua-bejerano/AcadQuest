import React, {
  createContext,
  useState,
  useRef,
  useLayoutEffect,
  useContext,
} from "react";
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  StyleSheet,
  Keyboard,
} from "react-native";
import { useIsFocused } from "expo-router";
import { Search, X, ChevronRight } from "lucide-react-native";
import { floatingShadow, sizes } from "../../../packages/shared/design";
import type { Source } from "../../../packages/shared/search";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { HeaderButton } from "./Headers";

type Layer = {
  root: React.RefObject<React.ComponentRef<typeof View> | null>;
  show: (panel: React.ReactNode) => void;
  height: number;
};
const LayerContext = createContext<Layer | null>(null);

// Render above the scroll view so rows outside the header remain tappable on Android.
export function SearchSurface({ children }: { children: React.ReactNode }) {
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const [panel, show] = useState<React.ReactNode>(null);
  const [height, measure] = useState(0);
  const layer = React.useMemo(() => ({ root, show, height }), [height]);
  return (
    <View
      ref={root}
      collapsable={false}
      style={s.fill}
      onLayout={(e) => measure(e.nativeEvent.layout.height)}
    >
      <LayerContext.Provider value={layer}>{children}</LayerContext.Provider>
      {panel}
    </View>
  );
}

export function SearchBar<T>({
  source,
  select,
  placeholder = "Search classes",
}: {
  source: Source<T>;
  select: (item: T) => void;
  placeholder?: string;
}) {
  const field = useRef<React.ComponentRef<typeof View>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [bounds, resize] = useState({ width: 0, height: 0, y: 0 });
  const layer = useContext(LayerContext)!;
  const bar = useSuggestions(source);
  const [focused, focus] = useState(false);
  const visible = useIsFocused() && bar.open;
  const choose = (value: T) => {
    bar.change("");
    input.current?.blur();
    select(value);
  };
  useLayoutEffect(() => {
    if (!visible || !layer.root.current) return;
    let live = true;
    const close = () => input.current?.blur();
    const sub = Keyboard.addListener("keyboardDidHide", close);
    field.current?.measureLayout(layer.root.current, (left, y, width, h) => {
      if (!live) return;
      const top = y + h + 6;
      layer.show(
        <>
          <Pressable
            accessible={false}
            onPress={close}
            style={[StyleSheet.absoluteFill, { top: y + h }]}
          />
          <View
            style={{
              position: "absolute",
              top,
              left,
              width,
              maxHeight: Math.min(360, Math.max(64, layer.height - top - 8)),
              borderRadius: sizes.cardRadius,
              backgroundColor: c.paper,
              borderColor: c.border,
              borderWidth: 1,
              boxShadow: floatingShadow,
            }}
          >
            <ScrollView
              keyboardShouldPersistTaps="always"
              style={{ borderRadius: sizes.cardRadius }}
            >
              {!!bar.message && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[s.note, { padding: 16 }]}
                >
                  {bar.message}
                </Text>
              )}
              {bar.items.map(({ title, detail, value }, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  onPress={() => choose(value)}
                  style={({ pressed }) => [
                    s.row,
                    {
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                      borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
                      borderColor: c.line,
                      backgroundColor: pressed ? c.selected : "transparent",
                    },
                  ]}
                >
                  <View style={[s.fill, { gap: 4 }]}>
                    <Text numberOfLines={2} style={s.label}>
                      {title}
                    </Text>
                    <Text numberOfLines={2} style={s.note}>
                      {detail}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={c.muted} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </>,
      );
    });
    return () => {
      live = false;
      sub.remove();
      layer.show(null);
    };
  }, [layer, bounds, visible, bar.items, bar.message, select, c.canvas]);
  return (
    <View
      ref={field}
      collapsable={false}
      onLayout={(e) => resize(e.nativeEvent.layout)}
      style={[
        s.row,
        {
          paddingLeft: 16,
          paddingRight: 6,
          gap: 0,
          borderRadius: 30,
          borderWidth: 1,
          borderColor: c.border,
          minHeight: sizes.touch,
        },
        focused && s.focusedInput,
      ]}
    >
      <Search size={20} strokeWidth={1.8} color={c.ink} />
      <TextInput
        ref={input}
        accessibilityLabel="Search"
        onFocus={() => {
          focus(true);
          bar.focus(true);
        }}
        onBlur={() => {
          focus(false);
          bar.focus(false);
        }}
        style={[
          s.input,
          s.fill,
          { borderWidth: 0, fontFamily: "Figtree_600SemiBold", padding: 10 },
        ]}
        maxLength={100}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        value={bar.text}
        onChangeText={bar.change}
        returnKeyType="search"
        autoCorrect={false}
        submitBehavior="submit"
        onSubmitEditing={() => {
          if (bar.items.length) choose(bar.items[0].value);
        }}
      />
      {!!bar.text && (
        <HeaderButton
          label="Clear search"
          icon={X}
          action={() => {
            bar.change("");
            input.current?.focus();
          }}
        />
      )}
    </View>
  );
}
