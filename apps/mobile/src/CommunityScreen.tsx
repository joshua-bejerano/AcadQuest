import { useContext, type ReactNode } from "react";
import { View, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ArrowLeft, X } from "lucide-react-native";
import { HeaderButton } from "./Headers";
import { communityColors, contentInset } from "./design";
import { SessionContext } from "./session";
import { s, palette as c, pageFrame } from "../ui";
export function useBack() {
  const { teacher } = useContext(SessionContext)!;
  return () =>
    router.canGoBack()
      ? router.back()
      : router.replace(teacher ? "/instructor" : "/");
}
export function CommunityScreen({
  children,
  close = false,
  footer,
  actions,
}: {
  children: ReactNode;
  close?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const safe = useSafeAreaInsets();
  const back = useBack();
  return (
    <View style={[s.fill, { backgroundColor: c.canvas, paddingTop: safe.top }]}>
      <View
        style={[
          pageFrame,
          s.row,
          {
            justifyContent: "space-between",
            paddingHorizontal: contentInset,
            paddingVertical: 8,
          },
        ]}
      >
        <View
          style={{
            borderRadius: 24,
            backgroundColor: communityColors[c.mode].secondary,
          }}
        >
          <HeaderButton
            subtle
            label={close ? "Close" : "Back"}
            icon={close ? X : ArrowLeft}
            action={back}
          />
        </View>
        {actions}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          pageFrame,
          {
            flexGrow: 1,
            paddingHorizontal: contentInset,
            paddingTop: 14,
            paddingBottom: footer ? 32 : safe.bottom + 32,
            gap: 24,
          },
        ]}
      >
        {children}
      </ScrollView>
      {footer && (
        <View
          style={[
            pageFrame,
            {
              paddingHorizontal: contentInset,
              paddingTop: 16,
              borderTopWidth: 1,
              borderColor: communityColors[c.mode].divider,
              paddingBottom: Math.max(safe.bottom, 14),
            },
          ]}
        >
          {footer}
        </View>
      )}
    </View>
  );
}
