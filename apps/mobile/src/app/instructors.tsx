import { Roster } from "../Faculty";
import { CommunityScreen } from "../CommunityScreen";
import { Text } from "../../Type";
import { title } from "../CommunityControls";
export default function Instructors() {
  return (
    <CommunityScreen>
      <Text accessibilityRole="header" style={title}>
        Instructors
      </Text>
      <Roster />
    </CommunityScreen>
  );
}
