import { useCallback, useEffect, useRef, useState } from "react";
import type { client } from "./client";
export type Notice = {
  id: string;
  title: string;
  body: string;
  url: string;
  web: string;
  read: boolean;
  time: number;
};
type Feed = {
  unread: number;
  items: Notice[];
  more: boolean;
  sound: boolean;
  haptics: boolean;
  vapid?: string;
};
export type Center = ReturnType<typeof useNotices>;
export function useNotices(
  api: ReturnType<typeof client>,
  account: string | undefined,
  active: boolean,
  watching: { current: string },
) {
  const [feed, set] = useState<Feed>({
    unread: 0,
    items: [],
    more: false,
    sound: true,
    haptics: true,
  });
  const [filter, selectFilter] = useState("All");
  const [matches, updateMatches] = useState<{filter: string; page: Feed}>();
  const [banners, stack] = useState<Notice[]>([]);
  const [open, show] = useState(false),
    [limit, expand] = useState(50),
    [issue, error] = useState("");
  const status = open ? filter : "All";
  const selected = status !== "All" && feed.more;
  const page = selected && matches?.filter === status ? matches.page : feed;
  const visible = page.items.filter(
    (item) => filter === "All" || item.read === (filter === "Read"),
  );
  const refresh = useRef(() => {}),
    since = useRef(Date.now()),
    seen = useRef(new Set<string>());
  const dismiss = useCallback(
    (id: string) => stack((xs) => xs.filter((x) => x.id !== id)),
    [],
  );
  useEffect(() => {
    if (!account || !active) {
      stack([]);
      return;
    }
    const control = new AbortController();
    const { signal } = control;
    let timer: ReturnType<typeof setTimeout>,
      running = false,
      again = false;
    const schedule = (ms = 100) => {
      clearTimeout(timer);
      if (!signal.aborted) timer = setTimeout(sync, ms);
    };
    async function sync() {
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const response: Feed = await api.call(
          "notifications?limit=" + (status === "All" ? limit : 50),
          undefined,
          true,
          signal,
        );
        if (signal.aborted) return;
        // Banners and the unread badge always use the latest unfiltered page.
        // Only fetch a separate filtered page if the first page is incomplete.
        if (status !== "All" && response.more) {
          const page: Feed = await api.call(
            "notifications?status=" + status + "&limit=" + limit, undefined, true, signal,
          );
          if (signal.aborted) return;
          updateMatches({filter: status, page});
        } else updateMatches(undefined);
        const fresh = response.items.filter(
          (n) =>
            !seen.current.has(n.id) &&
            n.time >= since.current &&
            !n.read &&
            n.url !== "/conversation?id=" + watching.current,
        );
        if (response.items.length) since.current = response.items[0].time;
        seen.current = new Set(response.items.map((x) => x.id));
        error((old) => (old.startsWith("Couldn’t sync") ? "" : old));
        set(response);
        stack((old) =>
          [
            ...fresh,
            ...old.filter((n) =>
              response.items.some((x) => x.id === n.id && !x.read),
            ),
          ].slice(0, 3),
        );
      } catch {
        if (!signal.aborted)
          error("Couldn’t sync notifications. Retrying automatically.");
      } finally {
        running = false;
        schedule(again ? 100 : 60000);
        again = false;
      }
    }
    refresh.current = () => schedule();
    void sync();
    return () => {
      control.abort();
      clearTimeout(timer);
      refresh.current = () => {};
    };
  }, [account, active, api, watching, limit, status]);
  useEffect(() => {
    if (!open) return;
    refresh.current();
  }, [open, api]);
  function markRead(test: (n: Notice) => boolean) {
    const update = (prev: Feed) => ({
      ...prev,
      unread: Math.max(0, prev.unread - prev.items.filter((n) => !n.read && test(n)).length),
      items: prev.items.map((n) => test(n) ? { ...n, read: true } : n),
    });
    stack((old) => old.filter((n) => !test(n)));
    set(update);
    updateMatches((old) => old && { ...old, page: update(old.page) });
    refresh.current();
  }
  async function markAll() {
    try {
      const through = feed.items[0]?.time ?? Date.now();
      await api.call("notifications/read", { through });
      markRead((n) => n.time <= through);
    } catch {
      error("Couldn’t mark as read. Try again.");
    }
  }
  async function read(items: Notice[]) {
    const ids = items.filter((n) => !n.read).map((n) => n.id);
    if (!ids.length) return true;
    try {
      await api.call("notifications/read", { ids });
      markRead((n) => ids.includes(n.id));
      return true;
    } catch {
      error("Couldn’t mark as read. Try again.");
      return false;
    }
  }
  return {
    ...feed,
    more: page.more,
    pending: selected && matches?.filter !== status && !issue,
    refresh,
    open,
    show,
    issue,
    error,
    banners,
    dismiss,
    read,
    filter,
    selectFilter: (next: string) => { expand(50); selectFilter(next); },
    visible,
    load: () => expand((n) => n + 50),
    markAll,
  };
}
