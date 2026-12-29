import { File, Paths } from "expo-file-system";
import * as documents from "expo-document-picker";
import * as images from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { fileIssue, type Attachment } from "../../../packages/shared/uploads";
import { documentContentsIssue, lessonAccept } from "../../../packages/shared/documents";
import { api } from "./session";

export async function chooseFile(
  photo = false,
  accept?: string,
  mb?: number,
): Promise<Attachment | undefined> {
  let name: string, uri: string;
  if (photo) {
    const result = await images.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      preferredAssetRepresentationMode:
        images.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    uri = asset.uri;
    name = asset.fileName || new File(uri).name;
    const ext =
      asset.mimeType === "image/jpeg" || /\.jpe?g$/i.test(uri)
        ? ".jpg"
        : asset.mimeType === "image/png" || /\.png$/i.test(uri)
          ? ".png"
          : "";
    if (ext) name = name.replace(/\.[^.]+$/, "") + ext;
  } else {
    const result = await documents.getDocumentAsync({
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    ({ uri, name } = result.assets[0]);
  }
  const file = new File(uri);
  if (!file.exists || !file.size) throw Error("Choose a readable, non-empty file.");
  const size = file.size;
  const issue = fileIssue(name, size, accept, mb);
  if (issue) throw Error(issue);
  if (accept === lessonAccept) {
    const invalid = await documentContentsIssue(
      name,
      await file.arrayBuffer(),
    );
    if (invalid) throw Error(invalid);
  }
  const type = /\.mp4$/i.test(name)?"video/mp4":/\.pdf$/i.test(name)
    ? "application/pdf"
    : /\.docx$/i.test(name)
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    : /\.png$/i.test(name)
      ? "image/png"
      : /\.jpe?g$/i.test(name)
        ? "image/jpeg"
        : /\.xlsx$/i.test(name)
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : /\.xml$/i.test(name)
            ? "application/xml"
            : "text/plain";
  // React Native's XMLHttpRequest accepts a URI part and streams the file from disk.
  return {
    name,
    size,
    uri,
    type,
    data: { uri, name, type } as unknown as Blob,
  };
}
export async function shareTemplate(path: string, name: string) {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable on this device.");
  const file = new File(Paths.cache, name);
  try {
    file.write(await api.call(path));
    await Sharing.shareAsync(file.uri);
  } finally {
    if (file.exists) file.delete();
  }
}
