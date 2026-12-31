import { Skeleton } from "../../layouts/Loading";
import { ShortAnswer } from "../../components/ShortAnswer";
import { TableFrame, Pagination } from "../../components/DataTable";
import { Select } from "./../../components/Fields";
import { SearchField } from "../../components/SearchField";
import { useState } from "react";
import {
  Plus,
  LibraryBig,
  FileUp,
  FolderOpen,
  Check,
  Trash2,
  Pencil,
} from "lucide-react";
import { api } from "../../services/api";
import {
  confirmAction,
  Dialog,
  DismissDialog,
} from "../../components/Controls";
import { UploadField } from "../../components/UploadField";
import { useBanks } from "../../../../../packages/shared/useBanks";
import {
  emptyQuestion,
  questionIssue,
  removeChoice,
  changeType,
  formats,
  formatNames,
  kinds,
  kindLabel,
  type Kind,
  type StoredQuestion,
} from "../../../../../packages/shared/banks";
import type { Question } from "../../../../../packages/shared";
import type { Change } from "../../../../../packages/shared/uploads";
export function Banks({
  prior,
  onPick,
}: {
  prior?: Question[];
  onPick?: (questions: Question[]) => void;
}) {
  const b = useBanks(api.call, prior, onPick);
  const [dialog, open] = useState(""),
    [editing, edit] = useState(emptyQuestion),
    [file, attach] = useState<Change>(),
    [dest, to] = useState("");
  const [name, rename] = useState("");

  const download = (path: string, ext: string) =>
    b.run(async () => {
      const bytes = await api.call(path);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes]));
      a.download = "Cogni-Questions." + ext;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  const { bank, active, banks, selected, pick, busy, preview } = b;
  function close() {
    if (!busy) {
      open("");
      b.review(undefined);
      b.warn("");
      attach(undefined);
    }
  }
  function start(title: string, q = emptyQuestion()) {
    b.warn("");
    edit(q);
    open(title);
    rename(title === "Rename bank" ? bank?.name || "" : "");
  }
  const feedback = b.error ? (
    <div role="alert">
      {b.error} {!dialog && <button onClick={b.retry}>Retry</button>}
    </div>
  ) : b.message ? (
    <small role="status">{b.message}</small>
  ) : null;
  const patch = (p: Partial<StoredQuestion>) => edit({ ...editing, ...p });
  const change = (ids: string[]) => ({ ids, version: bank?.version });
  const remove = async (ids: string[]) => {
    if (
      await confirmAction(
        `Delete ${ids.length} ${ids.length === 1 ? "question" : "questions"} from this bank?`,
        "Delete",
        "Published assessments will keep their copies.",
        true,
      )
    )
      void b.mutate("remove", change(ids));
  };
  const action = (text: string, fn: () => void) => (
    <button type="button" disabled={busy} onClick={fn}>
      {text}
    </button>
  );
  return (
    <div className="bankWorkspace">
      {!dialog && feedback}
      <div className="bankTop">
        {pick ? (
          <fieldset className="bankChoices">
            <legend>Choose banks</legend>
            {banks.map((x) => (
              <label className="inline" key={x.id}>
                <input
                  type="checkbox"
                  checked={active.includes(x.id)}
                  onChange={() => b.toggleBank(x.id)}
                />
                {x.name} ({x.count})
              </label>
            ))}
          </fieldset>
        ) : (
          <>
            <div className="inline">
              {banks.length > 0 && (
                <>
                  <FolderOpen />
                  <Select
                    aria-label="Question bank"
                    value={bank?.id || ""}
                    onChange={(e) => b.toggleBank(e.target.value)}
                  >
                    {banks.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} ({x.count})
                      </option>
                    ))}
                  </Select>
                </>
              )}
              {bank && (
                <>
                  {action("Rename", () => start("Rename bank"))}
                  <button
                    disabled={busy}
                    className="destructive"
                    aria-label="Delete bank"
                    onClick={async () => {
                      if (
                        await confirmAction(
                          `Delete ${bank.name} and its ${bank.count} questions?`,
                          "Delete bank",
                          "Published assessments will keep their copies.",
                          true,
                        )
                      )
                        void b.mutate("delete", { version: bank.version });
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </div>
            <div className="inline wrap">
              <button disabled={busy} onClick={() => start("New bank")}>
                <Plus />
                New bank
              </button>
              {bank && (
                <>
                  <button
                    disabled={busy}
                    onClick={() => start("Import questions")}
                  >
                    <FileUp />
                    Import
                  </button>
                  <button
                    disabled={busy || !bank.count}
                    onClick={() =>
                      download("banks/" + bank.id + "/export", "xml")
                    }
                  >
                    Export XML
                  </button>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => start("New question")}
                  >
                    <Plus />
                    Add question
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      {active.length > 0 && (
        <>
          {pick && (
            <div className="pickCounts">
              <div>
                <b>Additional random questions</b>
                <small>
                  Excludes selected and existing questions. Limit of 100 per
                  assessment.
                </small>
              </div>
              <label>
                Multiple choice
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={b.mcq}
                  onChange={(e) => b.setMcq(e.target.value)}
                />
              </label>
              <label>
                True or false
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={b.tf}
                  onChange={(e) => b.setTf(e.target.value)}
                />
              </label>
              <label>
                Identification
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={b.short}
                  onChange={(e) => b.setShort(e.target.value)}
                />
              </label>
            </div>
          )}
          {b.q && (
            <button className="link" onClick={() => b.focusQuestion()}>
              All questions
            </button>
          )}
          <div className="bankTools">
            <SearchField
              label="Search question bank"
              placeholder="Search questions or topics"
              source={b.suggestions}
              select={b.focusQuestion}
            />
            <Select
              aria-label="Question type filter"
              value={b.type}
              onChange={(e) => b.filter(e.target.value as Kind | "")}
            >
              <option value="">All types</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {kindLabel[k]}
                </option>
              ))}
            </Select>
            {selected.length > 0 && (
              <>
                {action("Clear " + selected.length + " selected", () =>
                  b.select([]),
                )}
                {!pick && (
                  <>
                    {action("Delete selected", () => remove(selected))}
                    {banks.length > 1 &&
                      action("Move selected", () => {
                        to(banks.find((x) => x.id !== bank?.id)!.id);
                        start("Move questions");
                      })}
                  </>
                )}
              </>
            )}
          </div>
          {b.loading ? (
            <Skeleton />
          ) : !b.rows.length ? (
            <div className="empty">
              <LibraryBig />
              <h3>
                {b.q || b.type ? "No matching questions" : "This bank is empty"}
              </h3>
              <p>
                {b.q || b.type
                  ? "Try a different topic or question type."
                  : "Add questions individually or import a file."}
              </p>
            </div>
          ) : (
            <TableFrame label="questions" className="bankTable">
              <thead>
                <tr>
                  <th>
                    <input
                      aria-label="Select this page"
                      type="checkbox"
                      checked={b.rows.every((x) => selected.includes(x.id))}
                      onChange={(e) =>
                        b.select(
                          e.target.checked
                            ? [
                                ...new Set([
                                  ...selected,
                                  ...b.rows.map((x) => x.id),
                                ]),
                              ]
                            : selected.filter(
                                (id) => !b.rows.some((x) => x.id === id),
                              ),
                        )
                      }
                    />
                  </th>
                  {(["prompt", "type", "topic"] as const).map((key, i) => (
                    <th
                      key={key}
                      aria-sort={
                        b.sort === key
                          ? b.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button onClick={() => b.order(key)}>
                        {["Question", "Type", "Topic"][i]}{" "}
                        {b.sort === key ? (b.dir === "asc" ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                  ))}
                  {!pick && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <input
                        aria-label={"Select " + q.prompt}
                        type="checkbox"
                        checked={selected.includes(q.id)}
                        onChange={() => b.toggle(q.id)}
                      />
                    </td>
                    <td>
                      <details open={q.id === b.q}>
                        <summary>{q.prompt}</summary>
                        {q.accepted?.join(" / ")}
                        {q.choices.map((v, i) => (
                          <p key={i}>
                            {i === q.key && <Check aria-label="Correct" />} {v}
                          </p>
                        ))}
                      </details>
                      {pick && (
                        <small>
                          {banks.find((x) => x.id === q.bank)?.name}
                        </small>
                      )}
                    </td>
                    <td>{kindLabel[q.type]}</td>
                    <td>{q.topic || "—"}</td>
                    {!pick && (
                      <td>
                        <div className="inline">
                          <button
                            disabled={busy}
                            aria-label={"Edit " + q.prompt}
                            onClick={() => start("Edit question", q)}
                          >
                            <Pencil />
                          </button>
                          <button
                            disabled={busy}
                            aria-label={"Delete " + q.prompt}
                            onClick={() => remove([q.id])}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          )}
          <div className="spread">
            <small>
              {b.total} {b.total === 1 ? "question" : "questions"}
            </small>
            <Pagination
              label="questions"
              page={b.page - 1}
              pages={Math.ceil(b.total / 10)}
              move={(n) => b.move(n + 1)}
            />
          </div>
          {pick && (
            <div className="formActions">
              <small>{selected.length} selected manually</small>
              <button
                className="primary"
                disabled={busy || !active.length}
                onClick={b.add}
              >
                {busy ? "Selecting…" : "Add to assessment"}
              </button>
            </div>
          )}
        </>
      )}
      {!active.length && !b.loading && (
        <div className="empty">
          <LibraryBig />
          <h3>{banks.length ? "Choose a bank" : "Build a question bank"}</h3>
          <p>Group questions by subject and reuse them in quizzes or exams.</p>
          {pick && !banks.length && (
            <a target="_blank" rel="noreferrer" href="/question-banks">
              Open Question Banks
            </a>
          )}
        </div>
      )}
      {dialog && (
        <Dialog title={dialog} close={close}>
          {feedback}
          {dialog === "Import questions" ? (
            <div className="importPanel">
              <p>
                Use multiple choice, true/false or Moodle XML short answers.
                Preview up to 100 at a time.
              </p>
              <div className="inline wrap">
                {formats.map((ext) => (
                  <button
                    disabled={busy}
                    key={ext}
                    onClick={() => download("banks/template/" + ext, ext)}
                  >
                    {formatNames[ext]} template
                  </button>
                ))}
              </div>
              <UploadField
                value={file}
                label="Question file"
                disabled={busy}
                accept=".txt,.xml,.xlsx"
                limit={5}
                progress={b.progress}
                onIssue={(issue) => {
                  if (issue) b.review(undefined);
                }}
                change={(v) => {
                  attach(v);
                  b.review(undefined);
                  if (v) {
                    const form = new FormData();
                    form.append("file", v.data, v.name);
                    void b.upload(form);
                  }
                }}
              />
              {preview && (
                <>
                  <strong>
                    {preview.valid} of {preview.total} valid · {preview.mcq}{" "}
                    multiple choice · {preview.tf} true or false ·{" "}
                    {preview.identification ?? 0} identification
                  </strong>
                  {preview.errors.map((e) => (
                    <p key={e} role="alert">
                      {e}
                    </p>
                  ))}
                  <div className="importRows">
                    {preview.rows.map((r) => (
                      <div key={r.row}>
                        <b>
                          {r.row}. {r.question.prompt}
                        </b>
                        <p>{r.question.choices.join(" / ")}</p>
                        <small>
                          Answer ·{" "}
                          {r.question.accepted?.join(" / ") ||
                            r.question.choices[r.question.key] ||
                            "Missing"}
                        </small>
                        {r.errors.map((e) => (
                          <p key={e} role="alert">
                            {e}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="formActions">
                {action("Cancel", close)}
                <button
                  className="primary"
                  disabled={!preview?.token || busy}
                  onClick={() =>
                    b.mutate("confirm", { token: preview?.token }, close)
                  }
                >
                  {busy ? "Working…" : "Confirm import"}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (dialog === "Move questions")
                  return void b.mutate(
                    "move",
                    { ...change(selected), to: dest },
                    close,
                  );
                if (dialog.endsWith("bank")) {
                  if (!name.trim()) return b.warn("Enter a bank name.");
                  return void b.mutate(
                    "banks",
                    {
                      name,
                      ...(dialog === "Rename bank"
                        ? { id: bank?.id, version: bank?.version }
                        : {}),
                    },
                    close,
                  );
                }
                const error = questionIssue(editing, editing.type);
                if (error) return b.warn(error);
                void b.mutate("question", editing, close);
              }}
            >
              {dialog === "Move questions" ? (
                <label>
                  Destination
                  <Select value={dest} onChange={(e) => to(e.target.value)}>
                    {banks
                      .filter((x) => x.id !== bank?.id)
                      .map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                  </Select>
                </label>
              ) : dialog.endsWith("bank") ? (
                <label>
                  Bank name
                  <input
                    maxLength={100}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
              ) : (
                <>
                  <div className="twoFields">
                    <label>
                      Type
                      <Select
                        value={editing.type}
                        onChange={(e) =>
                          edit(changeType(editing, e.target.value as Kind))
                        }
                      >
                        {kinds.map((k) => (
                          <option key={k} value={k}>
                            {kindLabel[k]}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <label>
                      Topic (optional)
                      <input
                        maxLength={100}
                        value={editing.topic}
                        onChange={(e) => patch({ topic: e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Question
                    <textarea
                      aria-label="Question"
                      maxLength={5000}
                      value={editing.prompt}
                      onChange={(e) => patch({ prompt: e.target.value })}
                    />
                  </label>
                  {editing.kind ? (
                    <ShortAnswer q={editing} patch={patch} />
                  ) : (
                    <fieldset>
                      <legend>Choose the correct answer</legend>
                      {editing.choices.map((x, i) => (
                        <div className="inline" key={i}>
                          <input
                            type="radio"
                            name="key"
                            aria-label={"Correct answer " + (i + 1)}
                            checked={editing.key === i}
                            onChange={() => patch({ key: i })}
                          />
                          <input
                            readOnly={editing.type === "TRUE_FALSE"}
                            value={x}
                            aria-label={"Choice " + (i + 1)}
                            placeholder={"Choice " + (i + 1)}
                            maxLength={5000}
                            onChange={(e) =>
                              patch({
                                choices: editing.choices.map((v, j) =>
                                  j === i ? e.target.value : v,
                                ),
                              })
                            }
                          />
                          {editing.choices.length > 2 &&
                            action("Remove", () =>
                              edit(removeChoice(editing, i)),
                            )}
                        </div>
                      ))}
                      {editing.type === "MCQ" &&
                        editing.choices.length < 10 &&
                        action("Add choice", () =>
                          patch({ choices: [...editing.choices, ""] }),
                        )}
                    </fieldset>
                  )}
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={editing.tie}
                      onChange={(e) => patch({ tie: e.target.checked })}
                    />
                    Tie-breaker
                  </label>
                </>
              )}
              <div className="formActions">
                <DismissDialog.Consumer>
                  {(dismiss) => (
                    <button
                      type="button"
                      className="link"
                      disabled={busy}
                      onClick={() => dismiss?.()}
                    >
                      Cancel
                    </button>
                  )}
                </DismissDialog.Consumer>
                <button className="primary" disabled={busy} aria-busy={busy}>
                  {busy
                    ? "Saving…"
                    : dialog === "New bank"
                      ? "Create bank"
                      : dialog === "Move questions"
                        ? "Move questions"
                        : dialog === "Rename bank"
                          ? "Save bank"
                          : "Save question"}
                </button>
              </div>
            </form>
          )}
        </Dialog>
      )}
    </div>
  );
}
