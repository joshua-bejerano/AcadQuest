import { Linking } from "react-native";
import * as picker from "expo-image-picker";
import { File } from "expo-file-system";
import type { Attachment } from "../../../packages/shared/uploads";
import type { useDialog } from "./Sheet";

export async function pickProfileImage(
  source: "camera" | "library",
  notify: ReturnType<typeof useDialog>,
): Promise<Attachment | undefined> {
  const camera = source === "camera";
  if (camera && !(await picker.requestCameraPermissionsAsync()).granted) {
    notify("Allow camera access", "You can change this in Settings.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Settings",
        onPress: () =>
          void Linking.openSettings().catch(() =>
            notify("Open Settings on your device."),
          ),
      },
    ]);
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
  if (!file.exists || !file.size) throw Error("This photo could not be read. Choose another photo.");
  if (file.size > 8 * 1024 * 1024)
    throw Error("Choose a smaller photo, up to 8 MB.");
  const type = asset.mimeType || file.type;
  return {
    uri: file.uri,
    name: file.name,
    size: file.size,
    type,
    data: { uri: file.uri, name: file.name, type } as unknown as Blob,
  };
}
