import {
  answerFields,
  completeQuestion,
  type ShortFields,
} from "../../../../packages/shared/identification";
export function ShortAnswer({
  q,
  patch,
  name,
}: ShortFields & { name?: string }) {
  const fields = answerFields({ q, patch });
  return (
    <fieldset>
      <legend>Identification</legend>
      <label>
        Accepted answers · one per line
        <textarea
          name={name}
          autoCorrect="off"
          spellCheck={false}
          autoCapitalize="none"
          rows={3}
          required
          value={fields.answers}
          onChange={(e) => fields.change(e.target.value)}
        />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={!!q.caseSensitive}
          onChange={(e) => patch({ caseSensitive: e.target.checked })}
        />
        Match case
      </label>
      <label>
        Points
        <input
          type="number"
          min="0.000001"
          max="10000"
          step="any"
          value={q.points === 0 ? "" : (q.points ?? 1)}
          onChange={(e) => patch({ points: +e.target.value })}
        />
      </label>
      <label>
        General feedback
        <textarea
          maxLength={2000}
          value={q.feedback ?? ""}
          onChange={(e) => patch({ feedback: e.target.value })}
        />
      </label>
      {fields.rows.map((r, i) => (
        <div key={i} className="inline wrap">
          <label>
            Answer {i + 1} (%)
            <input
              type="number"
              min="0.000001"
              max="100"
              step="any"
              value={r.percent === "0" ? "" : r.percent}
              onChange={(e) => r.setPercent(e.target.value)}
            />
          </label>
          <label>
            Feedback for answer {i + 1}
            <input
              maxLength={2000}
              value={r.message}
              onChange={(e) => r.setMessage(e.target.value)}
            />
          </label>
        </div>
      ))}
      {!completeQuestion(q) && (
        <small role="alert">
          Enter a prompt, positive points and 1–20 distinct answers with at
          least one worth 100%.
        </small>
      )}
    </fieldset>
  );
}
