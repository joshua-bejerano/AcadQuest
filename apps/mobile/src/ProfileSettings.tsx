import { PrivacyLink, DeleteAccount } from "./AccountPrivacy";
import { router, useIsFocused } from "expo-router";
import { FormSheet, useDialog } from "./Sheet";
import { Linking } from "react-native";
import {
  Settings,
  Star,
  School,
  ShieldCheck,
  Lock,
  UserRound,
  Bell,
  SunMoon,
  MessageCircle,
  Info,
  CircleHelp,
  GraduationCap,
  LogOut,
  Ban,
} from "lucide-react-native";
import type { Preferences, Person } from "../../../packages/shared/community";
import {
  Action,
  Hint,
  Section,
  Segmented,
  SettingsRow,
  Toggle,
  heading,
  title,
} from "./CommunityControls";
import { ShareProfile, useProfile } from "./Profile";
import { Reviews } from "./Faculty";
import { ProfileIdentity } from "./Details";
import { Directory } from "./Directory";
import { useInbox } from "./Inbox";
import { credit } from "../../../packages/shared/brand";
import React from "react";
import { View } from "react-native";
import { credentialIssue } from "../../../packages/shared/recordFields";
import type { Appearance } from "../../../packages/shared/design";
import { Skeleton, palette as c, s } from "../ui";
import { Button, Input } from "./controls";
import { Text } from "../Type";
import { api, SessionContext } from "./session";

const appearanceOptions = ["System", "Light", "Dark"];

