import { useLocalSearchParams } from "expo-router";
import { Text } from "../../Type";
import { CommunityScreen } from "../CommunityScreen";
import { title } from "../CommunityControls";
import {
  AccountOptions,
  Blocks,
  Help,
  PreferencesPage,
  SettingsMenu,
} from "../ProfileSettings";
export default function Account() {
  const { section } = useLocalSearchParams<{ section: string }>();
  function content() {
    switch (section) {
      case "Help and support":
        return <Help />;
      case "Privacy":
      case "Notifications":
      case "Messaging preferences":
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
    <CommunityScreen>
      <Text accessibilityRole="header" style={title}>
        {section || "Account settings"}
      </Text>
      {content()}
    </CommunityScreen>
  );
}
