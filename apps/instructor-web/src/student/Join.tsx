import { useCallback, useEffect, useRef, useState } from "react";
import { invitationCode } from "../../../../packages/shared/invitation";
import { api } from "../services/api";
import type { Actions } from "./learning";

function Scanner({ finish }: { finish: (value?: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let closed = false,
      stream: MediaStream | undefined,
      timer: number;
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 720 } },
        });
        if (closed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const element = video.current!;
        element.srcObject = stream;
        await element.play();
        const { readInvitation } = await import("./qr");
        const canvas = document.createElement("canvas");
        canvas.width = element.videoWidth;
        canvas.height = element.videoHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        async function scan() {
          if (closed) return;
          try {
            context.drawImage(element, 0, 0);
            const text = await readInvitation(
              context.getImageData(0, 0, canvas.width, canvas.height),
            );
            if (closed) return;
            if (text) finish(text);
            else timer = window.setTimeout(scan, 240);
          } catch {
            if (!closed) finish();
          }
        }
        await scan();
      } catch {
        if (!closed) finish();
      }
    }
    void start();
    return () => {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [finish]);
  return (
    <video
      autoPlay
      muted
      playsInline
      ref={video}
      aria-label="Classroom invitation scanner"
    />
  );
}
type Invitation = {
  name: string;
  section?: string;
  year?: string;
  semester?: string;
  enrollment: "available" | "enrolled" | "pending";
};
export function Join({ run, busy }: Actions) {
  const [code, set] = useState(""),
    [invitation, show] = useState<Invitation>(),
    [scanning, scan] = useState(false),
    [error, report] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const finish = useCallback((value?: string) => {
    scan(false);
    show(undefined);
    if (!value)
      return report(
        "Couldn’t scan the QR code. Try a clear image or enter the class code.",
      );
    const normalized = invitationCode(value);
    set(normalized);
    report(normalized ? "" : "Invalid classroom invitation.");
  }, []);
  const [reading, read] = useState(false);
  return (
    <div className="studyColumns">
      <form
        className="studyCard"
        onSubmit={(event) => {
          event.preventDefault();
          const normalized = invitationCode(code);
          if (!normalized)
            return report(
              "Enter a valid classroom code or scan an invitation.",
            );
          report("");
          set(normalized);
          void run(async () =>
            show(await api.call("rooms/invitation/" + normalized)),
          );
        }}
      >
        <label>
          Invite code
          <input
            required
            value={code}
            disabled={busy || scanning || reading}
            onChange={(e) => {
              set(e.target.value);
              show(undefined);
              report("");
            }}
          />
        </label>
        <div className="inline wrap">
          <button
            type="button"
            disabled={busy || reading}
            onClick={() => {
              report("");
              show(undefined);
              scan(!scanning);
            }}
          >
            {scanning ? "Stop camera" : "Scan QR code"}
          </button>
          <button
            type="button"
            disabled={busy || reading || scanning}
            onClick={() => imageInput.current?.click()}
          >
            Choose QR image
          </button>
          <input
            type="file"
            ref={imageInput}
            hidden
            accept="image/png,image/jpeg,image/svg+xml"
            aria-label="QR image"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 8 * 1024 * 1024)
                return report("Choose an image up to 8 MB.");
              read(true);
              try {
                finish(await (await import("./qr")).readInvitation(file));
              } catch {
                finish();
              } finally {
                read(false);
              }
            }}
          />
        </div>
        {scanning && <Scanner finish={finish} />}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || reading || scanning} className="primary">
          Check invitation
        </button>
      </form>
      {invitation && (
        <section className="studyCard">
          <h2>{invitation.name}</h2>
          <p>
            {[invitation.section, invitation.semester, invitation.year]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {invitation.enrollment === "available" ? (
            <>
              <p>Your instructor will review your request.</p>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.call("rooms/" + code + "/join", {});
                    location.assign("/classes");
                  })
                }
              >
                Request enrollment
              </button>
            </>
          ) : (
            <p>
              {invitation.enrollment === "pending"
                ? "Awaiting instructor approval."
                : "You are already enrolled."}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
