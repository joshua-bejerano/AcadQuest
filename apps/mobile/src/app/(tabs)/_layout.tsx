import { Tabs } from "expo-router";

export const unstable_settings = { anchor: "index" };

export default function StudentTabs() {
  return (
    <Tabs
      backBehavior="initialRoute"
      tabBar={() => null}
      screenOptions={{ headerShown: false, animation: "none" }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="classes" />
      <Tabs.Screen name="tasks" />
      <Tabs.Screen name="rewards" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
