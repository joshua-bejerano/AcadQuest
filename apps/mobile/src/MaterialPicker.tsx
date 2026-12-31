import { surfaceRadius } from "../../../packages/shared/design";
import { Paperclip } from "lucide-react-native";
import { useState } from "react";
import { Image, View, Linking } from "react-native";
import { s, palette as c } from "../ui";
import { Text } from "../Type";
import { Button, type Run } from "./controls";
import { chooseFile } from "./upload";
import { api } from "./session";
import type { Change } from "../../../packages/shared/uploads";
import { lessonAccept } from "../../../packages/shared/documents";
export function MaterialPicker({
  existing,
  value,
  change,
  progress,
  disabled,
  error,
  warn,
  accept,
}: {
  error: string;
  warn: (message: string) => void;
  accept?: string;
  existing?: string;
  value: Change;
  change: (value: Change) => void;
  progress: number;
  disabled?: boolean;
}) {
  const product=accept===".jpg,.jpeg,.png";
  const [busy, wait] = useState(false);
  const name = value === undefined ? existing : value?.name;
  async function choose(photo: boolean) {
    wait(true);
    try {
      const item = await chooseFile(photo, accept);
      if (item) {
        warn("");
        change(item);
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const locked = busy || disabled || progress > 0;
  return (
    <View style={{ gap: 12 }}>
      <Text style={s.label}>
        {accept===".mp4"?"MP4 video":accept === lessonAccept ? "Lesson document" :product?"Reward photo (optional)": "Attachment (optional)"}
      </Text>
      <Text style={s.note}>
        {accept===".mp4"?"MP4 video":accept === lessonAccept ? "PDF or DOCX" :product?"PNG or JPEG": "PDF, PNG or JPEG"} · Up to 8
        MB
      </Text>
      {value?.type.startsWith("image/") && (
        <Image
          resizeMode="contain"
          style={{ height: 148, borderRadius: surfaceRadius, backgroundColor: c.field }}
          source={{ uri: value.uri }}
          accessibilityLabel={value.name}
        />
      )}
      {!!name && (
        <Text>
          {name}
          {value ? " · " + Math.ceil(value.size / 1024) + " KB" : ""}
        </Text>
      )}
      {value === null && (
        <Text style={s.note}>Will be removed when you save.</Text>
      )}
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          disabled={locked}
          label={name ? "Replace file" : "Browse files"}
          onPress={() => choose(false)}
        />
        {(!accept||product) && (
          <Button
            disabled={locked}
            label="Photos"
            onPress={() => choose(true)}
          />
        )}
        {!!name && (
          <Button
            disabled={locked}
            label="Remove"
            onPress={() => {
              warn("");
              change(existing ? null : undefined);
            }}
          />
        )}
        {existing && value !== undefined && (
          <Button
            disabled={locked}
            label="Undo"
            onPress={() => {
              warn("");
              change(undefined);
            }}
          />
        )}
      </View>
      {progress > 0 && (
        <Text accessibilityLiveRegion="polite">Uploading · {progress}%</Text>
      )}
      {!!error && (
        <>
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {error}
          </Text>
          <Button label="Dismiss file error" onPress={() => warn("")} />
        </>
      )}
    </View>
  );
}
export function MaterialLink({
  filename,
  room,
  item,
  student,
  run,
}: {
  room: string;
  filename?: string;
  item: { id: string; fileName?: string };
  student?: string;
  run: Run;
}) {
  return (
    <Button
      icon={Paperclip}
      label={
        "Open " +
        (student
          ? filename || "submission attachment"
          : item.fileName || "material")
      }
      onPress={() =>
        run(async () =>
          Linking.openURL(
            (await api.call("files/" + room + "/" + item.id, { student })).url,
          ),
        )
      }
    />
  );
}
