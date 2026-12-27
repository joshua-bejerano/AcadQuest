import { useContext, useState, type ComponentProps } from "react";
import {
  ActionSheetIOS,
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
  type PressableProps,
} from "react-native";
import { Link } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeMode, palette as c } from "../palette";
import { Text } from "../Type";
import { communityColors, radius, typography } from "./design";

export type QuickAction = {
  label: string;
  icon?: ComponentProps<typeof Link.MenuAction>["icon"];
  run: () => void;
  confirmation?: string;
};
function choose(action: QuickAction) {
  if (action.confirmation)
    Alert.alert(action.label + "?", action.confirmation, [
      { text: "Cancel", style: "cancel" },
      { text: action.label, style: "destructive", onPress: action.run },
    ]);
  else action.run();
}
export function useActionSheet() {
  const [actions, set] = useState<QuickAction[]>([]);
  function show(options: QuickAction[]) {
    Keyboard.dismiss();
    void Haptics.selectionAsync().catch(() => {});
    if (Platform.OS !== "ios") return set(options);
    const destructive = options.findIndex((x) => !!x.confirmation);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...options.map((x) => x.label), "Cancel"],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: destructive < 0 ? undefined : destructive,
        userInterfaceStyle: c.mode,
      },
      (index) => {
        if (options[index]) choose(options[index]);
      },
    );
  }
  return {
    show,
    sheet: actions.length ? (
      <ActionSheet actions={actions} close={() => set([])} />
    ) : null,
  };
}
function ActionSheet({
  actions,
  close,
}: {
  actions: QuickAction[];
  close: () => void;
}) {
  const inset = useSafeAreaInsets();
  const colors = communityColors[useContext(ThemeMode)];
  return (
    <Modal animationType="fade" transparent onRequestClose={close}>
      <Pressable
        accessible={false}
        onPress={close}
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: c.backdrop,
          padding: 12,
          paddingBottom: Math.max(12, inset.bottom),
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: c.raised,
            borderRadius: radius.feature,
            maxHeight: "85%",
          }}
        >
          <ScrollView>
            {actions.map((action) => (
              <Pressable
                accessibilityRole="button"
                key={action.label}
                onPress={() => {
                  close();
                  choose(action);
                }}
                style={{
                  padding: 18,
                  borderBottomWidth: 0.5,
                  borderColor: colors.divider,
                }}
              >
                <Text
                  style={[
                    typography.label,
                    {
                      textAlign: "center",
                      color: action.confirmation ? c.danger : c.accent,
                    },
                  ]}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={close}
          style={{
            marginTop: 10,
            padding: 18,
            backgroundColor: c.raised,
            borderRadius: radius.feature,
          }}
        >
          <Text
            style={[typography.label, { textAlign: "center", color: c.accent }]}
          >
            Cancel
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
// Keep functional Pressable styles out of Link.Trigger's style merging.
function Trigger({
  surface,
  onPress,
}: {
  surface: PressableProps;
  onPress?: PressableProps["onPress"];
}) {
  return <Pressable {...surface} onPress={onPress} />;
}
export function QuickPress({
  actions = [],
  onPress,
  viewLabel = "View",
  ...props
}: Omit<PressableProps, "onPress"> & {
  actions?: QuickAction[];
  onPress?: () => void;
  viewLabel?: string;
}) {
  const { show, sheet } = useActionSheet();
  if (!onPress || props.disabled)
    return <Pressable {...props} onPress={onPress} />;
  const options: QuickAction[] = [
    { label: viewLabel, icon: "eye", run: onPress },
    ...actions,
  ];
  if (Platform.OS === "ios")
    return (
      <Link
        href="./"
        asChild
        onPress={(event) => {
          // These cards already own their navigation and selection state.
          event.preventDefault();
          onPress();
        }}
      >
        <Link.Trigger>
          <Trigger surface={props} />
        </Link.Trigger>
        <Link.Menu>
          {options.map((action) => (
            <Link.MenuAction
              key={action.label}
              icon={action.icon}
              destructive={!!action.confirmation}
              onPress={() => choose(action)}
            >
              {action.label}
            </Link.MenuAction>
          ))}
        </Link.Menu>
      </Link>
    );
  return (
    <>
      <Pressable
        {...props}
        onPress={onPress}
        onLongPress={() => show(options)}
      />
      {sheet}
    </>
  );
}
