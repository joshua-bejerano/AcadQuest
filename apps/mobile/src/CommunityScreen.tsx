import { useContext, type ReactNode } from "react";
import { View, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { X } from "lucide-react-native";
import { HeaderButton, BackButton } from "./Headers";
import { communityColors, contentInset } from "./design";
import {useDockInset} from "./GlassDock";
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
  fullWidth = false,
  footer,
  actions,
}: {
  children: ReactNode;
  close?: boolean;
  fullWidth?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const safe = useSafeAreaInsets();
  const bottom=Math.max(useDockInset(),safe.bottom);
  const back = useBack();
  const frame = fullWidth ? { width: "100%" as const } : pageFrame;
  const inset = {
    paddingLeft: safe.left + contentInset,
    paddingRight: safe.right + contentInset,
  };
  return (
    <View style={[s.fill, { backgroundColor: c.canvas, paddingTop: safe.top }]}>
      <View
        style={[
          frame,
          s.row,
          {
            justifyContent: "space-between",
            ...inset,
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
          {close?<HeaderButton subtle icon={X} label="Close" action={back}/>:<BackButton action={back}/>}
        </View>
        {actions}
      </View>
      <ScrollView
        style={s.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          frame,
          {
            flexGrow: 1,
            ...inset,
            paddingTop: 14,
            paddingBottom: footer ? 24 : bottom + 24,
            gap: 24,
          },
        ]}
      >
        {children}
      </ScrollView>
      {footer && (
        <View
          style={[
            frame,
            {
              ...inset,
              paddingTop: 16,
              borderTopWidth: 1,
              borderColor: communityColors[c.mode].divider,
              paddingBottom: Math.max(bottom, 14),
            },
          ]}
        >
          {footer}
        </View>
      )}
    </View>
  );
}
