import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import { Linking, Modal, Pressable, View } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { Button } from "./controls";

export function ClassroomScanner({
  visible,
  close,
  scanned,
}: {
  visible: boolean;
  close: () => void;
  scanned: (value: string) => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraError, setCameraError] = useState("");
  const [mode, setMode] = useState<"choose" | "camera">("choose");
  const [processing, setProcessing] = useState(false);
  const [photoSettingsRequired, setPhotoSettingsRequired] = useState(false);
  const locked = useRef(false);

  async function choosePhoto() {
    if (locked.current || processing) return;
    setMode("choose");
    setCameraError("");
    setPhotoSettingsRequired(false);
    setProcessing(true);
    try {
      const access = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!access.granted) {
        setPhotoSettingsRequired(!access.canAskAgain);
        setCameraError("Allow photo access to choose a classroom QR code.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (result.canceled) return;
      const results = await scanFromURLAsync(result.assets[0].uri, ["qr"]);
      const qr = results.find(
        (item) => item.type === "qr" && item.data.trim().length > 0,
      );
      if (!qr) {
        setCameraError("No classroom QR code was found in that photo.");
        return;
      }
      locked.current = true;
      scanned(qr.data);
    } catch (error) {
      setCameraError(
        (error as Error).message || "Could not read the selected photo.",
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={close}
      onShow={() => {
        locked.current = false;
        setMode("choose");
        setCameraError("");
        setPhotoSettingsRequired(false);
        setProcessing(false);
      }}
    >
      <View
        style={[
          s.fill,
          {
            padding: 24,
            paddingTop: 32,
            gap: 20,
            backgroundColor: c.canvas,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={close}
          style={{ alignSelf: "flex-end", padding: 8 }}
        >
          <Text style={[s.label, { textDecorationLine: "underline" }]}>
            Close
          </Text>
        </Pressable>
        <Text accessibilityRole="header" style={s.title}>
          Scan classroom QR code
        </Text>
        {mode === "choose" ? (
          <View style={{ gap: 12 }}>
            <Text style={s.note}>
              Scan a code with your camera, or choose a saved classroom QR
              image.
            </Text>
            <Button
              primary
              label="Scan using Camera"
              onPress={() => {
                setCameraError("");
                setMode("camera");
              }}
            />
            <Button
              disabled={processing}
              label={processing ? "Reading photo…" : "Choose from Photos"}
              onPress={() => void choosePhoto()}
            />
            {cameraError ? (
              <Text accessibilityRole="alert" style={{ color: c.danger }}>
                {cameraError}
              </Text>
            ) : null}
            {photoSettingsRequired && (
              <Button
                label="Open photo settings"
                onPress={() => void Linking.openSettings()}
              />
            )}
          </View>
        ) : !permission ? (
          <Text style={s.note}>Checking camera permission…</Text>
        ) : !permission.granted ? (
          <View style={{ gap: 12 }}>
            <Text style={s.note}>
              AcadQuest needs camera access to scan an instructor's classroom
              invitation.
            </Text>
            <Button
              primary
              label={
                permission.canAskAgain
                  ? "Allow camera access"
                  : "Open camera settings"
              }
              onPress={() =>
                permission.canAskAgain
                  ? void requestPermission()
                  : void Linking.openSettings()
              }
            />
            <Button
              label="Choose another option"
              onPress={() => setMode("choose")}
            />
          </View>
        ) : cameraError ? (
          <View style={{ gap: 12 }}>
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {cameraError}
            </Text>
            <Button
              label="Try camera again"
              onPress={() => setCameraError("")}
            />
            <Button
              label="Choose from Photos"
              disabled={processing}
              onPress={() => void choosePhoto()}
            />
            <Button
              label="Choose another option"
              onPress={() => setMode("choose")}
            />
          </View>
        ) : (
          <View
            style={{
              flex: 1,
              minHeight: 300,
              borderRadius: 22,
              overflow: "hidden",
              backgroundColor: "#111",
            }}
          >
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              active={visible}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onMountError={(event) => setCameraError(event.message)}
              onBarcodeScanned={({ data }) => {
                if (locked.current) return;
                locked.current = true;
                scanned(data);
              }}
            />
            <View
              style={{
                position: "absolute",
                left: 12,
                right: 12,
                bottom: 12,
                gap: 8,
              }}
            >
              <Button
                label="Choose from Photos"
                disabled={processing}
                onPress={() => void choosePhoto()}
              />
              <Button
                label="Choose another option"
                onPress={() => setMode("choose")}
              />
            </View>
          </View>
        )}
        <Text style={s.note}>
          You can also enter the invitation code manually.
        </Text>
      </View>
    </Modal>
  );
}
