import { FormSheet } from "./Sheet";
import { useState, useContext } from "react";
import { View } from "react-native";
import { Text } from "../Type";
import { Thumbnail } from "../Discovery";
import { radius } from "./design";
import { Art, s, palette as c } from "../ui";
import { api, SessionContext } from "./session";
import { ClassroomScanner } from "./ClassroomScanner";
import { invitationCode } from "../../../packages/shared/invitation";
import { Input, Button } from "./controls";
export function JoinClass({
  done,
  close,
}: {
  done: () => void;
  close: () => void;
}) {
  const { busy, run, message } = useContext(SessionContext)!;
  const [code, setCode] = useState("");
  const [invitation, setInvitation] = useState<{
    id: string;
    name: string;
    section?: string;
    year?: string;
    enrollment: "available" | "pending" | "enrolled";
  }>();
  const [invitationError, setInvitationError] = useState("");
  const [checkingInvitation, setCheckingInvitation] = useState(false);
  const [joining, setJoining] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  async function checkInvitation(input = code) {
    const normalized = invitationCode(input);
    setInvitation(undefined);
    setInvitationError("");
    if (!normalized) {
      setInvitationError("Enter a valid classroom code or scan its QR code.");
      return;
    }
    setCheckingInvitation(true);
    setCode(normalized);
    try {
      const result = await api.call("rooms/invitation/" + normalized);
      setInvitation(result);
    } catch (e) {
      setInvitationError((e as Error).message);
    } finally {
      setCheckingInvitation(false);
    }
  }
  function scannedInvitation(value: string) {
    setScannerOpen(false);
    const code = invitationCode(value);
    if (!code) {
      setInvitation(undefined);
      setInvitationError(
        "That QR code is not a valid Cogni classroom invitation.",
      );
      return;
    }
    void checkInvitation(code);
  }
  return (
    <FormSheet
      title="Join a class"
      busy={checkingInvitation || joining}
      close={close}
      dirty={!!code && !invitation}
      footer={
        invitation ? (
          invitation.enrollment === "available" ? (
            <Button
              label={joining ? "Requesting…" : "Request enrollment"}
              primary
              disabled={joining || busy}
              onPress={async () => {
                if (joining || busy) return;
                setJoining(true);
                await run(
                  () => api.call("rooms/" + invitationCode(code) + "/join", {}),
                  () => {
                    setInvitation(undefined);
                    setCode("");
                    done();
                  },
                );
                setJoining(false);
              }}
            />
          ) : (
            <Button label="Done" primary onPress={close} />
          )
        ) : (
          <Button
            primary
            label={checkingInvitation ? "Checking…" : "Check invitation"}
            onPress={() => void checkInvitation()}
            disabled={checkingInvitation || joining || busy}
          />
        )
      }
    >
      {!!message && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {message}
        </Text>
      )}
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 16 }}>
        <Art name="school" size={86} />

        <Text style={[s.note, { textAlign: "center" }]}>
          Enter the invitation code from your instructor or scan the classroom
          QR code.
        </Text>
      </View>
      <Input
        label="Invite code"
        editable={!checkingInvitation && !joining}
        value={code}
        set={(value) => {
          setCode(value);
          setInvitation(undefined);
          setInvitationError("");
        }}
      />
      <View style={{ gap: 12 }}>
        <Button
          label="Scan QR code"
          onPress={() => setScannerOpen(true)}
          disabled={checkingInvitation || joining || busy}
        />
      </View>
      {!!invitationError && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {invitationError}
        </Text>
      )}
      {invitation && (
        <View
          style={{
            padding: 16,
            gap: 14,
            backgroundColor: c.surface,
            borderRadius: radius.media,
          }}
        >
          <View style={s.row}>
            <Thumbnail name={invitation.name} />
            <View style={s.fill}>
              <Text style={s.label}>{invitation.name}</Text>
              <Text style={s.note}>
                {[invitation.section, invitation.year]
                  .filter(Boolean)
                  .join(" · ") || "Classroom"}
              </Text>
            </View>
          </View>
          {invitation.enrollment === "pending" ? (
            <Text style={s.note}>
              Your enrollment request is already awaiting instructor approval.
            </Text>
          ) : invitation.enrollment === "enrolled" ? (
            <Text style={s.note}>You are already enrolled.</Text>
          ) : (
            <>
              <Text style={s.note}>
                Confirm to send an enrollment request to the instructor.
              </Text>
            </>
          )}
        </View>
      )}
      {scannerOpen && (
        <ClassroomScanner
          visible
          close={() => setScannerOpen(false)}
          scanned={scannedInvitation}
        />
      )}
    </FormSheet>
  );
}
