import { QuickPress } from "./QuickActions";
import React, { useState } from "react";
import { Animated, View, Pressable, TextInput, Keyboard } from "react-native";
import { router } from "expo-router";
import { Search, X, ChevronRight, Clock3 } from "lucide-react-native";
import { searchCategory, type Source } from "../../../packages/shared/search";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { Text } from "../Type";
import { s, Button, palette as c } from "../ui";
import { Category } from "./Category";
import { Sheet } from "./Sheet";
import { Reveal, usePressScale } from "./Motion";
import { DashboardHeader, HeaderButton, StickyHeader } from "./Headers";
import { motion, layout, radius, symbols, elevation } from "./design";

export function SuggestionRow({
  title,
  subtitle,
  category,
  open,
  recent = false,
}: {
  title: string;
  subtitle?: string;
  category: string;
  open: () => void;
  recent?: boolean;
}) {
  return (
    <QuickPress
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        {
          paddingVertical: 10,
          opacity: pressed ? motion.pressedOpacity : 1,
          gap: 14,
          minHeight: 64,
        },
      ]}
    >
      {recent ? (
        <Clock3 size={22} color={c.muted} />
      ) : (
        <Category name={category} size={46} />
      )}
      <View style={[s.fill, { gap: 3 }]}>
        <Text numberOfLines={1} style={s.label}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={2} style={s.note}>
            {subtitle}
          </Text>
        )}
      </View>
      <ChevronRight
        size={symbols.small}
        color={c.muted}
        strokeWidth={symbols.stroke}
      />
    </QuickPress>
  );
}
export type HeaderQuery = {
  placeholder: string;
  category:
    | "Classes"
    | "Students"
    | "Grades"
    | "Instructors"
    | "Messages"
    | "Users"
    | "Questions";
  roomId?: string;
};

export function ResultsField({
  value,
  change,
  placeholder,
  expanded,
  onExpand,
  submit,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
  expanded: boolean;
  onExpand: (value: boolean) => void;
  submit: () => void;
}) {
  return expanded ? (
    <Reveal>
      <SearchField
        value={value}
        change={change}
        placeholder={placeholder}
        escape={() => onExpand(false)}
        submit={submit}
        collapsible
      />
    </Reveal>
  ) : (
    <SearchPill label={value || placeholder} open={() => onExpand(true)} />
  );
}

export function SearchPill({
  label,
  open,
}: {
  label: string;
  open: () => void;
}) {
  const { scale, press } = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={open}
        style={({ pressed }) => [
          s.row,
          elevation(c),
          {
            backgroundColor: c.paper,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: c.line,
            paddingHorizontal: 14,
            justifyContent: "center",
            minHeight: layout.field,
            gap: 9,
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <Search size={20} strokeWidth={symbols.stroke} color={c.ink} />
        <Text numberOfLines={1} style={[s.label, { flexShrink: 1 }]}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function MainHeader({
  dashboard,
  detail,
  search = !detail,
  children,
  overlay,
  raised,
}: {
  dashboard?: React.ComponentProps<typeof DashboardHeader>;
  detail?: React.ReactNode;
  search?: boolean | HeaderQuery;
  children?: React.ReactNode;
  overlay?: boolean;
  raised?: boolean;
}) {
  return (
    <StickyHeader overlay={overlay} raised={raised}>
      {detail ?? (dashboard && <DashboardHeader {...dashboard} />)}
      {search && (
        <SearchPill
          label={search === true ? "Search Cogni" : search.placeholder}
          open={() =>
            router.push({
              pathname: "/search",
              params:
                search === true
                  ? {}
                  : { category: search.category, roomId: search.roomId },
            })
          }
        />
      )}
      {children}
    </StickyHeader>
  );
}

export function SearchField({
  submit,
  value,
  change,
  placeholder,
  escape,
  autoFocus = true,
  collapsible = false,
}: {
  collapsible?: boolean;
  autoFocus?: boolean;
  value: string;
  change: (value: string) => void;
  placeholder: string;
  submit?: () => void;
  escape: () => void;
}) {
  const [focused, focus] = useState(false);
  const input = React.useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <View
      style={[
        s.row,
        {
          borderWidth: 1,
          borderColor: focused ? c.accent : c.border,
          borderRadius: radius.pill,
          paddingLeft: 14,
          paddingRight: 6,
          backgroundColor: c.paper,
        },
      ]}
    >
      <Search size={20} strokeWidth={symbols.stroke} color={c.ink} />
      <TextInput
        ref={input}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        selectionColor={c.accent}
        autoFocus={autoFocus}
        keyboardAppearance={c.mode}
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
        value={value}
        onChangeText={change}
        style={[
          s.input,
          s.fill,
          {
            outlineWidth: 0,
            borderWidth: 0,
            paddingHorizontal: 0,
            backgroundColor: "transparent",
          },
        ]}
        returnKeyType="search"
        onSubmitEditing={submit || Keyboard.dismiss}
        onKeyPress={(e) => {
          if (e.nativeEvent.key === "Escape") escape();
        }}
      />
      {(!!value || collapsible) && (
        <HeaderButton
          label={value ? "Clear search" : "Close search"}
          icon={X}
          action={() => {
            if (!value) return escape();
            change("");
            input.current?.focus();
          }}
        />
      )}
    </View>
  );
}

export function BankSearch<T>({
  dismiss,
  source,
  select,
  placeholder,
}: {
  dismiss: () => void;
  source: Source<T>;
  select: (value: T) => void;
  placeholder: string;
}) {
  const bar = useSuggestions(source);
  React.useEffect(() => {
    bar.focus(true);
  }, []);
  function close() {
    Keyboard.dismiss();
    bar.focus(false);
    dismiss();
  }
  return (
    <Sheet title="Search questions" close={close}>
      <SearchField
        value={bar.text}
        change={bar.change}
        placeholder={placeholder}
        escape={close}
      />
      {!!bar.message && <Text style={s.note}>{bar.message}</Text>}
      {bar.failed && <Button label="Retry search" onPress={bar.retry} />}
      {bar.items.map((item, index) => (
        <SuggestionRow
          key={index}
          title={item.title}
          subtitle={item.detail}
          category={searchCategory(item.detail)}
          open={() => {
            close();
            select(item.value);
          }}
        />
      ))}
    </Sheet>
  );
}
