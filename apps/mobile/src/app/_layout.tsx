import { Processing } from "../Processing";
import { InboxProvider } from "../Inbox";
import { DialogProvider, ReduceMotion } from "../Sheet";
import { TabDestination, NavigationFrame } from "../../navigation";
import React from "react";
import Constants from "expo-constants";
import { NavigationBar } from "expo-navigation-bar";
import { setBackgroundColorAsync } from "expo-system-ui";
import { View, Linking, Platform } from "react-native";
import {
  Stack,
  router,
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { ThemeMode, statusBarStyle } from "../../palette";
import { portalOrigin, SessionProvider, SessionContext } from "../session";
import { Skeleton, palette as c } from "../../ui";
import {
  useFonts,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from "@expo-google-fonts/figtree";

void SplashScreen.preventAutoHideAsync().catch(() => {});

// Expo Go owns its iOS controllers and plist. Even setting hidden=false
// asks react-native-screens to take over status bar appearance.
const nativeIOS =
  Platform.OS === "ios" && Constants.executionEnvironment !== "storeClient";

const formRoute = {
  presentation: "transparentModal",
  animation: "none",
  gestureEnabled: false,
  contentStyle: { backgroundColor: "transparent" },
} as const;

function Navigation({ fontsReady }: { fontsReady: boolean }) {
  const { authenticated, account, teacher, admin, loading, appearanceReady } =
    React.useContext(SessionContext)!;
  // Protected routes redirect signed-out visitors. Resume a shared profile after sign-in.
  const pendingProfile = React.useRef("");
  const initialLink = React.useRef(true);
  React.useEffect(() => {
    if (loading) return;
    if (authenticated) {
      initialLink.current = false;
      if (pendingProfile.current && fontsReady) {
        router.push({
          pathname: "/user",
          params: { profile: pendingProfile.current },
        });
        pendingProfile.current = "";
      }
      return;
    }
    function remember(url: string | null | undefined) {
      if (!url) return;
      try {
        const link = new URL(url);
        const key = link.searchParams.get("profile");
        if (
          !link.username && !link.password &&
          ((link.protocol === "acadquest:" && (link.hostname === "user" || (!link.host && link.pathname === "/user"))) ||
           (link.origin === portalOrigin && link.pathname === "/user")) &&
          key &&
          /^[a-f0-9-]{36}$/i.test(key)
        )
          pendingProfile.current = key;
      } catch {
        /* Ignore other app links. */
      }
    }
    if (initialLink.current) {
      initialLink.current = false;
      void Linking.getInitialURL()
        .then(remember)
        .catch(() => {});
    }
    const listener = Linking.addEventListener("url", ({ url }) =>
      remember(url),
    );
    return () => listener.remove();
  }, [loading, authenticated, fontsReady]);
  const destination = React.useMemo(
    () => ({ current: "" }),
    [authenticated, teacher],
  );
  const reduceMotion = React.useContext(ReduceMotion);
  const barStyle = statusBarStyle(React.useContext(ThemeMode));
  const painted = appearanceReady && fontsReady;
  const ready = !loading && painted;

  // Change navigators only at session boundaries. A shared detail route
  // must never be the surviving fallback when a dashboard disappears.
  const entry = !authenticated ? "welcome" : teacher ? "instructor" : "(tabs)";
  return (
    <TabDestination.Provider value={destination}>
      {(nativeIOS || Platform.OS === "android") && (
        <StatusBar style={barStyle} hidden={!painted} animated={false} />
      )}
      {Platform.OS === "android" && <NavigationBar style={barStyle} />}
      {!ready ? (
        <Skeleton label="Preparing Cogni…" />
      ) : (
        <InboxProvider key={account || entry}>
          <NavigationFrame key={entry} instructor={teacher}>
            <Stack
              screenOptions={{
                headerShown: false,
                ...(nativeIOS && {
                  statusBarStyle: barStyle,
                  statusBarHidden: false,
                  statusBarAnimation: "none" as const,
                }),
                contentStyle: { backgroundColor: c.canvas },
                animation: reduceMotion ? "none" : "default",
                gestureEnabled: false,
              }}
            >
              <Stack.Protected redirectTo={entry} guard={!authenticated}>
                <Stack.Screen name="welcome" />
              </Stack.Protected>
              <Stack.Protected
                redirectTo={entry}
                guard={authenticated && !teacher}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="grades"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="assessments" />
                <Stack.Screen
                  name="all-lessons"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="reward-details"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="lesson"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="join-a-class" options={formRoute} />
                <Stack.Screen
                  name="activities"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="activity" />
                <Stack.Screen
                  name="classroom"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="students"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="class-rewards"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="my-grades"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="lessons"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="quiz" />
              </Stack.Protected>
              <Stack.Protected
                redirectTo={entry}
                guard={authenticated && teacher}
              >
                <Stack.Screen name="instructor" />
                <Stack.Screen name="teaching-class" />
                <Stack.Screen name="teaching-lesson" />
              </Stack.Protected>
              <Stack.Protected
                redirectTo={entry}
                guard={authenticated && teacher && !!admin}
              >
                <Stack.Screen name="instructors" />
              </Stack.Protected>
              <Stack.Protected redirectTo={entry} guard={authenticated}>
                <Stack.Screen name="about" options={{ gestureEnabled: true }} />
                <Stack.Screen
                  name="search"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="personal-information"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="account"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="user" options={{ gestureEnabled: true }} />
                <Stack.Screen
                  name="messages"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen
                  name="conversation"
                  options={{ gestureEnabled: true }}
                />
                <Stack.Screen name="edit-profile" options={formRoute} />
                <Stack.Screen name="profile-photo" options={formRoute} />
              </Stack.Protected>
              <Stack.Screen name="confirm-link" />
            </Stack>
          </NavigationFrame>
        </InboxProvider>
      )}
    </TabDestination.Provider>
  );
}
function AppearanceRoot({ fontsReady }: { fontsReady: boolean }) {
  const mode = React.useContext(ThemeMode);
  const { appearanceReady } = React.useContext(SessionContext)!;
  const theme = React.useMemo(() => {
    const base = mode === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: c.canvas,
        card: c.paper,
        text: c.ink,
        primary: c.primary,
        border: c.line,
        notification: c.danger,
      },
    };
  }, [mode]);
  const released = React.useRef(false);
  const ready = appearanceReady && fontsReady;
  React.useLayoutEffect(() => {
    if (!ready) return;
    let active = true;
    // Paint the native window behind transparent routes before releasing the splash.
    void setBackgroundColorAsync(theme.colors.background)
      .catch(() => {})
      .then(() => {
        if (active && !released.current) {
          released.current = true;
          SplashScreen.hide();
        }
      });
    return () => {
      active = false;
    };
  }, [ready, theme]);
  return (
    <ThemeProvider value={theme}>
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {ready && (
          <DialogProvider>
            <Navigation fontsReady={fontsReady} />
            <Processing />
          </DialogProvider>
        )}
      </View>
    </ThemeProvider>
  );
}
export default function Layout() {
  const [ready, error] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });
  return (
    <SessionProvider>
      <AppearanceRoot fontsReady={ready || !!error} />
    </SessionProvider>
  );
}
