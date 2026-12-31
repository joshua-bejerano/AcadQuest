import { surfaceRadius } from "../../../packages/shared/design";
import { useEffect, useState, type ReactNode } from "react";
import { Image } from "react-native";
import { palette } from "../palette";
import { api } from "./session";
export function RewardImage({
  file,
  size,
  children,
}: {
  file?: string;
  size?: number;
  children: ReactNode;
}) {
  const [image, set] = useState<{ file: string; uri: string }>();
  useEffect(() => {
    if (!file) return;
    const controller = new AbortController();
    api
      .call(
        "reward-images/" + encodeURIComponent(file),
        undefined,
        true,
        controller.signal,
      )
      .then(({ uri }) => {
        if (!controller.signal.aborted) set({ file, uri });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [file]);
  if (!file || image?.file !== file) return children;
  return (
    <Image
      source={{ uri: image.uri }}
      resizeMode="contain"
      style={{
        width: size || "100%",
        aspectRatio: 1,
        borderRadius: surfaceRadius,
        backgroundColor: palette.surface,
      }}
    />
  );
}
