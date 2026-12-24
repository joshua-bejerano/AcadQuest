import { DialogProvider } from "../Sheet";
import { TabDestination, NavigationFrame } from "../../navigation";
import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";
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
  const destination = React.useRef("");
  const { teacher, loading, appearance } = React.useContext(SessionContext)!;
  const systemColor = useColorScheme();
  if (loading || !fontsReady) return <Skeleton label="Preparing AcadQuest…" />;
  const dark =
    appearance === "dark" ||
    (appearance === "system" && systemColor === "dark");
  return (
    <TabDestination.Provider value={destination}>
      <StatusBar style={dark ? "light" : "dark"} />
      <NavigationFrame instructor={teacher}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.canvas },
            animation: "none",
            gestureEnabled: false,
          }}
        >
          <Stack.Protected guard={!teacher}>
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
            <Stack.Screen name="personal-information" />
            <Stack.Screen name="about" />
          </Stack.Protected>
          <Stack.Protected guard={teacher}>
            <Stack.Screen name="instructor" />
            <Stack.Screen name="teaching-class" />
            <Stack.Screen name="teaching-lesson" />
          </Stack.Protected>
          <Stack.Screen name="search" />
        </Stack>
      </NavigationFrame>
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
