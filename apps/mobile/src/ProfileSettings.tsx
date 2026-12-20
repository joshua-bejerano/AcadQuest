import { credit } from "../../../packages/shared/brand";
import React from "react";
import { View } from "react-native";
import { credentialIssue } from "../../../packages/shared/recordFields";
import type { Appearance } from "../../../packages/shared/design";
import { Segments, palette as c, s } from "../ui";
import { Button, Input } from "./controls";
import { Text } from "../Type";
import { api, SessionContext } from "./session";

const appearanceOptions = ["System", "Light", "Dark"];

export function ProfileSettings() {
  const { admin, appearance, setAppearance, run, busy } =
    React.useContext(SessionContext)!;
  const [values, setValues] = React.useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [issue, setIssue] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const selectedAppearance =
    appearance === "dark"
      ? "Dark"
      : appearance === "light"
        ? "Light"
        : "System";

  function chooseAppearance(value: string) {
    const next = value.toLowerCase() as Appearance;
    if (next === appearance || busy) return;
    if (admin) return setAppearance(next);
    void run(
      () => api.call("appearance", { appearance: next }),
      () => setAppearance(next),
    );
  }

  function changePassword() {
    if (busy) return;
    const problem = !values.currentPassword
      ? "Enter your current password."
      : credentialIssue("password", values.newPassword) ||
        (values.newPassword === values.currentPassword
          ? "Choose a new password different from your current password."
          : values.confirmPassword !== values.newPassword
            ? "Passwords do not match."
            : "");
    setIssue(problem);
    setNotice("");
    if (problem) return;
    void run(
      () =>
        api.call("password", {
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      () => {
        setValues({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setNotice("Password updated.");
      },
    );
  }

  return (
    <View style={{ gap: 24 }}>
      <View style={{ gap: 12 }}>
        <Text style={s.heading}>Appearance</Text>
        <Text style={s.note}>
          Choose a theme or follow your device setting.
        </Text>
        <Segments
          items={appearanceOptions}
          value={selectedAppearance}
          onChange={chooseAppearance}
        />
      </View>
      {!admin && (
        <View style={{ gap: 12 }}>
          <Text style={s.heading}>Change password</Text>
          <Text style={s.note}>
            Verify your current password before choosing a new one.
          </Text>
          {(
            [
              ["currentPassword", "Current password"],
              ["newPassword", "New password"],
              ["confirmPassword", "Confirm new password"],
            ] as const
          ).map(([key, label]) => (
            <Input
              key={key}
              label={label}
              password={
                key === "currentPassword" ? "current-password" : "new-password"
              }
              maxLength={72}
              value={values[key]}
              set={(value) => {
                setValues((old) => ({ ...old, [key]: value }));
                setIssue("");
                setNotice("");
              }}
            />
          ))}
          <Text style={s.note}>
            Use at least 10 characters and no more than 72 bytes.
          </Text>
          {!!issue && (
            <Text
              accessibilityRole="alert"
              style={[s.note, { color: c.danger }]}
            >
              {issue}
            </Text>
          )}
          {!!notice && (
            <Text accessibilityRole="status" style={s.note}>
              {notice}
            </Text>
          )}
          <Button
            label={busy ? "Updating…" : "Update password"}
            primary
            disabled={busy}
            onPress={changePassword}
          />
        </View>
      )}
      <Text style={s.note}>{credit}</Text>
    </View>
  );
}
