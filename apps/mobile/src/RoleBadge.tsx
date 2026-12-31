import { View } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { radius } from "./design";
export function RoleBadge({ role }: { role: string }) {
  return role ? (
    <View
      style={{
        backgroundColor: c.selected,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: radius.field,
        alignSelf: "center",
      }}
    >
      <Text
        style={{
          fontWeight: "600",
          fontSize: 12,
          lineHeight: 16,
          color: c.ink,
        }}
      >
        {role}
      </Text>
    </View>
  ) : null;
}
export function MemberName({ name, role }: { name: string; role: string }) {
  return (
    <View style={[s.row, { gap: 8, flexWrap: "wrap" }]}>
      <Text style={[s.label, { flexShrink: 1 }]}>{name}</Text>
      <RoleBadge role={role} />
    </View>
  );
}
