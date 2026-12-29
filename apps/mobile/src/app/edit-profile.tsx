import { useContext, useEffect, useState } from "react";
import { router, useNavigation } from "expo-router";
import { Camera } from "lucide-react-native";
import { FormSheet, useToast } from "../Sheet";
import { View } from "react-native";
import type { PersonalDetails } from "../../../../packages/shared/community";
import { api, SessionContext } from "../session";
import { useBack } from "../CommunityScreen";
import { PersonalFields, phoneIssue } from "../PersonalDetails";
import { Hint, Segmented, SettingsRow } from "../CommunityControls";
import { Button, Input } from "../controls";
import { Text } from "../../Type";
import { Skeleton, palette as c, s } from "../../ui";
type Settings = PersonalDetails & {
  name: string;
  compact: boolean;
  version: number;
};
export default function EditProfile() {
  const { teacher, admin, updateName, teachingRevision } =
    useContext(SessionContext)!;
  const back = useBack();
  const navigation = useNavigation();
  const toast = useToast();
  const [initial, baseline] = useState<Settings>();
  const [details, change] = useState<Settings>();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [submitted, submit] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    void api
      .call("settings")
      .then((values: Settings) => {
        if (live) {
          baseline(values);
          change(values);
        }
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  async function save() {
    submit(true);
    if (!details || !details.name.trim() || phoneIssue(details) || busy) return;
    wait(true);
    fail("");
    try {
      await api.call(admin ? "settings/details" : "settings", {
        ...details,
        compact: teacher && !admin ? details.compact : undefined,
      });
      updateName(details.name.trim());
      teachingRevision.current++;
      toast("Profile updated");
      if (navigation.isFocused()) back();
      else wait(false);
    } catch (e) {
      fail((e as Error).message);
      wait(false);
    }
  }
  return (
    <FormSheet
      title="Edit profile"
      busy={busy}
      close={back}
      dirty={JSON.stringify(details) !== JSON.stringify(initial)}
      footer={
        details && (
          <Button primary label="Save changes" loading={busy} onPress={save} />
        )
      }
    >
      {details ? (
        <View style={{ gap: 18 }} pointerEvents={busy ? "none" : "auto"}>
          <SettingsRow
            label="Profile photo"
            icon={Camera}
            onPress={() => router.push("/profile-photo")}
          />
          <Input
            accountField
            label="Full name"
            editable={!admin}
            value={details.name}
            maxLength={100}
            submitted={submitted}
            issue={details.name.trim() ? "" : "Enter your full name."}
            set={(name) => change({ ...details, name })}
          />
          <View style={{ gap: 6 }}>
            <Input
              accountField
              label="About me"
              multi
              maxLength={1000}
              value={details.bio}
              set={(bio) => change({ ...details, bio })}
            />
            <Text style={s.note}>
              Anyone signed in can see your name, photo and biography.
            </Text>
          </View>
          {admin && (
            <Hint>Your administrator name is managed by the server.</Hint>
          )}
          <Text style={s.heading}>Academic information</Text>
          <Hint>These optional details appear on your public profile.</Hint>
          {(
            [
              ["institution", "Institution", 150],
              ["department", "Department", 120],
              [
                "program",
                teacher ? "Specialization" : "Course or program",
                120,
              ],
              ["yearLevel", "Year level", 40],
            ] as const
          ).map(([key, label, max]) =>
            teacher && key === "yearLevel" ? null : (
              <Input
                accountField
                key={key}
                label={label}
                maxLength={max}
                value={details[key]}
                set={(value) => change({ ...details, [key]: value })}
              />
            ),
          )}
          <PersonalFields
            value={details}
            set={(fields) => change({ ...details, ...fields })}
            submitted={submitted}
          />
          {teacher && !admin && (
            <>
              <Text style={s.label}>Website navigation</Text>
              <Segmented
                items={["Standard", "Compact"]}
                value={details.compact ? "Compact" : "Standard"}
                onChange={(value) =>
                  change({ ...details, compact: value === "Compact" })
                }
              />
            </>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {error}
            </Text>
          )}
        </View>
      ) : error ? (
        <>
          <Text>{error}</Text>
          <Button
            label="Retry"
            onPress={() => {
              fail("");
              retry((n) => n + 1);
            }}
          />
        </>
      ) : (
        <Skeleton inline />
      )}
    </FormSheet>
  );
}
