import { PersonalFields, phoneIssue } from "./PersonalDetails";
import type { PersonalDetails } from "../../../packages/shared/community";
import { useVerification } from "../../../packages/shared/useVerification";
import { PrivacyLink } from "./AccountPrivacy";
import { Welcome } from "../welcome";
import { useDialog } from "./Sheet";
import { useContext, useState } from "react";
import { View, Pressable, TextInput } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { credentialIssue } from "../../../packages/shared/recordFields";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { api, SessionContext } from "./session";
import { Button } from "./controls";
export function Credentials() {
  const notify = useDialog();
  const verification = useVerification(api);
  const { run, restoreAccount, say, message, busy } =
    useContext(SessionContext)!;

  const [details, changeDetails] = useState<PersonalDetails>({});
  const [login, showLogin] = useState(false);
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
  const [activeField, focusField] = useState("");
  return (
    <Welcome
      start={() => showLogin(true)}
      back={
        login
          ? () => {
              if (busy) return;
              if (verification.email) return verification.back();
              if (signup) toggle(false);
              else showLogin(false);
              validate(false);
              set({});
              changeDetails({});
              say("");
              reveal(false);
            }
          : undefined
      }
    >
      {verification.email ? (
        <>
          <Text
            accessibilityRole="header"
            style={[s.title, { textAlign: "center" }]}
          >
            Check your email
          </Text>
          <Text style={s.body}>
            Use the latest verification link for{" "}
            {verification.email.replace(/^(.).*@/, "$1•••@")}, then return here
            to sign in.
          </Text>
          <Text style={s.note}>
            Check your spam folder if it hasn’t arrived.
          </Text>
          {!!verification.notice && (
            <Text accessibilityRole="alert" style={s.note}>
              {verification.notice}
            </Text>
          )}
          <Button
            primary
            label="Back to sign in"
            disabled={verification.sending}
            onPress={verification.back}
          />
          <Button
            label={verification.label}
            onPress={verification.resend}
            disabled={verification.disabled}
            loading={verification.sending}
          />
        </>
      ) : (
        <>
          <Text
            accessibilityRole="header"
            style={[s.title, { textAlign: signup ? "left" : "center" }]}
          >
            {signup ? "Create your account" : "Welcome back"}
          </Text>
          <Text
            style={[
              s.note,
              {
                textAlign: signup ? "left" : "center",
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
          <View style={{ gap: 8 }}>
            {(signup
              ? ["Name", "Email", "Password"]
              : ["Email", "Password"]
            ).map((k) => {
              return (
                <View key={k} style={{ gap: 4 }}>
                  <View
                    style={[
                      s.row,
                      {
                        paddingHorizontal: 14,
                        backgroundColor: c.field,
                        borderColor:
                          attempted && authIssue(k) ? c.danger : c.strong,
                        borderRadius: 12,
                        borderWidth: 1,
                      },
                      activeField === k && s.focusedInput,
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      {(!!fields[k] || activeField === k) && (
                        <Text
                          style={[
                            s.note,
                            { fontSize: 12, lineHeight: 16, paddingTop: 6 },
                          ]}
                        >
                          {k}
                        </Text>
                      )}
                      <TextInput
                        selectionColor={c.accent}
                        accessibilityLabel={k}
                        onFocus={() => focusField(k)}
                        onBlur={() => focusField("")}
                        style={[
                          s.input,
                          {
                            minHeight: fields[k] || activeField === k ? 34 : 56,
                            padding: 0,
                            outlineStyle: "solid",
                            outlineWidth: 0,
                            borderWidth: 0,
                          },
                        ]}
                        placeholder={
                          activeField === k
                            ? ""
                            : k === "Email"
                              ? "Email address"
                              : k
                        }
                        placeholderTextColor={c.muted}
                        keyboardAppearance={c.mode}
                        keyboardType={
                          k === "Email" ? "email-address" : "default"
                        }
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
                    </View>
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
          {signup && (
            <PersonalFields
              value={details}
              set={changeDetails}
              submitted={attempted}
            />
          )}
          {!!message && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {message}
            </Text>
          )}
          {button(signup ? "Register" : "Sign in", () => {
            validate(true);
            if (
              (signup
                ? ["Name", "Email", "Password"]
                : ["Email", "Password"]
              ).some(authIssue) ||
              (signup && phoneIssue(details))
            )
              return;
            return run(async () => {
              const d = {
                email: fields.Email?.trim(),
                password: fields.Password,
              };
              const signedIn = await verification.attempt(d.email, () =>
                signup
                  ? api.call(
                      "register",
                      { ...d, name: fields.Name, ...details },
                      false,
                    )
                  : restoreAccount(d),
              );
              toggle(false);
              reveal(false);
              changeDetails({});
              set(signedIn ? {} : { Email: d.email });
              validate(false);
            });
          })}
          {!signup && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Forgot password?"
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
                  color: c.accent,
                  textAlign: "center",
                  fontSize: 15,
                  marginBottom: 6,
                }}
              >
                Forgot password?
              </Text>
            </Pressable>
          )}
          {!signup && (
            <Text style={[s.note, { textAlign: "center", marginTop: 10 }]}>
              New to AcadQuest?
            </Text>
          )}
          {button(
            signup ? "I have an account" : "Create account",
            () => {
              reveal(false);
              validate(false);
              set({});
              changeDetails({});
              toggle(!signup);
              say("");
            },
            false,
          )}
        </>
      )}
      <PrivacyLink />
    </Welcome>
  );
}
