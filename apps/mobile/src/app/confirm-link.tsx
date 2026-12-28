import { useContext, useMemo, useSyncExternalStore } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  actions,
  parseLink,
  useConfirmation,
} from "../../../../packages/shared/emailLinks";
import { api, SessionContext } from "../session";
import { subscribe, snapshot, receiveLink } from "../linkInbox";
import { BrandMark } from "../Brand";
import { Input, Button } from "../controls";
import { Text } from "../../Type";
import { s, palette as c } from "../../ui";

export default function ConfirmLink() {
  const current = useSyncExternalStore(subscribe, snapshot);
  const link = useMemo(
    () => (current ? parseLink(current.path, current.hash) : undefined),
    [current],
  );
  return <Review key={current?.revision} link={link} />;
}
function Review({ link }: { link: ReturnType<typeof parseLink> }) {
  const { run, restoreAccount, clearAccount, account } =
    useContext(SessionContext)!;
  function leave() {
    router.replace(
      api.isAuthenticated()
        ? api.isTeacher()
          ? "/instructor"
          : "/"
        : "/welcome",
    );
    receiveLink();
  }
  const state = useConfirmation(
    api,
    link,
    async (data, email) => {
      if (account)
        throw Error(
          "Already signed in. Return to Cogni or sign out first and reopen this email.",
        );
      await restoreAccount(
        data,
        link?.purpose === "verify" ? email : undefined,
      );
    },
    (signedIn) => {
      if (signedIn) {
        void run(async () => {});
        leave();
      } else if (account)
        void api.call("rooms").catch(() => {
          if (!api.isAuthenticated()) clearAccount();
        });
    },
  );
  const action = link ? actions[link.purpose] : "Invalid link";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={!account}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          style={{ gap: 18, width: "100%", maxWidth: 520, alignSelf: "center" }}
        >
          <BrandMark size={76} />
          <Text style={s.title}>
            {state.result ? "Account updated" : action}
          </Text>
          {state.result ? (
            <Text style={s.body}>{state.result}</Text>
          ) : (
            <>
              {!!state.error && (
                <Text accessibilityRole="alert" style={{ color: c.danger }}>
                  {state.error}
                </Text>
              )}
              {state.email ? (
                <>
                  <Text style={s.body}>
                    Continue for {state.email} only if you requested this
                    action.
                  </Text>
                  {link?.purpose === "delete" && (
                    <Text style={s.body}>
                      This ends all sessions and cannot be undone.
                    </Text>
                  )}
                  {link?.purpose === "reset" && (
                    <Input
                      label="New password"
                      password="new-password"
                      value={state.password}
                      set={state.set}
                    />
                  )}
                  <Button
                    label={state.busy ? "Processing…" : action}
                    disabled={state.busy}
                    destructive={link?.purpose === "delete"}
                    onPress={state.confirm}
                  />
                </>
              ) : state.error ? (
                link && <Button label="Try again" onPress={state.retry} />
              ) : (
                <Text>Checking link…</Text>
              )}
            </>
          )}
          <Button
            disabled={state.busy}
            label="Return to Cogni"
            onPress={leave}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
