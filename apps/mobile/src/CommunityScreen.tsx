import { surfaceRadius } from "../../../packages/shared/design";
import { useCallback, useContext, type ReactNode } from "react";
import { BackHandler, View, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect, type Href } from "expo-router";
import { X } from "lucide-react-native";
import { MainHeader, type HeaderQuery } from "./Search";
import { PageHeader, HeaderButton, BackButton } from "./Headers";
import { communityColors, contentInset } from "./design";
import { useDockInset } from "./GlassDock";
import { SessionContext } from "./session";
import { s, palette as c, pageFrame } from "../ui";
export function useBack(fallback?: Href, intercept?: () => void) {
  const { teacher } = useContext(SessionContext)!;
  const back = useCallback(() => {
    if (intercept) intercept();
    else if (router.canGoBack()) router.back();
    else router.replace(fallback ?? (teacher ? "/instructor" : "/"));
  }, [teacher, fallback, intercept]);
  useFocusEffect(
    useCallback(() => {
      if (!intercept && (!fallback || router.canGoBack())) return;
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          back();
          return true;
        },
      );
      return () => subscription.remove();
    }, [back, intercept, fallback]),
  );
  return back;
}
export function CommunityScreen({
  children,
  title,
  search,
  close = false,
  fullWidth = false,
  footer,
  actions,
}: {
  children: ReactNode;
  title?: string;
  search?: HeaderQuery;
  close?: boolean;
  fullWidth?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const safe = useSafeAreaInsets();
  const bottom = Math.max(useDockInset(), safe.bottom);
  const back = useBack();
  const frame = fullWidth ? { width: "100%" as const } : pageFrame;
  const inset = {
    paddingLeft: safe.left + contentInset,
    paddingRight: safe.right + contentInset,
  };
  return (
    <View style={[s.fill, { backgroundColor: c.canvas, paddingTop: safe.top }]}>
      {title ? (
        <MainHeader
          search={search}
          detail={
            <PageHeader title={title} category={title} back={back}>
              {actions}
            </PageHeader>
          }
        />
      ) : (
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
              borderRadius: surfaceRadius,
              backgroundColor: communityColors[c.mode].secondary,
            }}
          >
            {close ? (
              <HeaderButton subtle icon={X} label="Close" action={back} />
            ) : (
              <BackButton action={back} />
            )}
          </View>
          {actions}
        </View>
      )}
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
