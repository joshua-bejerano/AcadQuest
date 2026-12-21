import React from "react";
import { Linking, Pressable } from "react-native";
import { Text } from "../Type";
import { palette as c, s } from "../ui";
import { Sheet, useDialog } from "./Sheet";
import { Button, Input } from "./controls";
import { SessionContext, portalOrigin } from "./session";
import {
  deletionResult,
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
      <Text style={[s.label, { color: c.primary, textAlign: "center" }]}>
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
        <Sheet title="Delete your account?" busy={deleting} close={close}>
          <Text style={s.body}>
            {teacher ? instructorDeletion : studentDeletion}
          </Text>
          <Text style={s.note}>
            This ends all sessions and cannot be undone.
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
          <Button label="Cancel" disabled={deleting} onPress={close} />
          <Button
            label={deleting ? "Please wait…" : "Confirm deletion"}
            destructive
            disabled={!password || deleting}
            onPress={async () => {
              setDeleting(true);
              try {
                const { pending } = await deleteAccount(password);
                close();
                notify(
                  pending ? "Deletion requested" : "Account deleted",
                  deletionResult(pending),
                );
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setDeleting(false);
              }
            }}
          />
        </Sheet>
      )}
    </>
  );
}
