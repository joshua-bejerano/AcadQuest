import { useState } from "react";
import type { Room } from "../../../../packages/shared";
import type { Draft } from "../../../../packages/shared/teaching";
import { LessonEditor } from "../features/lessons/LessonEditor";
import { Builder } from "../features/assessments/Builder";
import { href } from "../routes/routes";
import { confirmDiscard } from "../components/Controls";
import { api } from "../services/api";

export function EditorPage({
  r,
  parent,
  resource,
  draft,
  busy,
  dirty,
  run,
  empty,
}: {
  r: Room;
  parent: string;
  resource?: string;
  draft?: Draft;
  busy: boolean;
  dirty: React.MutableRefObject<boolean>;
  run: (fn: () => Promise<unknown>, silent?: boolean) => Promise<void>;
  empty: (text: string) => React.ReactNode;
}) {
  const [fresh] = useState(() => crypto.randomUUID());
  const kind = parent === "Lessons" ? "lesson" : "quiz";
  const published = (kind === "lesson" ? r.lessons : r.quizzes).find(
    (x) => x.id === resource,
  );
  if (
    resource &&
    !published &&
    (!draft || draft.room !== r.id || draft.kind !== kind)
  )
    return empty("Editor unavailable");
  if (
    published &&
    "final" in published &&
    (published.final ||
      published.end <= Date.now() ||
      r.attempts.some((a) => a.quiz === resource))
  )
    return empty("This assessment is locked.");
  const save = (
    data: object,
    publish = true,
    wrap: (data: object) => object = (x) => x,
  ) =>
    run(async () => {
      const result = await api.call(
        "editor",
        wrap({
          ...data,
          id: resource || fresh,
          room: r.id,
          kind,
          version: draft?.version || 0,
          original: published && JSON.stringify(published),
          publish,
        }),
      );
      dirty.current = false;
      location.replace(
        publish
          ? href(parent, r.id) + "&saved=1"
          : href(
              kind === "lesson" ? "Lesson editor" : "Assessment editor",
              r.id,
              result.id,
            ) + "&saved=1",
      );
    }, true);
  const options = {
    busy,
    save,
    initial: draft || published,
    cancel: async () => {
      if (dirty.current && !(await confirmDiscard())) return;
      dirty.current = false;
      location.assign(href(parent, r.id));
    },
    locked: !!published,
    dirty,
  };
  return (
    <section className="panel editor">
      {new URLSearchParams(location.search).has("saved") && (
        <p role="status">Draft saved</p>
      )}
      {kind === "lesson" ? (
        <LessonEditor {...options} roomName={r.name} />
      ) : (
        <Builder {...options} draft={draft} />
      )}
    </section>
  );
}
