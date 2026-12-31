import { useContext } from "react";
import { ThemeMode } from "../../../palette";
import { themes } from "../../design";
import { Tabs } from "expo-router";

export const unstable_settings = { anchor: "index" };

export default function Layout() {
  const backgroundColor = themes[useContext(ThemeMode)].canvas;
  return (
    <Tabs
      tabBar={() => null}
      screenOptions={{ headerShown: false, animation: "none", sceneStyle: {backgroundColor} }}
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
