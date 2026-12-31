import { useLocalSearchParams } from "expo-router";
import { Roster } from "../Faculty";
import { CommunityScreen } from "../CommunityScreen";
export default function Instructors() {
  const { target } = useLocalSearchParams<{ target?: string }>();
  return (
    <CommunityScreen
      title="Instructors"
      search={{ category: "Instructors", placeholder: "Search Instructors" }}
    >
      <Roster target={target} />
    </CommunityScreen>
  );
}
