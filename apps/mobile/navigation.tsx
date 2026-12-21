import React, { useContext, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type ScrollView,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navigationPage, navigationParent } from "./navigation-pages";
import {
  useIsFocused,
  router,
  usePathname,
  useGlobalSearchParams,
} from "expo-router";
import { SvgXml } from "react-native-svg";
import { Check } from "lucide-react-native";
import { illustration } from "../../packages/shared/illustrations";
import {
  groups,
  studentGroups,
  icons,
  type Group,
} from "../../packages/shared/navigation";
import { Sheet } from "./src/Sheet";
import { Text } from "./Type";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { shadow, sizes } from "../../packages/shared/design";
import { pageFrame, palette as c } from "./ui";

import { SessionContext } from "./src/session";

const links = ["Learning", "Assessments", "Records"] as const;
const student = ["Home", ...links, "Profile"] as const;
const teaching = ["Dashboard", ...links, "Profile"] as const;
function NavArt({
  name,
  size = sizes.navCompactIcon,
}: {
  name: string;
  size?: number;
}) {
  return <SvgXml xml={illustration(icons[name])} width={size} height={size} />;
}
type ExitGuard = (proceed: () => void) => void;
const NavigationGuard = React.createContext<React.RefObject<
  ExitGuard | undefined
> | null>(null);
// A tab switch may leave its previous screen mounted. Give unsaved forms
// the same opportunity to cancel as a Back action.
export function useNavigationGuard(guard: ExitGuard | undefined) {
  const ref = useContext(NavigationGuard)!;
  const focused = useIsFocused();
  React.useLayoutEffect(() => {
    if (!focused || !guard) return;
    ref.current = guard;
    return () => {
      if (ref.current === guard) ref.current = undefined;
    };
  }, [ref, focused, guard]);
}
// Expo Router keeps tab screens mounted. Only explicit tab navigation requests
// a reset. Popping a detail screen leaves its parent at the previous offset.
export const TabDestination =
  React.createContext<React.RefObject<string> | null>(null);

export function useOpenTab() {
  const destination = useContext(TabDestination)!;
  return (url: Parameters<typeof router.navigate>[0] & string) => {
    destination.current = url.split("?")[0];
    router.navigate(url);
  };
}

