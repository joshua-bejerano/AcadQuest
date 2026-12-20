import { NavigationFrame } from "../../../navigation";
import { Tabs } from "expo-router";
export default function Layout() {
  return (
    <NavigationFrame instructor>
      <Tabs
        tabBar={() => null}
        screenOptions={{ headerShown: false, animation: "none" }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="classes" />
        <Tabs.Screen name="assessments" />
        <Tabs.Screen name="activities" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </NavigationFrame>
  );
}
