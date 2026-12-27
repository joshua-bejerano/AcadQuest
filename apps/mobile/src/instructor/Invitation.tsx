import { Sheet, usePrompt } from "../Sheet";
import { sectionLabel } from "../../../../packages/shared/design";
import { HeaderButton } from "../Headers";
import { Text } from "../../Type";
import type { Room } from "../../../../packages/shared";
import { s } from "../../ui";
import { Button, type Run } from "../controls";
import { api } from "../session";
import { useRef, useState } from "react";
import { useWindowDimensions, Share as NativeShare, View } from "react-native";
import { Copy, Download, Share2 } from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import QRCode from "react-native-qrcode-svg";
import { File, Paths } from "expo-file-system";
export function shareInvitation(r: Room) {
  return NativeShare.share({
    title: r.name,
    message: r.name + " · Join using " + r.code,
  });
}
export function Invitation({ r, run }: { r: Room; run: Run }) {
  const [notify, prompt] = usePrompt();
  const { width } = useWindowDimensions();
  const [showQr, setShowQr] = useState(false);
  const qr = useRef<{
    toDataURL: (callback: (base64: string) => void) => void;
  } | null>(null);
  async function exportQr() {
    if (!(await Sharing.isAvailableAsync()))
      throw Error("File sharing is unavailable on this device.");
    const image = await new Promise<string>((resolve, reject) => {
      if (!qr.current) return reject(Error("The QR code is not ready yet."));
      qr.current.toDataURL(resolve);
    });
    const file = new File(Paths.cache, "acadquest-classroom-qr.png");
    try {
      await file.write(image, { encoding: "base64" });
      await Sharing.shareAsync(file.uri, {
        mimeType: "image/png",
        dialogTitle: "Save or share classroom QR code",
      });
    } finally {
      if (file.exists) file.delete();
    }
  }
  async function copyCode() {
    try {
      if (!(await Clipboard.setStringAsync(r.code)))
        throw Error("Select the code to copy it manually.");
      notify("Code copied");
    } catch (error) {
      notify("Could not copy code", (error as Error).message);
    }
  }
  return (
    <>
      <HeaderButton
        label={"Share " + r.name}
        icon={Share2}
        action={() => setShowQr(true)}
      />
      <Sheet
        visible={showQr}
        prompt={prompt}
        title="Share classroom"
        closeLabel="Close share classroom"
        close={() => setShowQr(false)}
      >
        <View style={{ alignItems: "center", gap: 16 }}>
          <QRCode
            quietZone={16}
            value={r.code}
            size={Math.min(256, width - 86)}
            ecl="H"
            getRef={(node) => {
              qr.current = node;
            }}
          />
          <Text accessibilityRole="header" style={s.heading}>
            {r.name}
          </Text>
          <Text style={s.note}>
            {[sectionLabel(r.section), r.semester, r.year]
              .filter(Boolean)
              .join(" · ") || "Classroom"}
          </Text>
          <Text selectable style={s.label}>
            Invitation code · {r.code}
          </Text>
        </View>
        <Button icon={Copy} label="Copy Code" onPress={() => void copyCode()} />
        <Button
          icon={Download}
          label="Save or share QR code"
          onPress={() =>
            void run(() => exportQr()).catch((error) =>
              notify("QR export failed", (error as Error).message),
            )
          }
        />
        <Button
          primary
          icon={Share2}
          label="Share invitation"
          onPress={() =>
            void shareInvitation(r).catch((error) =>
              notify("Could not share classroom", error.message),
            )
          }
        />
        <Button
          label="Regenerate invitation code"
          onPress={() =>
            notify(
              "Replace this invitation code?",
              "Existing QR codes will stop working.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Regenerate",
                  style: "destructive",
                  onPress: () =>
                    void run(async () => {
                      await api.call("rooms/" + r.id + "/regenerateCode", {});
                      setShowQr(false);
                    }),
                },
              ],
            )
          }
        />
      </Sheet>
    </>
  );
}
