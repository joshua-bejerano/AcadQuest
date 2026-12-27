import Constants from "expo-constants";
import { downloads } from "../../packages/shared/downloads";
import {
  Linking,
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { ArrowRight, ArrowLeft, Sun, Moon } from "lucide-react-native";
import { Text } from "./Type";
import { s, pageFrame, Button, palette as c } from "./ui";
import { HeaderButton } from "./src/Headers";

import { useDialog } from "./src/Sheet";
import { Wordmark } from "./src/Brand";
import { WelcomeSlides } from "./src/WelcomeSlides";
import { useContext } from "react";
import { SessionContext } from "./src/session";
const platforms = downloads(
  Constants.expoConfig?.extra?.iosDownload,
  Constants.expoConfig?.extra?.androidDownload,
);
function DownloadButtons() {
  const notify = useDialog();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {platforms
        .filter((x) => x.url)
        .map(({ url, label, path, viewBox }) => {
          const color = url ? c.onPrimary : c.ink;
          return (
            <Pressable
              key={label}
              accessibilityRole={url ? "link" : "button"}
              accessibilityState={{ disabled: !url }}
              disabled={!url}
              onPress={() =>
                url &&
                Linking.openURL(url).catch(() =>
                  notify("Unable to open download", "Please try again later."),
                )
              }
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: 205,
                flexDirection: "row",
                gap: 8,
                justifyContent: "center",
                alignItems: "center",
                minHeight: 54,
                padding: 10,
                borderWidth: 1,
                borderRadius: 14,
                borderColor: url ? c.primary : c.border,
                backgroundColor: url
                  ? pressed
                    ? c.pressed
                    : c.primary
                  : c.paper,
              })}
            >
              <SvgXml
                width={21}
                height={22}
                xml={`<svg viewBox="${viewBox}"><path d="${path}" fill="${color}" fill-rule="evenodd"/></svg>`}
              />
              <View style={{ flexShrink: 1 }}>
                <Text style={[s.label, { color, fontSize: 14 }]}>{label}</Text>
                {!url && (
                  <Text style={[s.note, { fontSize: 12 }]}>Coming Soon</Text>
                )}
              </View>
            </Pressable>
          );
        })}
    </View>
  );
}
export function Welcome({
  children,
  back,
  start,
}: {
  children?: React.ReactNode;
  back?: () => void;
  start: () => void;
}) {
  const safe = useSafeAreaInsets();
  const dark = c.mode === "dark";
  const { setAppearance } = useContext(SessionContext)!;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: c.canvas, paddingTop: safe.top }}
    >
      <ScrollView
        key={back ? "account" : "intro"}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          s.page,
          {
            flexGrow: 1,
            maxWidth: 540,
            ...(back && { paddingHorizontal: 24 }),
            paddingTop: 8,
            paddingBottom: back ? safe.bottom + 24 : 8,
            gap: 12,
          },
        ]}
      >
        <View style={[s.row, { justifyContent: "space-between" }]}>
          {back ? (
            <HeaderButton label="Back" icon={ArrowLeft} action={back} />
          ) : (
            <Wordmark />
          )}
          <HeaderButton
            action={() => setAppearance(dark ? "light" : "dark")}
            label={dark ? "Switch to light mode" : "Switch to dark mode"}
            icon={dark ? Sun : Moon}
          />
        </View>
        {back ? (
          <View style={{ flexGrow: 1, justifyContent: "center", gap: 16 }}>
            <View style={{ alignSelf: "center", marginBottom: 6 }}>
              <Wordmark size={28} />
            </View>
            {children}
          </View>
        ) : (
          <>
            <WelcomeSlides />
            {platforms.some((x) => x.url) && <DownloadButtons />}
          </>
        )}
      </ScrollView>
      {!back && (
        <View
          style={[
            pageFrame,
            {
              maxWidth: 540,
              paddingTop: 8,
              paddingBottom: Math.max(20, safe.bottom + 8),
            },
          ]}
        >
          <Button
            label="Get Started"
            primary
            icon={ArrowRight}
            onPress={start}
          />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