export function AccountOptions({ section }: { section: string }) {
  const { admin, appearance, setAppearance, run, busy, message } =
    React.useContext(SessionContext)!;
  const [values, setValues] = React.useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [security, edit] = React.useState("");
  const [address, changeAddress] = React.useState(""),
    [proof, setProof] = React.useState(""),
    [sent, confirm] = React.useState("");
  const [issue, setIssue] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const selectedAppearance =
    appearance === "dark"
      ? "Dark"
      : appearance === "light"
        ? "Light"
        : "System";

  function chooseAppearance(value: string) {
    const next = value.toLowerCase() as Appearance;
    if (next === appearance || busy) return;
    if (admin) return setAppearance(next);
    void run(
      async () => {
        setAppearance(next);
        try {
          await api.call("appearance", { appearance: next });
        } catch (error) {
          setAppearance(appearance);
          throw error;
        }
      },
      undefined,
      false,
    );
  }

  function changePassword() {
    if (busy) return;
    const problem = !values.currentPassword
      ? "Enter your current password."
      : credentialIssue("password", values.newPassword) ||
        (values.newPassword === values.currentPassword
          ? "Choose a new password different from your current password."
          : values.confirmPassword !== values.newPassword
            ? "Passwords do not match."
            : "");
    setIssue(problem);
    setNotice("");
    if (problem) return;
    void run(
      () =>
        api.call("password", {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      () => {
        setValues({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setNotice("Check your email to confirm your password change.");
      },
      false,
    );
  }

  return (
    <View style={{ gap: 24 }}>
      {!security && !!message && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {message}
        </Text>
      )}
      {section === "Appearance" ? (
        <View style={{ gap: 18 }}>
          <Hint>
            Choose a theme or follow your device settings.
            {admin ? " This preference is saved on this device." : ""}
          </Hint>
          <Segmented
            items={appearanceOptions}
            value={selectedAppearance}
            onChange={chooseAppearance}
          />
        </View>
      ) : admin ? (
        <Hint>Your administrator password is managed by the server.</Hint>
      ) : (
        <>
          <Action
            secondary
            label="Change password"
            onPress={() => edit("password")}
          />
          {security === "password" && (
            <FormSheet
              title="Change password"
              busy={busy}
              dirty={Object.values(values).some(Boolean)}
              close={() => {
                edit("");
                setValues({
                  currentPassword: "",
                  newPassword: "",
                  confirmPassword: "",
                });
                setNotice("");
                setIssue("");
              }}
              footer={
                <Button
                  primary
                  label={busy ? "Updating…" : "Update password"}
                  loading={busy}
                  onPress={changePassword}
                />
              }
            >
              {!!message && (
                <Text accessibilityRole="alert" style={{ color: c.danger }}>
                  {message}
                </Text>
              )}
              {(
                [
                  ["currentPassword", "Current password"],
                  ["newPassword", "New password"],
                  ["confirmPassword", "Confirm new password"],
                ] as const
              ).map(([key, label]) => (
                <Input
                  accountField
                  key={key}
                  label={label}
                  password={
                    key === "currentPassword"
                      ? "current-password"
                      : "new-password"
                  }
                  maxLength={72}
                  value={values[key]}
                  set={(value) => {
                    setValues((old) => ({ ...old, [key]: value }));
                    setIssue("");
                    setNotice("");
                  }}
                />
              ))}
              <Text style={s.note}>
                Use at least 10 characters and no more than 72 bytes.
              </Text>
              {!!issue && (
                <Text
                  accessibilityRole="alert"
                  style={[s.note, { color: c.danger }]}
                >
                  {issue}
                </Text>
              )}
              {!!notice && (
                <Text accessibilityRole="status" style={s.note}>
                  {notice}
                </Text>
              )}
            </FormSheet>
          )}
        </>
      )}
      {section === "Security" && !admin && (
        <>
          <Action
            secondary
            label="Change email address"
            onPress={() => edit("email")}
          />
          {security === "email" && (
            <FormSheet
              title="Change email address"
              busy={busy}
              dirty={!!proof || !!address}
              close={() => {
                edit("");
                changeAddress("");
                setProof("");
                confirm("");
              }}
              footer={
                <Button
                  primary
                  label="Verify new address"
                  loading={busy}
                  onPress={() =>
                    void run(
                      async () => {
                        confirm("");
                        await api.call("account/change-email", {
                          email: address.trim(),
                          password: proof,
                        });
                        setProof("");
                        changeAddress("");
                        confirm(
                          "Check your new address for a confirmation link.",
                        );
                      },
                      undefined,
                      false,
                    )
                  }
                />
              }
            >
              {!!message && (
                <Text accessibilityRole="alert" style={{ color: c.danger }}>
                  {message}
                </Text>
              )}
              <Input
                label="New email address"
                value={address}
                set={changeAddress}
              />
              <Input
                label="Confirm current password"
                password="current-password"
                value={proof}
                set={setProof}
              />
              {!!sent && <Hint>{sent}</Hint>}
            </FormSheet>
          )}
          <Section label="Account deletion">
            <DeleteAccount />
          </Section>
        </>
      )}
    </View>
  );
}
const open = (section: string) =>
  router.push({ pathname: "/account", params: { section } });
export function MyReviews() {
  const { account, teacher } = React.useContext(SessionContext)!;
  return teacher && account ? <Reviews id={account}/> : <Hint>Reviews are available for instructors.</Hint>;
}

export function ProfileSettings() {
  const notify = useDialog();
  const { account, teacher, signOut } = React.useContext(SessionContext)!;
  const { person, loading } = useProfile("users/" + account);
  const { items } = useInbox();
  const unread = items?.reduce((total, row) => total + row.unread, 0);
  return (
    <View style={{ gap: 26 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={title} accessibilityRole="header">
          Profile
        </Text>
        {person && <ShareProfile person={person} />}
      </View>
      {person ? (
        <View style={{ gap: 20 }}>
          <ProfileIdentity person={person} summary />
          <Action
            secondary
            label="Edit profile"
            onPress={() => router.push("/edit-profile")}
          />
        </View>
      ) : (
        loading
      )}
      <Section>
        <SettingsRow
          icon={UserRound}
          label="Personal information"
          onPress={() => router.push("/personal-information")}
        />
        {teacher && <SettingsRow icon={Star} label="Reviews" onPress={()=>open("Reviews")}/>}
        <SettingsRow icon={Bell} label="Notification settings" onPress={()=>open("Notifications")}/>
        <SettingsRow
          icon={Settings}
          label="Account settings"
          onPress={() => open("Account settings")}
        />
        <SettingsRow
          icon={MessageCircle}
          label="Messages"
          hint={unread ? unread + " unread" : undefined}
          onPress={() => router.push("/messages")}
        />
      </Section>
      {!teacher && (
        <Section label="My studies">
          <SettingsRow
            icon={School}
            label="My classes"
            onPress={() => router.navigate("/classes")}
          />
          <SettingsRow
            icon={GraduationCap}
            label="Grades"
            onPress={() => router.push("/my-grades")}
          />
        </Section>
      )}
      <Section>
        <SettingsRow
          icon={CircleHelp}
          label="Help and support"
          onPress={() => open("Help and support")}
        />
        <SettingsRow
          icon={Info}
          label="About Cogni"
          onPress={() => router.push("/about")}
        />
        <SettingsRow
          icon={LogOut}
          label="Log out"
          onPress={() =>
            notify("Log out?", undefined, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Log out",
                style: "destructive",
                onPress: () =>
                  void signOut().catch((e) =>
                    notify("Unable to log out", e.message),
                  ),
              },
            ])
          }
        />
      </Section>
    </View>
  );
}
export function SettingsMenu() {
  return (
    <Section>
      <SettingsRow
        icon={Lock}
        label="Security"
        onPress={() => open("Security")}
      />
      <SettingsRow
        icon={ShieldCheck}
        label="Privacy"
        hint="Choose who can see your information"
        onPress={() => open("Privacy")}
      />
      <SettingsRow
        icon={SunMoon}
        label="Appearance"
        onPress={() => open("Appearance")}
      />
    </Section>
  );
}

export function Help() {
  return (
    <>
      <Hint>
        For sign-in, account or class questions, message a school administrator.
        Never share your password or sign-in links.
      </Hint>
      <Text style={heading}>Find an administrator</Text>
      <Directory initialRole="Administrators" query="" close={(go) => go()} />
      <Section label="Safety and privacy">
        <Hint>
          Open someone’s profile and tap More options to report abuse or block
          messages. You can review blocked accounts in Privacy.
        </Hint>
        <Hint>{credit}</Hint>
      </Section>
    </>
  );
}

export function PreferencesPage({ section }: { section: string }) {
  const notify = useDialog();
  const [prefs, set] = React.useState<Preferences>();
  const [busy, wait] = React.useState(false);
  const [attempt, retry] = React.useState(0);
  const [error, fail] = React.useState("");
  const focused = useIsFocused();
  const { refresh, center } = useInbox();
  React.useEffect(() => {
    if (!focused) return;
    let active = true;
    fail("");
    void api
      .call("preferences")
      .then((p) => {
        if (active) set(p);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [focused, attempt]);
  if (error)
    return (
      <>
        <Hint>{error}</Hint>
        <Action label="Retry" onPress={() => retry((n) => n + 1)} />
      </>
    );
  if (!prefs) return <Skeleton inline />;
  async function save(key: keyof Preferences) {
    if (!prefs || busy) return;
    const patch = { [key]: !prefs[key] };
    wait(true);
    set({ ...prefs, ...patch });
    try {
      set(await api.call("preferences", patch));
      center.refresh.current();
      refresh();
    } catch (e) {
      set(prefs);
      notify("Changes weren’t saved", (e as Error).message);
    } finally {
      wait(false);
    }
  }
  function toggle(key: keyof Preferences, label: string, hint?: string) {
    return (
      <Toggle
        label={label}
        hint={hint}
        value={!!prefs?.[key]}
        disabled={busy}
        onChange={() => void save(key)}
      />
    );
  }
  const previews = toggle(
    "previews",
    "Message previews",
    "Show the sender and message text in push notifications.",
  );
  const receipts = toggle(
    "readReceipts",
    "Read receipts",
    "Let people know when you’ve read their messages.",
  );
  const online = toggle(
    "online",
    "Online status",
    "Show when you’re active to people you message.",
  );
  const notifications = toggle(
    "messageNotifications",
    "Direct messages",
    "Receive a push notification when someone messages you.",
  );
  if (section === "Notifications")
    return (
      <>
        <Hint>Choose which notifications Cogni sends to your devices.</Hint>
        <Section label="In app">
          {toggle("notificationSound", "Sound")}
          {toggle("notificationHaptics", "Haptics")}
        </Section>
        {notifications}
        {previews}
        <Section label="Academics">
          {toggle(
            "classNotifications",
            "Class updates",
            "Receive notifications from your classes.",
          )}
        </Section>
        <Action
          secondary
          label="Device settings"
          onPress={() =>
            void Linking.openSettings().catch(() =>
              notify("Open Settings on your device."),
            )
          }
        />
      </>
    );
  return (
    <>
      <Hint>
        Control how your information is shared with other people on Cogni.
      </Hint>
      <Text style={heading}>Messages</Text>
      {receipts}
      {online}
      <Section label="Profile discovery">
        {toggle(
          "discoverable",
          "Show me in search",
          "People with a profile link or an existing conversation can still reach you.",
        )}
      </Section>
      <Section label="Profile visibility">
        <Hint>
          Turn on a field to share it with anyone signed in who opens your
          profile.
        </Hint>
        {toggle("birthday", "Birthday")}
        {toggle("gender", "Gender")}
        {toggle("email", "Email address")}
        {toggle("contactNumber", "Contact number")}
        {toggle("address", "Address")}
      </Section>
      <Section>
        <SettingsRow
          icon={Ban}
          label="Blocked accounts"
          onPress={() => open("Blocked accounts")}
        />
        <PrivacyLink />
      </Section>
    </>
  );
}
export function Blocks() {
  const { refreshDirectory } = React.useContext(SessionContext)!;
  const notify = useDialog();
  const [rows, set] = React.useState<Person[]>();
  const [attempt, retry] = React.useState(0);
  const [error, fail] = React.useState("");
  const { refresh } = useInbox();
  React.useEffect(() => {
    fail("");
    const controller = new AbortController();
    void api
      .call("blocks", undefined, true, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) set(items);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [attempt]);
  if (error)
    return (
      <>
        <Hint>{error}</Hint>
        <Action label="Retry" onPress={() => retry((n) => n + 1)} />
      </>
    );
  if (!rows) return <Skeleton inline />;
  if (!rows.length) return <Hint>You haven’t blocked anyone.</Hint>;
  return (
    <>
      {rows.map((row) => (
        <View key={row.id} style={{ gap: 12 }}>
          <Text style={s.label}>{row.name}</Text>
          <Action
            secondary
            label="Unblock"
            onPress={() =>
              notify(
                "Unblock " + row.name + "?",
                "You’ll be able to exchange messages again.",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Unblock",
                    onPress: () =>
                      void api
                        .call("users/" + row.id + "/block", { block: false })
                        .then(() => {
                          set((items) => items?.filter((x) => x.id !== row.id));
                          refreshDirectory();
                          refresh();
                        })
                        .catch((e) => notify("Couldn’t unblock", e.message)),
                  },
                ],
              )
            }
          />
        </View>
      ))}
    </>
  );
}
