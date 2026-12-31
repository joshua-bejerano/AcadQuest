import { useEffect, useState } from "react";
import type { client } from "./client";
export const criteria = [
  "Teaching quality",
  "Communication",
  "Clarity",
  "Engagement",
  "Helpfulness",
] as const;
export const symbols = ["lesson", "chat", "target", "star", "gift"] as const;
export type Review = {
  student: string;
  name: string;
  photo?: string;
  scores: number[];
  text: string;
  date: string;
  rating: number;
};
export type Feedback = {
  items: Review[];
  eligible: boolean;
  average: number;
  distribution: number[];
  categories: { value: number; mentions: number }[];
};
export type Staff = {
  teachers: {
    name: string;
    id: string;
    email: string;
    emailVerified: boolean;
    suspended?: boolean;
    admin?: boolean;
  }[];
  classes: { name: string; id: string; owner: string }[];
};
type Client = ReturnType<typeof client>;
function useRemote<T>(api: Client, path: string) {
  const [attempt, retry] = useState(0);
  const [data, set] = useState<T>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    set(undefined);
    warn("");
    if (path)
      api
        .call(path, undefined, true, ctrl.signal)
        .then((x) => {
          if (!ctrl.signal.aborted) set(x);
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) warn(e.message);
        });
    return () => ctrl.abort();
  }, [api, path, attempt]);
  async function save(body: object, updated?: (value: T) => void) {
    if (busy) return false;
    wait(true);
    warn("");
    try {
      const value = await api.call(path, body);
      set(value);
      updated?.(value);
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  return { data, error, busy, save, reload: () => retry((n) => n + 1) };
}
export const removalWarning = "This permanently deletes the instructor account, drafts, question banks, messages and reviews. Only instructors without classes can be deleted.";
export function useStaff(api: Client, enabled = true) {
  return useRemote<Staff>(api, enabled ? "instructors" : "");
}
export type SummaryListener = (
  summary: { label: string; value: number }[],
) => void;
export function useReviews(
  api: Client,
  id: string,
  onChange?: SummaryListener,
) {
  const remote = useRemote<Feedback>(api, "reviews/" + id);
  const [editing, edit] = useState(false),
    [text, write] = useState(""),
    [scores, rate] = useState<number[]>([]),
    [filter, choose] = useState(-1);
  const mine = remote.data?.items.find((x) => x.student === api.profile()?.id);
  const list =
    remote.data?.items.filter((x) => filter < 0 || x.scores[filter] >= 4) || [];
  function start() {
    write(mine?.text || "");
    rate(mine?.scores || criteria.map(() => 0));
    edit(true);
  }
  async function submit(remove = false) {
    if (
      await remote.save(
        remove
          ? { action: "delete" }
          : { action: mine ? "edit" : "create", text, scores },
        (value) =>
          onChange?.(
            value.items.length
              ? [
                  { label: "Reviews", value: value.items.length },
                  {
                    label: "Rating ★",
                    value: Number(value.average.toFixed(2)),
                  },
                ]
              : [],
          ),
      )
    ) {
      edit(false);
      choose(-1);
    }
  }
  return {
    ...remote,
    editing,
    edit,
    text,
    write,
    scores,
    rate,
    filter,
    choose,
    mine,
    list,
    start,
    submit,
  };
}
