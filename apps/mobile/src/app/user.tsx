import { useContext, useRef } from "react";
import { useDialog, useToast } from "../Sheet";
import { View } from "react-native";
import {
  Redirect,
  router,
  useLocalSearchParams,
  useNavigation,
} from "expo-router";
import { Ellipsis } from "lucide-react-native";
import { api, SessionContext } from "../session";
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
  const { account, teacher, refreshDirectory } = useContext(SessionContext)!;
  const notify = useDialog();
  const toast = useToast();
  const pending = useRef(false);
  const back = useBack();
  const navigation = useNavigation();
  const { refresh } = useInbox();
  const { show, sheet } = useActionSheet();
  if (!person)
    return (
      <CommunityScreen fullWidth close>
        {loading}
      </CommunityScreen>
    );
  const peer = person.id;
  if (peer === account)
    return <Redirect href={teacher ? "/instructor/profile" : "/profile"} />;
  async function moderate(reason?: string) {
    if (pending.current) return;
    pending.current = true;
    try {
      await api.call(
        "users/" + peer + (reason ? "/report" : "/block"),
        reason ? { reason } : { block: true },
      );
      if (reason) toast("Report submitted. Thank you for letting us know.");
      else {
        refreshDirectory();
        refresh();
        toast("Account blocked");
        if (!navigation.isFocused()) return;
        if (from === "conversation" && (navigation.getState()?.index ?? 0) >= 2)
          router.dismiss(2);
        else if (from === "conversation") router.dismissTo("/messages");
        else back();
      }
    } catch (e) {
      notify("Couldn’t save", (e as Error).message);
    } finally {
      pending.current = false;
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
  }
  return (
    <CommunityScreen
      fullWidth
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
      footer={person.canMessage && <Action label="Message" onPress={open} />}
    >
      <ProfileContent person={person} />
      {sheet}
    </CommunityScreen>
  );
}
