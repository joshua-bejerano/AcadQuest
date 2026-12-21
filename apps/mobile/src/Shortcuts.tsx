import { Children, type ReactNode } from "react";
import { View, Pressable, useWindowDimensions, StyleSheet } from "react-native";
import { SvgXml } from "react-native-svg";
import { icons } from "../../../packages/shared/navigation";
import { illustration } from "../../../packages/shared/illustrations";
import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { s, palette as c } from "../ui";

export function Shortcuts({
  links,
  visit,
  children,
  context,
}: {
  links: readonly string[];
  visit: (name: string) => void;
  children: ReactNode;
  context?: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const columns =
    width / fontScale >= 620 ? 3 : width / fontScale >= 308 ? 2 : 1;
  return (
    <View style={{ gap: 32 }}>
      <View style={{ gap: sizes.rowGap }}>
        <Text accessibilityRole="header" style={s.heading}>
          Quick Links
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {links.map((name) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              onPress={() => visit(name)}
              style={({ pressed }) => ({
                width: `${100 / columns}%`,
                flexDirection: "row",
                alignItems: "center",
                minHeight: 60,
                paddingVertical: 12,
                paddingRight: 8,
                gap: 8,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderColor: c.line,
                opacity: pressed ? 0.68 : 1,
              })}
            >
              <SvgXml xml={illustration(icons[name])} width={28} height={28} />
              <Text style={[s.label, { flex: 1, fontSize: sizes.detail }]}>
                {name}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: sizes.gap }}>
        <Text accessibilityRole="header" style={s.heading}>
          Quick Actions
        </Text>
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
