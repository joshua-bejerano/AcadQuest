import { useContext, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import * as picker from "expo-image-picker";
import { File } from "expo-file-system";
import { Camera } from "lucide-react-native";
import { withFile, type Change } from "../../../../packages/shared/uploads";
import { api, SessionContext } from "../session";
import { Avatar } from "../Headers";
import { CommunityScreen, useBack } from "../CommunityScreen";
import { useActionSheet } from "../QuickActions";
import { elevation, communityColors } from "../design";
import { Action, title } from "../CommunityControls";
import { palette as c, Progress, s } from "../../ui";
import { Text } from "../../Type";
export default function ProfilePhoto() {
  const { user, photo, setPhoto, account } = useContext(SessionContext)!;
  const back = useBack();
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
        const camera = source === "camera";
        const permission = await (camera
          ? picker.requestCameraPermissionsAsync()
          : picker.requestMediaLibraryPermissionsAsync());
        if (!permission.granted) {
          Alert.alert(
            camera ? "Allow camera access" : "Allow photo access",
            "You can change this in Settings.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Settings", onPress: () => void Linking.openSettings() },
            ],
          );
          return;
        }
        const launch = camera
          ? picker.launchCameraAsync
          : picker.launchImageLibraryAsync;
        const result = await launch({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.75,
          preferredAssetRepresentationMode:
            picker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        const file = new File(asset.uri);
        if (file.size > 8 * 1024 * 1024)
          throw Error("Choose a smaller photo, up to 8 MB.");
        const type = asset.mimeType || file.type;
        change = {
          name: file.name,
          size: file.size,
          type,
          data: { uri: file.uri, name: file.name, type } as unknown as Blob,
        };
      }
      if (api.profile()?.id !== account) return;
      const result = await api.call(
        "settings/photo",
        withFile({}, change, track),
      );
      if (api.profile()?.id === account) setPhoto(result.photo ?? undefined);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <CommunityScreen
      close
      footer={<Action label="Done" disabled={busy} onPress={back} />}
    >
      <View style={{ gap: 12 }}>
        <Text style={title}>
          {photo ? "Your profile photo" : "Add a profile photo"}
        </Text>
        <Text style={[s.body, { color: communityColors[c.mode].muted }]}>
          Choose a photo that helps people on AcadQuest recognize you. It will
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
                        "Your initials will replace your photo across AcadQuest.",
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
