import { InboxProvider } from "../Inbox";
import { DialogProvider, ReduceMotion } from "../Sheet";
import { TabDestination, NavigationFrame } from "../../navigation";
import React from "react";
import { Linking } from "react-native";
import { Stack, router } from "expo-router";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { statusContent } from "../design";
import { SessionProvider, SessionContext } from "../session";
import { Skeleton, palette as c } from "../../ui";
import {
  useFonts,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from "@expo-google-fonts/figtree";

function Navigation({ fontsReady }: { fontsReady: boolean }) {
  const { authenticated, account, teacher, loading } =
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
          (link.hostname === "user" || link.pathname.endsWith("/user")) &&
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
  const status = <StatusBar style={statusContent(c.canvas)} />;
  React.useEffect(() => {
    if (!authenticated) return;
    const open = (notification: Notifications.Notification) => {
      const url = notification.request.content.data?.url;
      if (typeof url === "string" && url.startsWith("/"))
        router.push(url as never);
      Notifications.clearLastNotificationResponse();
    };
    const last = Notifications.getLastNotificationResponse();
    if (last?.notification) open(last.notification);
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => open(response.notification),
    );
    return () => subscription.remove();
  }, [authenticated]);
  if (loading || !fontsReady)
    return (
      <>
        {status}
        <Skeleton label="Preparing AcadQuest…" />
      </>
    );
  // Change navigators only at session boundaries. A shared detail route
  // must never be the surviving fallback when a dashboard disappears.
  const entry = !authenticated ? "welcome" : teacher ? "instructor" : "(tabs)";
  return (
    <TabDestination.Provider value={destination}>
      {status}
      <InboxProvider key={account || entry}>
        <NavigationFrame key={entry} instructor={teacher}>
          <Stack
            screenOptions={{
              headerShown: false,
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
              <Stack.Screen name="grades" />
              <Stack.Screen name="assessments" />
              <Stack.Screen name="all-lessons" />
              <Stack.Screen name="reward-details" />
              <Stack.Screen name="alerts" />
              <Stack.Screen name="lesson" />
              <Stack.Screen name="join-a-class" />
              <Stack.Screen name="activities" />
              <Stack.Screen name="activity" />
              <Stack.Screen name="classroom" />
              <Stack.Screen name="students" />
              <Stack.Screen name="class-rewards" />
              <Stack.Screen name="my-grades" />
              <Stack.Screen name="lessons" />
              <Stack.Screen name="quiz" />
              <Stack.Screen name="about" />
            </Stack.Protected>
            <Stack.Protected
              redirectTo={entry}
              guard={authenticated && teacher}
            >
              <Stack.Screen name="instructor" />
              <Stack.Screen name="teaching-class" />
              <Stack.Screen name="teaching-lesson" />
            </Stack.Protected>
            <Stack.Protected redirectTo={entry} guard={authenticated}>
              <Stack.Screen name="search" />
              <Stack.Screen
                name="personal-information"
                options={{ gestureEnabled: true }}
              />
              <Stack.Screen name="account" options={{ gestureEnabled: true }} />
              <Stack.Screen
                name="user"
                options={{
                  presentation: "formSheet",
                  sheetCornerRadius: 28,
                  sheetAllowedDetents: [0.94],
                  gestureEnabled: true,
                }}
              />
              <Stack.Screen
                name="messages"
                options={{ gestureEnabled: true }}
              />
              <Stack.Screen
                name="conversation"
                options={{ gestureEnabled: true }}
              />
              <Stack.Screen
                name="edit-profile"
                options={{ gestureEnabled: true }}
              />
              <Stack.Screen
                name="profile-photo"
                options={{ presentation: "modal", gestureEnabled: true }}
              />
            </Stack.Protected>
          </Stack>
        </NavigationFrame>
      </InboxProvider>
    </TabDestination.Provider>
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
      <DialogProvider>
        <Navigation fontsReady={ready || !!error} />
      </DialogProvider>
    </SessionProvider>
  );
}
