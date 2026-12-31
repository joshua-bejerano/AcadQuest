import {FormOpen} from "./src/Overlay";
import React, { useContext, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { glass, radius } from "./src/design";
import { Category } from "./src/Category";
import { BlurTargetView } from "expo-blur";
import { GlassDock, DockClearance, dockBottom } from "./src/GlassDock";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { navigationPage, navigationParent } from "./navigation-pages";
import {
  useIsFocused,
  router,
  usePathname,
  useGlobalSearchParams,
} from "expo-router";
import { Check } from "lucide-react-native";
import {
  adminGroups, groups,
  studentGroups,
  type Group,
} from "../../packages/shared/navigation";
import { Sheet } from "./src/Sheet";
import { Text } from "./Type";
import * as Haptics from "expo-haptics";
import { palette as c } from "./ui";
import { SessionContext } from "./src/session";

const links = ["Learning", "Assessments", "Records"] as const;
const student = ["Home", ...links, "Profile"] as const;
const teaching = ["Dashboard", ...links, "Profile"] as const;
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
export function NavigationFrame({
  children,
  instructor = false,
}: {
  children: React.ReactNode;
  instructor?: boolean;
}) {
  const { user, say, selected, filter, admin } = useContext(SessionContext)!;
  const openTab = useOpenTab();
  const guard = useRef<ExitGuard | undefined>(undefined);
  const path = usePathname();
  const items = instructor ? teaching : student;
  const params = useGlobalSearchParams<{
    section?: string;
    view?: string;
    type?: string;
  }>();
  const [menu, show] = useState<Group>();
  const pages = instructor ? (admin ? adminGroups : groups) : studentGroups;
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
      if (admin && name === "Instructors") return router.push("/instructors");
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
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const on = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const off = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      on.remove();
      off.remove();
    };
  }, []);
  const target = useRef<React.ComponentRef<typeof View>>(null);
  const hideTabs =
    [
      "/user",
      "/instructors",
      "/account",
      "/confirm-link",
      "/about",
      "/personal-information",
      "/conversation",
      "/messages",
      "/edit-profile",
      "/profile-photo",
      "/classroom",
      "/lesson",
      "/teaching-lesson",
      "/activity",
      "/quiz",
      "/reward-details",
      "/join-a-class",
      "/search",
    ].includes(path) ||
    (path === "/teaching-class" && !params.section);
  const formOpen=useContext(FormOpen);
  const showDock = !!user && (!typing||formOpen) && !hideTabs;
  const selection = menu ? items.findIndex((name) => name === menu) : index;
  return (
    <NavigationGuard.Provider value={guard}>
      <KeyboardAvoidingView
        enabled={Platform.OS==="ios" && !!user&&!formOpen}
        behavior="padding"
        style={{ flex: 1, backgroundColor: c.canvas }}
      >
        <DockClearance.Provider
          value={
            showDock ? dockBottom(insets.bottom) + glass.height : insets.bottom
          }
        >
          <BlurTargetView ref={target} style={{ flex: 1, backgroundColor:c.canvas }}>
            {children}
          </BlurTargetView>
        </DockClearance.Provider>
        {showDock && (
          <GlassDock target={target} index={selection} count={items.length}>
            {items.map((name, i) => {
              const active = i === selection;
              const group =
                name === "Home" || name === "Dashboard" || name === "Profile"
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
                  style={({pressed})=>[s.item, pressed && {opacity:0.65}]}
                >
                  <Category name={name} size={32} />
                </Pressable>
              );
            })}
          </GlassDock>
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
                borderRadius: radius.field,
                paddingHorizontal: 12,
                backgroundColor:
                  name === page
                    ? c.selected
                    : pressed
                      ? c.surface
                      : "transparent",
              })}
            >
              <Category name={name} size={34} />
              <Text
                style={{
                  flex: 1,
                  fontFamily: "Figtree_600SemiBold",
                  fontSize: 16,
                  color: page === name ? c.accent : c.ink,
                }}
              >
                {name}
              </Text>
              {name === page && <Check size={18} color={c.accent} />}
            </Pressable>
          ))}
        </Sheet>
      )}
    </NavigationGuard.Provider>
  );
}
const s = StyleSheet.create({
  item: {
    width: glass.button,
    height: glass.button,
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 0,
    flexShrink: 0,
    borderRadius: glass.button / 2,
  },
});
