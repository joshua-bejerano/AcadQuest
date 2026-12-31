import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { CommunityScreen } from "../CommunityScreen";
import {
  AccountOptions,
  Blocks,
  Help,
  MyReviews,
  PreferencesPage,
  SettingsMenu,
} from "../ProfileSettings";
export default function Account() {
  const { section: requested } = useLocalSearchParams<{ section?: string }>();
  const section = requested === "Messaging preferences" ? "Privacy" : requested;
  function content() {
    switch (section) {
      case "Help and support":
        return <Help />;
      case "Reviews":
        return <MyReviews />;
      case "Privacy":
      case "Notifications":
        return <PreferencesPage section={section} />;
      case "Blocked accounts":
        return <Blocks />;
      case "Security":
      case "Appearance":
        return <AccountOptions section={section} />;
      default:
        return <SettingsMenu />;
    }
  }
  return (
    <CommunityScreen
      title={
        section === "Notifications"
          ? "Notification settings"
          : section || "Account settings"
      }
    >
      <View key={section} style={{ gap: 24 }}>
        {content()}
      </View>
    </CommunityScreen>
  );
}
