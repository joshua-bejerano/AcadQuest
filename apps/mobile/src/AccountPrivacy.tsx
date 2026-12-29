import React from "react";
import { Linking, Pressable } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { FormSheet, useDialog } from "./Sheet";
import { Button, Input } from "./controls";
import { SessionContext, portalOrigin } from "./session";
import {
  studentDeletion,
  instructorDeletion,
} from "../../../packages/shared/privacy";

export function PrivacyLink() {
  const notify = useDialog();
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={8}
      onPress={() =>
        Linking.openURL(portalOrigin + "/privacy").catch(() =>
          notify(
            "Privacy policy",
            "Open " + portalOrigin + "/privacy in your browser.",
          ),
        )
      }
    >
      <Text
        style={[
          s.label,
          {
            color: c.accent,
            textDecorationLine: "underline",
            fontSize: 14,
            textAlign: "center",
          },
        ]}
      >
        Privacy policy
      </Text>
    </Pressable>
  );
}

export function DeleteAccount() {
  const { deleteAccount, teacher, busy } = React.useContext(SessionContext)!;
  const [open, show] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const notify = useDialog();
  function close() {
    setPassword("");
    setError("");
    show(false);
  }
  return (
    <>
      <Button
        label="Delete account"
        onPress={() => show(true)}
        disabled={busy}
      />
      {open && (
        <FormSheet
          dirty={!!password}
          footer={
            <Button
              label={deleting ? "Please wait…" : "Send confirmation email"}
              destructive
              disabled={!password || deleting}
              onPress={async () => {
                setDeleting(true);
                try {
                  await deleteAccount(password);
                  close();
                  notify(
                    "Check your email",
                    "Follow the confirmation link to continue with account deletion.",
                  );
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setDeleting(false);
                }
              }}
            />
          }
          title="Delete your account?"
          busy={deleting}
          close={close}
        >
          <Text style={s.body}>
            {teacher ? instructorDeletion : studentDeletion}
          </Text>
          <Text style={s.note}>
            We’ll email a link for final confirmation. Deletion ends all
            sessions and cannot be undone.
          </Text>
          <Input
            label="Current password"
            password="current-password"
            value={password}
            set={setPassword}
            editable={!deleting}
          />
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={[s.note, { color: c.danger }]}
            >
              {error}
            </Text>
          )}
        </FormSheet>
      )}
    </>
  );
}
