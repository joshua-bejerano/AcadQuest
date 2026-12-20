import { useEffect, useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import {
  materialAccept,
  fileIssue,
  type Change,
} from "../../../../packages/shared/uploads";
import {
  documentContentsIssue,
  lessonAccept,
} from "../../../../packages/shared/documents";
export function UploadField({
  value,
  change,
  existing,
  progress = 0,
  accept = materialAccept,
  limit = 8,
  label = "Attachment",
  disabled = false,
  onIssue,
}: {
  onIssue?: (error: string) => void;
  value: Change;
  change: (v: Change) => void;
  existing?: string;
  progress?: number;
  accept?: string;
  limit?: number;
  label?: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(""),
    [dragging, drag] = useState(false),
    [checking, validate] = useState(false),
    [src, preview] = useState("");
  function warn(message: string) {
    setError(message);
    onIssue?.(message);
  }
  const name = value === undefined ? existing : value?.name;
  useEffect(() => {
    if (!value) {
      preview("");
      return;
    }
    const url = URL.createObjectURL(value.data);
    preview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);
  async function pick(f?: File) {
    if (!f || disabled || checking) return;
    const problem = fileIssue(f.name, f.size, accept, limit);
    if (problem) {
      warn(problem);
      return;
    }
    if (accept === lessonAccept) {
      validate(true);
      try {
        const issue = await documentContentsIssue(f.name, await f.arrayBuffer());
        warn(issue);
        if (issue) return;
      } catch {
        warn("Could not validate this document. Choose it again.");
        return;
      } finally {
        validate(false);
      }
    } else warn("");
    change({ name: f.name, size: f.size, type: f.type, data: f });
  }
  return (
    <div className="uploadField">
      <div
        className={"dropzone" + (dragging ? " dragging" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          drag(true);
        }}
        onDragLeave={() => drag(false)}
        onDrop={(e) => {
          e.preventDefault();
          drag(false);
          if (e.dataTransfer.files.length !== 1)
            warn("Choose one file at a time.");
          else void pick(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        <div>
          <b>{label}</b>
          <small>
            Drop a file here · {accept.split(",").join(", ")} · up to {limit} MB
          </small>
        </div>
        <input
          ref={input}
          type="file"
          hidden
          disabled={disabled || checking}
          accept={accept}
          aria-label={label}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={disabled || checking}
          onClick={() => input.current?.click()}
        >
          {checking ? "Checking document…" : name ? "Replace file" : "Browse Files"}
        </button>
      </div>
      {name && (
        <div className="fileInfo">
          {value?.type.startsWith("image/") ? (
            <img src={src || undefined} alt="Selected preview" />
          ) : (
            <FileText />
          )}
          <div>
            {src ? (
              <a href={src} target="_blank" rel="noreferrer">
                {name}
              </a>
            ) : (
              name
            )}
            {value && <small>{Math.ceil(value.size / 1024)} KB</small>}
          </div>
          <button
            type="button"
            disabled={disabled}
            aria-label="Remove file"
            onClick={() => {
              warn("");
              change(existing ? null : undefined);
            }}
          >
            <X />
          </button>
        </div>
      )}
      {existing && value !== undefined && (
        <button
          type="button"
          className="link"
          disabled={disabled}
          onClick={() => {
            warn("");
            change(undefined);
          }}
        >
          Keep original file
        </button>
      )}
      {progress > 0 && (
        <progress aria-label="Upload progress" value={progress} max={100} />
      )}
      {error && (
        <div className="inline wrap">
          <small role="alert">{error}</small>
          <button type="button" className="link" onClick={() => warn("")}>
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
