import {useVerification} from "../../../packages/shared/useVerification";
import { PrivacyLink } from "./AccountPrivacy";
import { DeviceStage, Welcome } from "../welcome";
import { useDialog } from "./Sheet";
import { useContext, useState } from "react";
import { View, Pressable, TextInput } from "react-native";
import {
  Sun,
  Moon,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  UserRound,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  darkColors,
  floatingShadow,
  sizes,
} from "../../../packages/shared/design";
import { credentialIssue } from "../../../packages/shared/recordFields";
import { Text } from "../Type";
import { BrandMark, palette as c, s } from "../ui";
import { api, SessionContext } from "./session";
import { Button } from "./controls";
export function Credentials() {
  const notify = useDialog();
  const verification=useVerification(api);
  const { run, restoreAccount, say, message, busy, setAppearance } =
    useContext(SessionContext)!;
  const dark = c.canvas === darkColors.canvas;
  const ThemeIcon = dark ? Sun : Moon;
  const insets = useSafeAreaInsets();
  const [fields, set] = useState<Record<string, string>>({});
  const [signup, toggle] = useState(false),
    [visible, reveal] = useState(false);
  const button = (label: string, onPress: () => void, primary = true) => (
    <Button
      {...{ label, onPress, primary }}
      disabled={busy}
      loading={primary && busy}
    />
  );
  const [attempted, validate] = useState(false);
  function authIssue(key: string) {
    return credentialIssue(key.toLowerCase(), fields[key] || "");
  }
  const [formTop, measureForm] = useState(0);
  const [activeField, focusField] = useState("");
  return (
    <Welcome
      formOffset={activeField || verification.email ? formTop : undefined}
      header={
        <View
          style={[
            s.row,
            {
              paddingHorizontal: 20,
              paddingTop: insets.top + 8,
              paddingBottom: 8,
              borderBottomWidth: 1,
              borderColor: c.line,
              justifyContent: "space-between",
            },
          ]}
        >
          <View style={[s.row, { gap: 8, flexShrink: 1 }]}>
            <BrandMark />
            <Text style={[s.title, { fontSize: 25, color: c.primary }]}>
              AcadQuest
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              dark ? "Switch to light mode" : "Switch to dark mode"
            }
            onPress={() => setAppearance(dark ? "light" : "dark")}
            style={({ pressed }) => [
              s.button,
              {
                width: sizes.control,
                minHeight: sizes.control,
                paddingHorizontal: 0,
                paddingVertical: 0,
                borderRadius: sizes.control / 2,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <ThemeIcon size={21} color={c.ink} />
          </Pressable>
        </View>
      }
    >
      <View
        style={{
          paddingTop: 12,
          flexGrow: 1,
          justifyContent: "space-between",
          gap: 12,
          paddingBottom: 16 + insets.bottom,
          paddingHorizontal: 20,
        }}
      >
        <DeviceStage mode="login" />
        <View
          onLayout={(event) => measureForm(event.nativeEvent.layout.y)}
          style={{
            width: "100%",
            maxWidth: 520,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 18,
            paddingBottom: 20,
            borderWidth: 1,
            borderColor: c.line,
            borderRadius: 24,
            backgroundColor: c.paper,
            boxShadow: floatingShadow,
            gap: 12,
          }}
        >
          {verification.email ? <>
            <Text accessibilityRole="header" style={s.title}>Check your email</Text>
            <Text style={s.body}>Use the latest verification link for {verification.email}, then return here to sign in.</Text>
            <Text style={s.note}>Check your spam folder if it hasn’t arrived.</Text>
            {!!verification.notice && <Text accessibilityRole="alert" style={s.note}>{verification.notice}</Text>}
            <Button primary label="Back to sign in" disabled={verification.sending} onPress={verification.back}/>
            <Button label={verification.label} onPress={verification.resend} disabled={verification.disabled} loading={verification.sending}/>
          </>:<>
          <Text accessibilityRole="header" style={s.title}>
            {signup ? "Create your account" : "Welcome back"}
          </Text>
          <Text
            style={[
              s.note,
              {
                marginBottom: 8,
                fontSize: 15,
                lineHeight: 21,
              },
            ]}
          >
            {signup
              ? "Use at least 10 characters for your password. We’ll email you a link to finish registration."
              : "Sign in to continue to AcadQuest."}
          </Text>
          <View style={{ gap: 12 }}>
            {(signup
              ? ["Name", "Email", "Password"]
              : ["Email", "Password"]
            ).map((k) => {
              const Icon =
                k === "Name" ? UserRound : k === "Email" ? Mail : LockKeyhole;
              return (
                <View key={k} style={{ gap: 4 }}>
                  <View
                    style={[
                      s.row,
                      {
                        paddingHorizontal: 14,
                        borderColor: c.border,
                        borderRadius: 12,
                        borderWidth: 1,
                      },
                      activeField === k && s.focusedInput,
                    ]}
                  >
                    <Icon size={21} color={c.muted} />
                    <TextInput
                      accessibilityLabel={k}
                      onFocus={() => focusField(k)}
                      onBlur={() => focusField("")}
                      style={[
                        s.input,
                        {
                          flex: 1,
                          borderWidth: 0,
                          paddingHorizontal: 6,
                        },
                      ]}
                      placeholder={k === "Email" ? "Email address" : k}
                      placeholderTextColor={c.muted}
                      keyboardAppearance={dark ? "dark" : "light"}
                      keyboardType={k === "Email" ? "email-address" : "default"}
                      secureTextEntry={k === "Password" && !visible}
                      autoCapitalize={k === "Name" ? "words" : "none"}
                      autoCorrect={false}
                      autoComplete={
                        k === "Email"
                          ? "email"
                          : k === "Password"
                            ? signup
                              ? "new-password"
                              : "current-password"
                            : "name"
                      }
                      value={fields[k] || ""}
                      onChangeText={(v) => set((old) => ({ ...old, [k]: v }))}
                    />
                    {k === "Password" && (
                      <Pressable
                        accessibilityLabel={
                          visible ? "Hide password" : "Show password"
                        }
                        accessibilityRole="button"
                        hitSlop={12}
                        onPress={() => reveal(!visible)}
                      >
                        {visible ? (
                          <EyeOff color={c.muted} />
                        ) : (
                          <Eye color={c.muted} />
                        )}
                      </Pressable>
                    )}
                  </View>
                  {attempted && !!authIssue(k) && (
                    <Text accessibilityRole="alert" style={{ color: c.danger }}>
                      {authIssue(k)}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
          {!!message && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {message}
            </Text>
          )}
          {button(signup ? "Register" : "Sign In", () => {
            validate(true);
            if (
              (signup
                ? ["Name", "Email", "Password"]
                : ["Email", "Password"]
              ).some(authIssue)
            )
              return;
            return run(async () => {
              const d = {
                email: fields.Email?.trim(),
                password: fields.Password,
              };
              const signedIn=await verification.attempt(d.email,()=>signup ? api.call("register",{...d,name:fields.Name},false):restoreAccount(d));
              toggle(false);
              reveal(false);
              set(signedIn ? {} : {Email:d.email});
              validate(false);
            });
          })}
          {!signup && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Forgot Password?"
              onPress={() =>
                notify(
                  "Password help",
                  "Contact your school administrator for help recovering your account.",
                )
              }
              hitSlop={8}
            >
              <Text
                style={{
                  color: c.pressed,
                  textAlign: "center",
                  fontSize: 15,
                  marginBottom: 6,
                }}
              >
                Forgot Password?
              </Text>
            </Pressable>
          )}
          {!signup && (
            <Text style={[s.note, { textAlign: "center", marginTop: 10 }]}>
              Don’t have an account?
            </Text>
          )}
          {button(
            signup ? "I have an account" : "Create Account",
            () => {
              reveal(false);
              validate(false);
              set({});
              toggle(!signup);
              say("");
            },
            false,
          )}
          </>}
          <PrivacyLink />
        </View>
      </View>
    </Welcome>
  );
}
