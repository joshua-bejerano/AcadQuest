import { PrivacyLink, DeleteAccount } from "./AccountPrivacy";
import { router, useIsFocused } from "expo-router";
import { Alert, Linking } from "react-native";
import {
  Pencil,
  Settings,
  School,
  ShieldCheck,
  Lock,
  UserRound,
  Bell,
  Camera,
  SunMoon,
  MessageCircle,
  Info,
  CircleHelp,
  GraduationCap,
  LogOut,
  Ban,
  MessagesSquare,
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
import { ProfileIdentity } from "./Details";
import { Directory } from "./Directory";
import { useInbox } from "./Inbox";
import { credit } from "../../../packages/shared/brand";
import React from "react";
import { View } from "react-native";
import { credentialIssue } from "../../../packages/shared/recordFields";
import type { Appearance } from "../../../packages/shared/design";
import { Skeleton, palette as c, s } from "../ui";
import { Input } from "./controls";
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
      () => api.call("appearance", { appearance: next }),
      () => setAppearance(next),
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
        setNotice("Password updated.");
      },
    );
  }

  return (
    <View style={{ gap: 24 }}>
      {!!message && (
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
        <View style={{ gap: 12 }}>
          <Text style={s.heading}>Change password</Text>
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
                key === "currentPassword" ? "current-password" : "new-password"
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
          <Action
            label={busy ? "Updating…" : "Update password"}
            loading={busy}
            onPress={changePassword}
          />
        </View>
      )}
      {section === "Security" && !admin && (
        <Section label="Account deletion">
          <DeleteAccount />
        </Section>
      )}
    </View>
  );
}
const open = (section: string) =>
  router.push({ pathname: "/account", params: { section } });
export function ProfileSettings() {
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
          <ProfileIdentity person={person} own summary />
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
        <SettingsRow
          icon={Camera}
          label="Profile photo"
          onPress={() => router.push("/profile-photo")}
        />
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
          <SettingsRow
            icon={Bell}
            label="Notifications"
            onPress={() => router.push("/alerts")}
          />
        </Section>
      )}
      <Section>
        <SettingsRow
          icon={CircleHelp}
          label="Help and support"
          onPress={() => open("Help and support")}
        />
        {!teacher && (
          <SettingsRow
            icon={Info}
            label="About AcadQuest"
            onPress={() => router.push("/about")}
          />
        )}
        <SettingsRow
          icon={LogOut}
          label="Log out"
          onPress={() =>
            Alert.alert("Log out?", undefined, [
              { text: "Cancel", style: "cancel" },
              {
                text: "Log out",
                style: "destructive",
                onPress: () =>
                  void signOut().catch((e) =>
                    Alert.alert("Unable to log out", e.message),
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
    <>
      <SettingsRow
        icon={Pencil}
        label="Edit profile"
        hint="Name, biography and academic details"
        onPress={() => router.push("/edit-profile")}
      />
      <SettingsRow
        icon={Camera}
        label="Profile photo"
        onPress={() => router.push("/profile-photo")}
      />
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
          icon={Bell}
          label="Notifications"
          onPress={() => open("Notifications")}
        />
        <SettingsRow
          icon={SunMoon}
          label="Appearance"
          onPress={() => open("Appearance")}
        />
        <SettingsRow
          icon={MessagesSquare}
          label="Messaging preferences"
          onPress={() => open("Messaging preferences")}
        />
      </Section>
      <Section>
        <SettingsRow
          icon={CircleHelp}
          label="Help and support"
          onPress={() => open("Help and support")}
        />
        <PrivacyLink />
      </Section>
    </>
  );
}

export function Help() {
  return (
    <>
      <Hint>
        For sign-in, account or class questions, message a school administrator.
        Never share your password or verification codes.
      </Hint>
      <Text style={heading}>Find an administrator</Text>
      <Directory initialRole="Administrators" query="" close={(go) => go()} />
      <Section label="Safety and privacy">
        <Hint>
          Open someone’s profile and tap More options to report abuse or block
          messages. You can review blocked accounts in Privacy.
        </Hint>
        <PrivacyLink />
        <Hint>{credit}</Hint>
      </Section>
    </>
  );
}

export function PreferencesPage({ section }: { section: string }) {
  const [prefs, set] = React.useState<Preferences>();
  const [busy, wait] = React.useState(false);
  const [attempt, retry] = React.useState(0);
  const [error, fail] = React.useState("");
  const focused = useIsFocused();
  const { refresh } = useInbox();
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
      refresh();
    } catch (e) {
      set(prefs);
      Alert.alert("Changes weren’t saved", (e as Error).message);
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
        <Hint>Choose which notifications AcadQuest sends to your devices.</Hint>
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
              Alert.alert("Open Settings on your device."),
            )
          }
        />
      </>
    );
  if (section === "Messaging preferences")
    return (
      <>
        <Hint>
          Anyone with an active AcadQuest account can message you unless you’ve
          blocked each other.
        </Hint>
        {receipts}
        {online}
        <Section label="Notifications">
          {notifications}
          {previews}
        </Section>
        <SettingsRow
          icon={Ban}
          label="Blocked accounts"
          onPress={() => open("Blocked accounts")}
        />
      </>
    );
  return (
    <>
      <Hint>
        Control how your information is shared with other people on AcadQuest.
      </Hint>
      <Text style={heading}>Messages</Text>
      {receipts}
      {online}
      {previews}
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
  const [rows, set] = React.useState<Person[]>();
  const [attempt, retry] = React.useState(0);
  const [error, fail] = React.useState("");
  const { refresh } = useInbox();
  React.useEffect(() => {
    fail("");
    void api
      .call("blocks")
      .then(set)
      .catch((e) => fail(e.message));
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
              Alert.alert(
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
                          refresh();
                        })
                        .catch((e) =>
                          Alert.alert("Couldn’t unblock", e.message),
                        ),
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
