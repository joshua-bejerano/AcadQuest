import {motion} from "../design";
import { View, Pressable } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import {
  visibilityActions,
  visibilityLabel,
  type Resource,
} from "../../../../packages/shared/visibility";
import { Text } from "../../Type";
import { s, palette as c } from "../../ui";
import type { Action } from "./Management";

export function availability(item: Resource, state: string) {
  return [visibilityLabel(item), state].filter(Boolean).join(" · ");
}
export function VisibilityControls({
  item,
  noun,
  act,
}: {
  item: Resource;
  noun: string;
  act: Action;
}) {
  return (
    <View style={[s.row, { flexWrap: "wrap" }]}>
      {visibilityActions(item, noun).map(({ label, payload }) => {
        const Icon = payload.hidden ? EyeOff : Eye;
        return (
          <Pressable
            key={payload.scope}
            accessibilityRole="button"
            onPress={() => act("visibility", payload)}
            style={({ pressed }) => [
              s.row,
              {
                gap: 6,
                minHeight: 44,
                paddingHorizontal: 4,
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            <Icon color={c.ink} size={18} strokeWidth={1.8} />
            <Text
              style={[
                s.label,
                { fontSize: 14, textDecorationLine: "underline" },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
