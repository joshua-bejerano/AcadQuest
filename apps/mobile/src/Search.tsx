import { QuickPress } from "./QuickActions";
import React, { useState } from "react";
import { View, Pressable, TextInput, Keyboard } from "react-native";
import { router } from "expo-router";
import { Search, X, ChevronRight, Clock3 } from "lucide-react-native";
import { searchCategory, type Source } from "../../../packages/shared/search";
import { useSuggestions } from "../../../packages/shared/useSuggestions";
import { Text } from "../Type";
import { s, Button, palette as c } from "../ui";
import { Category } from "./Category";
import { Sheet } from "./Sheet";
import { HeaderButton } from "./Headers";
import { layout, radius, symbols, elevation } from "./design";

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
          transform: [{ scale: pressed ? 0.98 : 1 }],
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
        <Text numberOfLines={1} style={s.label}>{title}</Text>
        {!!subtitle && <Text numberOfLines={2} style={s.note}>{subtitle}</Text>}
      </View>
      <ChevronRight
        size={symbols.small}
        color={c.muted}
        strokeWidth={symbols.stroke}
      />
    </QuickPress>
  );
}
function SearchPill({
  label,
  open,
  flat,
}: {
  flat?: boolean;
  label: string;
  open: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={open}
      style={({ pressed }) => [
        s.row,
        !flat && elevation(c),
        {
          backgroundColor: c.paper,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: c.line,
          paddingHorizontal: 14,
          justifyContent: "center",
          minHeight: layout.field,
          gap: 9,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Search size={20} strokeWidth={symbols.stroke} color={c.ink} />
      <Text numberOfLines={1} style={s.label}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SearchBar({ classes = false }: { classes?: boolean }) {
  return (
    <SearchPill
      flat={classes}
      label={classes ? "Search classes" : "Search Cogni"}
      open={() =>
        router.push({
          pathname: "/search",
          params: classes ? { category: "Classes" } : {},
        })
      }
    />
  );
}

export function SearchField({
  submit,
  value,
  change,
  placeholder,
  escape,
}: {
  value: string;
  change: (value: string) => void;
  placeholder: string;
  submit?:()=>void;
  escape: () => void;
}) {
  const input = React.useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <View
      style={[
        s.row,
        {
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radius.media,
          paddingLeft: 14,
          paddingRight: 6,
          backgroundColor: c.paper,
        },
      ]}
    >
      <Search size={20} strokeWidth={symbols.stroke} color={c.ink} />
      <TextInput
        ref={input}
        selectionColor={c.accent}
        autoFocus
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
        onSubmitEditing={submit||Keyboard.dismiss}
        onKeyPress={(e) => {
          if (e.nativeEvent.key === "Escape") escape();
        }}
      />
      {!!value && (
        <HeaderButton
          label="Clear search"
          icon={X}
          action={() => {
            change("");
            input.current?.focus();
          }}
        />
      )}
    </View>
  );
}

export function BankSearch<T>({
  source,
  select,
  placeholder,
}: {
  source: Source<T>;
  select: (value: T) => void;
  placeholder: string;
}) {
  const [visible, show] = useState(false);
  const bar = useSuggestions(source);
  function close() {
    Keyboard.dismiss();
    bar.focus(false);
    show(false);
  }
  return (
    <>
      <SearchPill
        label={placeholder}
        open={() => {
          show(true);
          bar.focus(true);
        }}
      />
      {visible && (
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
      )}
    </>
  );
}
