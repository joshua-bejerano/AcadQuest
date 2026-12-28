import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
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
  const { section: requested } = useLocalSearchParams<{ section?: string }>();
  const section = requested === "Messaging preferences" ? "Privacy" : requested;
  function content() {
    switch (section) {
      case "Help and support":
        return <Help />;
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
    <CommunityScreen>
      <Text accessibilityRole="header" style={title}>
        {section || "Account settings"}
      </Text>
      <View key={section} style={{ gap: 24 }}>
        {content()}
      </View>
    </CommunityScreen>
  );
}
