import { controlRadius } from "../../../packages/shared/design";
import { useState } from "react";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { Text } from "../Type";
import { palette as c } from "../palette";

type FieldProps = TextInputProps & {
  label: string;
  issue?: string;
  password?: boolean;
};

export function AuthField({ label, issue, password, ...input }: FieldProps) {
  const [focused, focus] = useState(false);
  const [visible, reveal] = useState(false);
  const lifted = focused || !!input.value;
  const Icon = visible ? EyeOff : Eye;
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: 62,
          borderRadius: controlRadius,
          borderWidth: focused ? 2 : 1,
          borderColor: issue ? c.danger : focused ? c.ink : c.strong,
          paddingHorizontal: focused ? 12 : 13,
        }}
      >
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Text
            pointerEvents="none"
            style={{
              position: "absolute",
              top: lifted ? 7 : undefined,
              fontSize: lifted ? 12 : 16,
              color: c.muted,
            }}
          >
            {label}
          </Text>
          <TextInput
            accessibilityLabel={label}
            autoCorrect={false}
            autoCapitalize="none"
            secureTextEntry={password && !visible}
            onFocus={() => focus(true)}
            onBlur={() => focus(false)}
            selectionColor={c.accent}
            style={{
              color: c.ink,
              padding: 0,
              paddingTop: 17,
              minHeight: 58,
              fontSize: 16,
              fontFamily: "Figtree_400Regular",
            }}
            {...input}
          />
        </View>
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "Hide password" : "Show password"}
            onPress={() => reveal(!visible)}
            style={{
              width: 44,
              height: 44,
              justifyContent: "center",
              alignItems: "center",
              marginRight: -8,
            }}
          >
            <Icon color={c.ink} size={21} />
          </Pressable>
        )}
      </View>
      {!!issue && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {issue}
        </Text>
      )}
    </View>
  );
}
