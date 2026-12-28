import { useContext, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { pickProfileImage } from "../profileImage";
import { Camera } from "lucide-react-native";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import { api, SessionContext } from "../session";
import { Avatar } from "../Headers";
import { CommunityScreen } from "../CommunityScreen";
import { useDialog, useToast } from "../Sheet";
import { useActionSheet } from "../QuickActions";
import { elevation, communityColors } from "../design";
import { title } from "../CommunityControls";
import { palette as c, Progress, s } from "../../ui";
import { Text } from "../../Type";
export default function ProfilePhoto() {
  const { user, photo, setPhoto, account } = useContext(SessionContext)!;
  const notify = useDialog();
  const toast = useToast();
  const { show, sheet } = useActionSheet();
  const [busy, wait] = useState(false);
  const [progress, track] = useState(0);
  const [error, fail] = useState("");
  const { width } = useWindowDimensions();
  async function update(source: "camera" | "library" | "remove") {
    if (busy) return;
    wait(true);
    fail("");
    track(0);
    try {
      let change: Change = null;
      if (source !== "remove") {
        change = await pickProfileImage(source, notify);
        if (!change) return;
      }
      if (api.profile()?.id !== account) return;
      const result = await api.call(
        "settings/photo",
        withFile({}, change, track),
      );
      if (api.profile()?.id === account) {
        setPhoto(result.photo ?? undefined);
        toast(result.photo ? "Profile photo updated" : "Profile photo removed");
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <CommunityScreen close>
      <View style={{ gap: 12 }}>
        <Text style={title}>
          {photo ? "Your profile photo" : "Add a profile photo"}
        </Text>
        <Text style={[s.body, { color: communityColors[c.mode].muted }]}>
          Choose a photo that helps people on Cogni recognize you. It will
          appear on your profile, in classes and in messages.
        </Text>
      </View>
      <View
        style={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingVertical: 36,
        }}
      >
        <Avatar name={user} size={Math.min(252, width * 0.62)} photo={photo} />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[
            s.row,
            elevation(c),
            {
              paddingHorizontal: 20,
              minHeight: 48,
              borderRadius: 30,
              backgroundColor: c.raised,
              marginTop: -24,
            },
          ]}
          onPress={() =>
            show([
              {
                label: "Select from library",
                run: () => void update("library"),
              },
              { label: "Take a photo", run: () => void update("camera") },
              ...(photo
                ? [
                    {
                      label: "Remove photo",
                      confirmation:
                        "Your initials will replace your photo across Cogni.",
                      run: () => void update("remove"),
                    },
                  ]
                : []),
            ])
          }
        >
          <Camera color={c.ink} size={19} />
          <Text style={s.label}>
            {busy ? "Updating…" : photo ? "Change photo" : "Add photo"}
          </Text>
        </Pressable>
      </View>
      {busy && progress > 0 && (
        <View style={{ gap: 8 }}>
          <Progress value={progress} />
          <Text style={s.note}>
            {progress === 100 ? "Saving photo…" : "Uploading " + progress + "%"}
          </Text>
        </View>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      {sheet}
    </CommunityScreen>
  );
}
