import {Select} from "./../../components/Fields";
import { UploadField } from "../../components/UploadField";
import { type Change, track } from "../../../../../packages/shared/uploads";
import { Dialog, confirmAction } from "../../components/Controls";
import { FileSpreadsheet } from "lucide-react";
import React, { useState } from "react";
import { api } from "../../services/api";
import {
  templateName,
  type Preview,
  type Draft,
} from "../../../../../packages/shared/teaching";
export function ImportQuestions({
  draft,
  dirty,
  save,
}: {
  draft?: Draft;
  dirty: React.MutableRefObject<boolean>;
  save: () => void;
}) {
  const [opened, toggle] = useState(false);
  const [mode, choose] = useState("append"),
    [preview, show] = useState<Preview>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [file, name] = useState<Change>(),
    [progress, update] = useState(0);
  async function run(fn: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const path = "assessments/" + draft?.id + "/import/";
  return (
    <>
      <button onClick={() => toggle(true)}>
        <FileSpreadsheet />
        Import Questions
      </button>
      {opened && (
        <Dialog
          title="Import Questions"
          close={() => {
            if (!busy) {
              show(undefined);
              warn("");
              choose("append");
              name(undefined);
              toggle(false);
            }
          }}
        >
          <div className="importPanel">
            <p>
              Fill in Questions using MCQ or TRUE_FALSE. Use one point per
              question. Up to 100 questions per assessment and 5 MB per file.
            </p>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const bytes = await api.call("assessments/import/template");
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([bytes]));
                  a.download = templateName;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                })
              }
            >
              Download Excel Template
            </button>
            {!draft || dirty.current ? (
              <button disabled={busy} onClick={save}>
                Save draft before importing
              </button>
            ) : (
              <>
                <label>
                  Import mode
                  <Select
                    disabled={busy}
                    value={mode}
                    onChange={(e) => {
                      choose(e.target.value);
                      name(undefined);
                      show(undefined);
                    }}
                  >
                    <option value="append">Append to Existing Questions</option>
                    <option value="replace">Replace Existing Questions</option>
                  </Select>
                </label>
                <UploadField
                  value={file}
                  change={(f) => {
                    name(f);
                    show(undefined);
                    warn("");
                    if (!f) return;
                    void run(async () => {
                      if (dirty.current)
                        throw Error("Save edits before importing.");
                      const form = new FormData();
                      form.append("file", f.data, f.name);
                      form.append("mode", mode);
                      form.append("version", String(draft.version));
                      show(
                        await api.call(path + "preview", track(form, update)),
                      );
                    });
                  }}
                  onIssue={(issue) => {
                    if (issue) show(undefined);
                  }}
                  progress={progress}
                  disabled={busy}
                  label="Upload Excel File"
                  accept=".xlsx"
                  limit={5}
                />
                {preview && (
                  <>
                    <p>
                      {preview.total} detected · {preview.valid} valid ·{" "}
                      {preview.total - preview.valid} invalid
                    </p>
                    <p>
                      {preview.mcq} multiple choice · {preview.tf} true or false
                      · {preview.points} potential points after import
                    </p>
                    {preview.errors.map((x) => (
                      <p key={x} role="alert">
                        {x}
                      </p>
                    ))}
                    <div className="importRows">
                      {preview.rows.map(({ row, question: q, errors }) => (
                        <div key={row}>
                          <b>
                            Row {row} · {q.prompt}
                          </b>
                          <small>
                            {q.choices.join(" / ")} · Answer {q.choices[q.key]}
                          </small>
                          {errors.map((x) => (
                            <p role="alert" key={x}>
                              {x}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                    <button disabled={busy} onClick={() => show(undefined)}>
                      Cancel
                    </button>
                    <button
                      className="primary"
                      disabled={busy || !preview.token}
                      onClick={() =>
                        run(async () => {
                          if (dirty.current)
                            throw Error("Save changes and upload again.");
                          if (
                            mode === "replace" &&
                            !(await confirmAction(
                              "Replace all questions in this draft?",
                              "Replace",
                              undefined,
                              true,
                            ))
                          )
                            return;
                          await api.call(path + "confirm", {
                            token: preview.token,
                            replace: mode === "replace",
                          });
                          location.reload();
                        })
                      }
                    >
                      Confirm Import
                    </button>
                  </>
                )}
              </>
            )}
            {busy && <p role="status">Working…</p>}
            {error && <p role="alert">{error}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
