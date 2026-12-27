import { SafeAreaView } from "react-native-safe-area-context";
import { s, palette as c } from "../../ui";
import { Credentials } from "../Credentials";

export default function WelcomeRoute() {
  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={[s.fill, { backgroundColor: c.surface }]}
    >
      <Credentials />
    </SafeAreaView>
  );
}
