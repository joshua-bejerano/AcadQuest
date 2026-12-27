import { Tabs } from "expo-router";

export const unstable_settings = { anchor: "index" };

export default function Layout() {
  return (
    <Tabs
      tabBar={() => null}
      screenOptions={{ headerShown: false, animation: "none" }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="classes" />
      <Tabs.Screen name="assessments" />
      <Tabs.Screen name="activities" />
      <Tabs.Screen name="analytics" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
