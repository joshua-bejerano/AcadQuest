import { QuickPress } from "./QuickActions";
import { Children, type ReactNode } from "react";
import { View, ScrollView, useWindowDimensions } from "react-native";
import { Category } from "./Category";
import { typography as t, layout } from "./design";
import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { palette as c } from "../ui";

export function Shortcuts({
  links,
  visit,
  children,
  feed,
  context,
}: {
  links: readonly string[];
  visit: (name: string) => void;
  children: ReactNode;
  feed?: ReactNode;
  context?: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const size = Math.max(
    76 * fontScale,
    (Math.min(width, layout.nativePageWidth) - 2 * layout.gutter) /
      Math.min(4, links.length),
  );
  return (
    <View style={{ gap: layout.sectionGap }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{
          flexGrow: 0,
          marginHorizontal: -layout.gutter,
          borderBottomWidth: 1,
          borderColor: c.line,
        }}
        contentContainerStyle={{ paddingHorizontal: layout.gutter }}
      >
        {links.map((name) => (
          <QuickPress
            key={name}
            accessibilityRole="button"
            onPress={() => visit(name)}
            style={({ pressed }) => ({
              minWidth: size,
              paddingHorizontal: 4,
              paddingBottom: 10,
              alignItems: "center",
              gap: 5,
              borderBottomWidth: 3,
              borderBottomColor: pressed ? c.accent : "transparent",
            })}
          >
            <Category name={name} size={layout.category} />
            <Text style={[t.caption, { fontWeight: "500" }]}>{name}</Text>
          </QuickPress>
        ))}
      </ScrollView>
      {feed}
      <View style={{ gap: 12 }}>
        {context}
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: sizes.rowGap }}
        >
          {Children.toArray(children).map((action, i) => (
            <View key={i} style={{ flexBasis: 172, flexGrow: 1 }}>
              {action}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
