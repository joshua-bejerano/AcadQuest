import { useEffect, useState, useRef, useMemo } from "react";
import type { Source } from "./search";
import { kindLabel } from "./banks";
import { track } from "./uploads";
import type { StoredQuestion, Bank, Kind } from "./banks";
import type { Preview } from "./teaching";
import type { Question } from "./index";
type Call = (
  path: string,
  data?: object,
  retry?: boolean,
  signal?: AbortSignal,
) => Promise<any>;
export function useBanks(
  call: Call,
  prior?: Question[],
  onPick?: (q: Question[]) => void,
) {
  const [banks, list] = useState<Bank[]>([]),
    [active, choose] = useState<string[]>([]),
    [selected, select] = useState<string[]>([]),
    [rows, show] = useState<StoredQuestion[]>([]),
    [total, count] = useState(0);
  const [q, search] = useState(""),
    [type, filter] = useState<Kind | "">(""),
    [page, move] = useState(1),
    [sort, order] = useState("prompt"),
    [dir, direction] = useState("asc");
  const [busy, wait] = useState(false),
    [loading, load] = useState(true),
    [error, warn] = useState(""),
    [message, say] = useState(""),
    [revision, refresh] = useState(0);
  const [preview, review] = useState<Preview>(),
    [progress, update] = useState(0),
    [mcq, setMcq] = useState("0"),
    [short, setShort] = useState("0"),
    [tf, setTf] = useState("0");
  const bank = banks.find((b) => b.id === active[0]),
    path = "banks/" + bank?.id + "/";
  const pending = useRef(false);
  const pick = !!onPick;
  function switchTo(ids: string[]) {
    search("");
    choose(ids);
    move(1);
    select([]);
    review(undefined);
    warn("");
    say("");
  }
  useEffect(() => {
    let live = true;
    load(true);
    call("banks")
      .then((data: Bank[]) => {
        if (!live) return;
        list(data);
        const kept = active.filter((id) => data.some((b) => b.id === id));
        choose(kept.length ? kept : data.length ? [data[0].id] : []);
        if (!data.length) load(false);
      })
      .catch((e) => {
        if (live) {
          warn(e.message);
          load(false);
        }
      });
    return () => {
      live = false;
    };
  }, [revision]);
  const questions = useMemo(
    () =>
      (query: string, number: number, signal: AbortSignal, id = "") => {
        const params = new URLSearchParams({
          banks: active.join(","),
          ...(query ? { q: query } : {}),
          ...(id ? { id } : {}),
          type,
          page: String(number),
          sort,
          dir,
        });
        return call(
          "banks/questions?" + params,
          undefined,
          true,
          signal,
        ) as Promise<{ rows: StoredQuestion[]; total: number; page: number }>;
      },
    [active, type, sort, dir, call],
  );
  const suggestions = useMemo<Source<StoredQuestion>>(
    () => async (query, signal) => {
      const data = await questions(query, 1, signal);
      return data.rows.map((item) => ({
        title: item.prompt,
        detail: [
          kindLabel[item.type],
          item.topic,
          banks.find((x) => x.id === item.bank)?.name,
        ]
          .filter(Boolean)
          .join(" · "),
        value: item,
      }));
    },
    [questions, banks],
  );
  useEffect(() => {
    if (!active.length) {
      show([]);
      count(0);
      if (banks.length) load(false);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    load(true);
    questions("", page, signal, q)
      .then((data) => {
        if (signal.aborted) return;
        show(data.rows);
        count(data.total);
        move(data.page);
      })
      .catch((e) => {
        if (!signal.aborted) {
          warn(e.message);
          show([]);
        }
      })
      .finally(() => {
        if (!signal.aborted) load(false);
      });
    return () => controller.abort();
  }, [questions, page, q]);
  async function run(fn: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    warn("");
    say("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
      pending.current = false;
    }
  }
  const mutate = (op: string, data: object, done?: () => void) =>
    run(async () => {
      const r = await call(op === "banks" ? op : path + op, data);
      switchTo(op === "banks" ? [r.id] : op === "delete" ? [] : active);
      refresh((x) => x + 1);
      done?.();
      say(op === "confirm" ? "Questions imported." : "Changes saved.");
    });
  function upload(form: FormData) {
    review(undefined);
    return run(async () =>
      review(await call(path + "preview", track(form, update))),
    );
  }
  function add() {
    return run(async () => {
      const clean =
        prior?.filter(
          (x) =>
            x.prompt.trim() ||
            x.accepted?.some((a) => a.trim()) ||
            x.choices.some((c) => c.trim()),
        ) || [];
      if (![mcq, tf, short].every((x) => /^\d{1,3}$/.test(x) && +x <= 100))
        throw Error("Enter whole counts from 0 to 100.");
      const chosen = await call("banks/select", {
        banks: active,
        ids: selected,
        MCQ: +mcq,
        TRUE_FALSE: +tf,
        SHORTANSWER: +short,
        prior: clean.map((x) => x.prompt),
      });
      onPick?.([...clean, ...chosen]);
    });
  }
  return {
    banks,
    bank,
    active,
    selected,
    select,
    rows,
    total,
    page,
    move,
    q,
    suggestions,
    focusQuestion: (item?: StoredQuestion) => {
      move(1);
      search(item?.id || "");
    },
    type,
    filter: (t: Kind | "") => {
      search("");
      move(1);
      filter(t);
    },
    sort,
    dir,
    order: (s: string) => {
      move(1);
      order(s);
      direction(s === sort && dir === "asc" ? "desc" : "asc");
    },
    busy,
    loading,
    error,
    warn,
    message,
    preview,
    review,
    progress,
    mcq,
    setMcq,
    tf,
    setTf,
    short,
    setShort,
    pick,
    add,
    upload,
    switchTo,
    run,
    mutate,
    retry: () => {
      warn("");
      refresh((x) => x + 1);
    },
    toggleBank: (id: string) => {
      if (pick && !active.includes(id)) {
        choose([...active, id]);
        move(1);
        warn("");
        return;
      }
      switchTo(pick ? active.filter((x) => x !== id) : [id]);
    },
    toggle: (id: string) =>
      select((xs) =>
        xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id],
      ),
  };
}
