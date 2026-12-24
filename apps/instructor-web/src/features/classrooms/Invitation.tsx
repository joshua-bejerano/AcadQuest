import { sectionLabel } from "../../../../../packages/shared/design";
import { useRef, useState } from "react";
import { Copy, Download, Share } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Room } from "../../../../../packages/shared";
import { Dialog, confirmAction } from "../../components/Controls";

export function Invitation({
  room,
  regenerate,
}: {
  room: Room;
  regenerate?: () => Promise<unknown>;
}) {
  const [notice, setNotice] = useState("");
  const [open, show] = useState(false);
  const qr = useRef<HTMLDivElement>(null);

  async function copy() {
    setNotice("");
    try {
      await navigator.clipboard.writeText(room.code);
      setNotice("Code copied.");
    } catch {
      setNotice("Select the code to copy it manually.");
    }
  }

  function svg() {
    const node = qr.current?.querySelector("svg");
    if (!node) throw Error("The QR code is not ready yet.");
    return new XMLSerializer().serializeToString(node);
  }

  function download() {
    try {
      const url = URL.createObjectURL(
        new Blob([svg()], { type: "image/svg+xml;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `acadquest-${room.name.replace(/[^a-z0-9-]+/gi, "-")}.svg`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("QR code downloaded.");
    } catch (error) {
      setNotice((error as Error).message);
    }
  }

  async function share() {
    const text = `Join ${room.name} using ${room.code}`;
    if (typeof navigator.share !== "function") {
      try {
        await navigator.clipboard.writeText(text);
        setNotice("Sharing is unavailable; invitation details copied.");
      } catch {
        setNotice("Sharing is unavailable. Copy the invitation code instead.");
      }
      return;
    }

    try {
      const image = new Image();
      const source = URL.createObjectURL(
        new Blob([svg()], { type: "image/svg+xml;charset=utf-8" }),
      );
      let file: File;
      try {
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () =>
            reject(Error("The QR image could not be prepared."));
          image.src = source;
        });
        const canvas = document.createElement("canvas");
        canvas.width = 1024;
        canvas.height = 1024;
        const context = canvas.getContext("2d");
        if (!context) throw Error("QR image sharing is unavailable.");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) =>
              result
                ? resolve(result)
                : reject(Error("The QR image could not be prepared.")),
            "image/png",
          );
        });
        file = new File([blob], "acadquest-classroom.png", {
          type: "image/png",
        });
      } finally {
        URL.revokeObjectURL(source);
      }

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: room.name, text });
      } else {
        await navigator.share({ title: room.name, text });
      }
      setNotice("Classroom shared.");
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setNotice("Could not share classroom.");
    }
  }

  return (
    <>
      <button
        className="classroomShare"
        aria-label={`Share ${room.name}`}
        onClick={() => {
          setNotice("");
          show(true);
        }}
      >
        <Share aria-hidden />
        <span>Share</span>
      </button>
      {open && (
        <Dialog title="Share classroom" close={() => show(false)}>
          <div className="shareClassroom">
            <div className="classroomQr" ref={qr}>
              <QRCodeSVG
                value={room.code}
                size={256}
                marginSize={4}
                level="H"
              />
            </div>
            <h3>{room.name}</h3>
            <p>
              {[sectionLabel(room.section), room.semester, room.year]
                .filter(Boolean)
                .join(" · ") || "Classroom"}
            </p>
            <p>
              Invitation code <code>{room.code}</code>
            </p>
            <div className="inline wrap">
              <button onClick={() => void copy()}>
                <Copy />
                Copy Code
              </button>
              <button onClick={download}>
                <Download />
                Download QR
              </button>
              <button className="primary" onClick={() => void share()}>
                <Share />
                Share
              </button>
            </div>
            {regenerate && (
              <button
                className="link"
                onClick={async () => {
                  if (
                    !(await confirmAction(
                      "Replace this code?",
                      "Replace code",
                      "Existing QR codes will stop working.",
                      true,
                    ))
                  )
                    return;
                  try {
                    await regenerate();
                    setNotice(
                      "Invitation code replaced. Share the new QR code.",
                    );
                  } catch (error) {
                    setNotice(
                      "Could not replace the invitation code. " +
                        (error as Error).message,
                    );
                  }
                }}
              >
                Regenerate invitation code
              </button>
            )}
            <small role="status">{notice}</small>
          </div>
        </Dialog>
      )}
    </>
  );
}
