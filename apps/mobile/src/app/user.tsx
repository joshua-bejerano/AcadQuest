import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ellipsis } from "lucide-react-native";
import { api } from "../session";
import { HeaderButton } from "../Headers";
import { CommunityScreen, useBack } from "../CommunityScreen";
import { Action } from "../CommunityControls";
import { ProfileContent, ShareProfile, useProfile } from "../Profile";
import { useActionSheet } from "../QuickActions";
import { useInbox } from "../Inbox";

export default function UserProfile() {
  const { id, profile, from } = useLocalSearchParams<{
    id?: string;
    profile?: string;
    from?: string;
  }>();
  const { person, loading } = useProfile(
    profile
      ? "profiles/" + encodeURIComponent(profile)
      : "users/" + encodeURIComponent(id || ""),
  );
  const back = useBack();
  const { refresh } = useInbox();
  const { show, sheet } = useActionSheet();
  if (!person) return <CommunityScreen close>{loading}</CommunityScreen>;
  const peer = person.id;
  async function moderate(reason?: string) {
    try {
      await api.call(
        "users/" + peer + (reason ? "/report" : "/block"),
        reason ? { reason } : { block: true },
      );
      if (reason)
        Alert.alert("Report submitted", "Thank you for letting us know.");
      else {
        refresh();
        back();
      }
    } catch (e) {
      Alert.alert("Couldn’t save", (e as Error).message);
    }
  }
  function more() {
    show([
      {
        label: "Report",
        run: () =>
          show(
            ["Spam", "Harassment", "Impersonation"].map((reason) => ({
              label: "Report " + reason.toLowerCase(),
              run: () => void moderate(reason),
            })),
          ),
      },
      {
        label: "Block",
        confirmation:
          "You won’t appear in each other’s searches or be able to exchange messages. You can unblock them in Privacy.",
        run: () => void moderate(),
      },
    ]);
  }
  function open() {
    if (from === "conversation" && router.canGoBack()) return router.back();
    if (person?.canMessage)
      router.replace({ pathname: "/conversation", params: { id: peer } });
    else router.replace("/edit-profile");
  }
  return (
    <CommunityScreen
      close
      actions={
        <View style={{ flexDirection: "row", gap: 6 }}>
          {person.canMessage && (
            <HeaderButton
              label="More options"
              icon={Ellipsis}
              action={more}
              subtle
            />
          )}
          <ShareProfile person={person} />
        </View>
      }
      footer={
        <Action
          label={person.canMessage ? "Message" : "Edit profile"}
          onPress={open}
        />
      }
    >
      <ProfileContent person={person} />
      {sheet}
    </CommunityScreen>
  );
}
