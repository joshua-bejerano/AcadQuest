import Constants from "expo-constants";
import { View } from "react-native";
import { Text } from "../../Type";
import { s, Wordmark } from "../../ui";
import { PrivacyLink } from "../AccountPrivacy";
import { CommunityScreen } from "../CommunityScreen";

export default function AboutRoute() {
  return (
    <CommunityScreen>
      <View style={{ alignItems: "center", gap: 16, paddingVertical: 36 }}>
        <Wordmark size={24} />
        <Text style={s.note}>Version {Constants.expoConfig?.version}</Text>
        <Text style={[s.body, { textAlign: "center" }]}>
          Cogni brings classroom materials, assignments, assessments and
          progress together for students and instructors.
        </Text>
        <PrivacyLink />
      </View>
    </CommunityScreen>
  );
}