export function usePageScroll(
  tab: string | undefined,
  focused: boolean,
  view?: string,
) {
  const destination = useContext(TabDestination)!;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  React.useLayoutEffect(() => {
    if (!focused || !tab || destination.current !== tab) return;
    destination.current = "";
    scroll.current?.scrollTo({ x: 0, y: 0, animated: false });
  }, [focused, tab, destination, view]);
  return scroll;
}
const ios = Platform.OS === "ios";
const nativeGlass =
  ios && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function NavigationFrame({
  children,
  instructor = false,
}: {
  children: React.ReactNode;
  instructor?: boolean;
}) {
  const { user, say, appearance, selected, filter } =
    useContext(SessionContext)!;
  const openTab = useOpenTab();
  const systemScheme = useColorScheme();
  const dark =
    appearance === "dark" ||
    (appearance === "system" && systemScheme === "dark");
  const guard = useRef<ExitGuard | undefined>(undefined);
  const path = usePathname();
  const items = instructor ? teaching : student;
  const params = useGlobalSearchParams<{
    section?: string;
    view?: string;
    type?: string;
  }>();
  const [menu, show] = useState<Group>();
  const pages = instructor ? groups : studentGroups;
  const page = navigationPage(path, instructor, params);
  const parent = navigationParent(page, instructor);
  const index = items.findIndex((name) => name === parent);
  const root = instructor
    ? [
        "/instructor",
        "/instructor/analytics",
        "/instructor/assessments",
        "/instructor/classes",
        "/instructor/activities",
        "/instructor/profile",
      ].includes(path)
    : [
        "/",
        "/classes",
        "/profile",
        "/tasks",
        "/rewards",
        "/all-lessons",
        "/my-grades",
      ].includes(path);
  function choose(name: string) {
    show(undefined);
    const go = () => visit(name);
    if (guard.current) guard.current(go);
    else if (name !== page || !root) go();
  }
  function visit(name: string) {
    say("");
    void Haptics.selectionAsync().catch(() => {});
    const kind = name === "Quizzes" ? "Quiz" : name === "Exams" ? "Exam" : "";
    if (instructor) {
      if (name === "Analytics") return openTab("/instructor/analytics");
      if (name === "Dashboard") return openTab("/instructor");
      if (name === "Profile") return openTab("/instructor/profile");
      if (name === "Classes") return openTab("/instructor/classes");
      if (name === "Activities") return openTab("/instructor/activities");
      if (name === "Question Banks")
        return openTab("/instructor/assessments?view=banks&type=");
      if (kind || name === "All assessments")
        return openTab(`/instructor/assessments?view=&type=${kind}`);
      return router.navigate({
        pathname: "/teaching-class",
        params: { roomId: selected || undefined, section: name },
      });
    }
    if (name === "Home") return openTab("/");
    if (name === "Profile") return openTab("/profile");
    if (name === "Classes") return openTab("/classes");
    if (name === "Lessons") return router.push("/all-lessons");
    if (name === "Grades") return router.push("/my-grades");
    if (name === "Rewards") return openTab("/rewards");
    filter("All");
    openTab(`/tasks?view=${name === "All tasks" ? "" : name}`);
  }
  const insets = useSafeAreaInsets();
  const [reduced, motion] = useState(true);
  const [opaque, transparency] = useState(ios);
  const [width, measure] = useState(0);
  const position = useRef(new Animated.Value(Math.max(index, 0))).current;
  const [fills] = useState(() =>
    items.map((_, i) => new Animated.Value(Number(i === index))),
  );
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(motion);
    if (ios)
      void AccessibilityInfo.isReduceTransparencyEnabled().then(transparency);
    const events = [
      AccessibilityInfo.addEventListener("reduceMotionChanged", motion),
      AccessibilityInfo.addEventListener(
        "reduceTransparencyChanged",
        transparency,
      ),
    ];
    return () => events.forEach((event) => event.remove());
  }, []);
  React.useLayoutEffect(() => {
    if (index < 0) return;
    // Jumping across tabs should never light up intermediate icons.
    fills.forEach((value, i) => {
      const toValue = Number(i === index);
      if (reduced) value.setValue(toValue);
      else
        Animated.timing(value, {
          toValue,
          duration: 180,
          useNativeDriver: true,
        }).start();
    });
    if (reduced) position.setValue(index);
    else
      Animated.spring(position, {
        toValue: index,
        stiffness: 550,
        damping: 45,
        mass: 0.85,
        overshootClamping: true,
        useNativeDriver: true,
      }).start();
  }, [index, reduced, position, fills]);
  const cell = width / items.length;
  return (
    <NavigationGuard.Provider value={guard}>
      <KeyboardAvoidingView
        enabled={!!user}
        behavior={ios ? "padding" : undefined}
        style={{ flex: 1, backgroundColor: c.canvas }}
      >
        <View style={{ flex: 1 }}>{children}</View>
        {!!user && (
          <View
            style={{
              paddingLeft: insets.left,
              paddingRight: insets.right,
              paddingBottom: Math.max(8, insets.bottom),
            }}
          >
            <View style={s.frame}>
              <View style={s.shadow}>
                <View style={[s.surface, { borderColor: c.border }]}>
                  {!opaque && nativeGlass ? (
                    <GlassView
                      glassEffectStyle="regular"
                      colorScheme={dark ? "dark" : "light"}
                      style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
                    />
                  ) : (
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: c.paper },
                      ]}
                    />
                  )}
                  <View
                    style={s.row}
                    onLayout={(e) => measure(e.nativeEvent.layout.width)}
                  >
                    <Animated.View
                      pointerEvents="none"
                      style={[
                        s.indicator,
                        {
                          width: cell,
                          backgroundColor: c.selected,
                          borderColor: c.border,
                          transform: [
                            { translateX: Animated.multiply(position, cell) },
                          ],
                        },
                      ]}
                    />
                    {items.map((name, i) => {
                      const active = i === index;
                      const fill = fills[i];
                      const group =
                        name === "Home" ||
                        name === "Dashboard" ||
                        name === "Profile"
                          ? undefined
                          : name;
                      return (
                        <Pressable
                          key={name}
                          accessibilityRole={group ? "button" : "tab"}
                          accessibilityState={{
                            selected: active,
                            expanded: group ? group === menu : undefined,
                          }}
                          accessibilityLabel={
                            active && group ? name + ", " + page : name
                          }
                          accessibilityHint={
                            group ? "Opens the " + group + " menu" : undefined
                          }
                          onPress={() => (group ? show(group) : choose(name))}
                          style={({ pressed }) => [
                            s.item,
                            group &&
                              (pressed || menu === group) && {
                                backgroundColor: c.selected,
                              },
                            pressed && { opacity: 0.62 },
                          ]}
                        >
                          <NavArt name={name} />
                          <Animated.Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            maxFontSizeMultiplier={1.2}
                            style={[
                              s.label,
                              {
                                color: fill.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [c.muted, c.primary],
                                }),
                              },
                            ]}
                          >
                            {name}
                          </Animated.Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
      {menu && !!user && (
        <Sheet title={menu} close={() => show(undefined)}>
          {pages[menu].map((name) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityState={{ selected: name === page }}
              onPress={() => choose(name)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 48,
                borderRadius: 12,
                paddingHorizontal: 12,
                backgroundColor:
                  name === page
                    ? c.selected
                    : pressed
                      ? c.surface
                      : "transparent",
              })}
            >
              <NavArt name={name} size={sizes.navMenuIcon} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: "Figtree_600SemiBold",
                  fontSize: 16,
                  color: page === name ? c.primary : c.ink,
                }}
              >
                {name}
              </Text>
              {name === page && <Check size={18} color={c.primary} />}
            </Pressable>
          ))}
        </Sheet>
      )}
    </NavigationGuard.Provider>
  );
}
const s = StyleSheet.create({
  frame: { ...pageFrame, paddingTop: 8 },
  shadow: {
    borderRadius: 32,
    boxShadow: shadow,
  },
  surface: {
    height: 64,
    borderRadius: 32,
    borderCurve: "continuous",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 0.75,
  },
  row: { flex: 1, flexDirection: "row" },
  indicator: {
    position: "absolute",
    height: 52,
    borderRadius: 26,
    borderWidth: 0.75,
  },
  item: {
    flex: 1,
    minHeight: sizes.control,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    gap: sizes.navGap,
  },
  label: {
    fontSize: 10.5,
    fontFamily: "Figtree_600SemiBold",
    textAlign: "center",
    width: "100%",
  },
});
