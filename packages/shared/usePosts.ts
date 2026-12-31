import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivityRef } from "./activity";
import type { client } from "./client";
import { withFile, type Change } from "./uploads";
import { localTime, fromLocal } from "./access";
import { externalLink, type Post, type Poll, type Reply } from "./postTypes";

type API = ReturnType<typeof client>;
type Feed = {
  entries: ActivityRef[];
  manage: boolean;
  more: boolean;
  posts: Post[];
};
const subscribers = new Set<(id: string) => void>();
export function feedChanged(id: string) {
  subscribers.forEach((fn) => fn(id));
}
export type Discussion = ReturnType<typeof usePosts>;
export function usePosts(api: API, room: string) {
  const [feed, set] = useState<Feed>(),
    [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [page, move] = useState(0);
  const request = useRef<AbortController | null>(null),
    pending = useRef(false);
  const read = useCallback(async () => {
    request.current?.abort();
    const controller = (request.current = new AbortController());
    try {
      const result: Feed = await api.call(
        "posts/" + room + "?timeline=1&limit=10&page=" + page,
        undefined,
        true,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!result.entries.length && page) {
        move(page - 1);
        return;
      }
      set(result);
      warn((old) =>
        old.startsWith("Couldn’t load class activity") ? "" : old,
      );
    } catch (e) {
      if (!controller.signal.aborted) {
        warn("Couldn’t load class activity. " + (e as Error).message);
      }
    }
  }, [api, room, page]);
  useEffect(() => {
    set(undefined);
    void read();
    const update = (id: string) => {
      if ((!id || room === id) && !pending.current) void read();
    };
    subscribers.add(update);
    const timer = setInterval(() => update(room), 45000);
    return () => {
      subscribers.delete(update);
      clearInterval(timer);
      request.current?.abort();
    };
  }, [read, room]);
  useEffect(() => {
    const dates =
      feed?.posts.flatMap((p) =>
        p.poll?.closes && !p.poll.closed ? [p.poll.closes] : [],
      ) ?? [];
    if (!dates.length) return;
    const ms = Math.min(...dates) - Date.now();
    if (ms > 45000 || ms < -2000) return;
    const t = setTimeout(read, Math.max(1000, ms + 100));
    return () => clearTimeout(t);
  }, [feed, read]);
  async function send(data: object) {
    if (pending.current) return false;
    pending.current = true;
    lock(true);
    warn("");
    try {
      await api.call("posts/" + room, data);
      if (
        "action" in data &&
        data.action === "publish" &&
        !("id" in data) &&
        page
      )
        move(0);
      else await read();
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return {
    feed,
    busy,
    error,
    warn,
    send,
    read: () => {
      warn("");
      return read();
    },
    page,
    move,
    room,
    api,
  };
}
export function useAttachment({ room, api }: Discussion, post?: Post) {
  const [src, show] = useState("");
  useEffect(() => {
    show("");
    if (!post?.image) return;
    const ctrl = new AbortController();
    void api
      .call(
        "posts/" + room + "/" + post.id + "/image",
        undefined,
        true,
        ctrl.signal,
      )
      .then((x) => {
        if (!ctrl.signal.aborted) show(x.uri);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) show("error");
      });
    return () => ctrl.abort();
  }, [post?.id, post?.image, room, api]);
  return src;
}
export const resultModes = ["Always", "After voting", "After closing"] as const;
export function useDraft(d: Discussion, post?: Post) {
  const [initialAccess] = useState(() =>
    localTime(post?.accessAt ?? Date.now()),
  );
  const [access, setAccess] = useState(initialAccess);
  const [title, setTitle] = useState(post?.title || "");
  const [showLink, revealLink] = useState(!!post?.link);
  const [text, write] = useState(post?.text || ""),
    [link, attach] = useState(post?.link || ""),
    [file, upload] = useState<Change>(),
    [issue, warn] = useState("");
  const [poll, set] = useState<Poll | undefined>(post?.poll),
    [date, schedule] = useState(localTime(post?.poll?.closes));
  const [progress, track] = useState(0);
  function update(p: Partial<Poll>) {
    set({ ...poll!, ...p });
  }
  function toggle() {
    set(
      poll
        ? undefined
        : { options: ["", ""], multiple: false, visibility: "Always" },
    );
    schedule("");
  }
  const url = externalLink(link.trim());
  const accessAt =
    post && access === initialAccess ? post.accessAt : fromLocal(access);
  const dirty =
    file !== undefined ||
    access !== initialAccess ||
    title !== (post?.title || "") ||
    text !== (post?.text || "") ||
    link !== (post?.link || "") ||
    poll !== post?.poll ||
    date !== localTime(post?.poll?.closes);
  function toggleLink() {
    if (showLink) attach("");
    revealLink(!showLink);
  }
  async function save() {
    warn("");
    if (!title.trim() || !text.trim())
      return warn("Enter a title and description.");
    if (!accessAt || accessAt < 0)
      return warn("Choose an access date and time.");
    if (showLink && !url)
      return warn("Enter an HTTPS link or remove the link.");
    const closes = poll?.locked ? poll.closes : fromLocal(date);
    if (closes && closes <= accessAt)
      return warn("Voting must close after the access date.");
    if (poll) {
      const opts = poll.options.map((o) => o.trim().toLowerCase());
      if (opts.includes("") || new Set(opts).size !== opts.length)
        return warn("Fill in each option with a different answer.");
      if ((date || poll.visibility === "After closing") && !closes)
        return warn("Choose a closing date and time.");
    }
    const data = {
      action: "publish",
      title,
      accessAt,
      ...(post && { id: post.id }),
      text,
      link,
      poll: poll && {
        options: poll.options,
        multiple: poll.multiple,
        closes,
        visibility: poll.visibility,
      },
    };
    return d.send(withFile(data, file, track));
  }
  return {
    title,
    setTitle,
    access,
    setAccess,
    dirty,
    showLink,
    toggleLink,
    scheduled: !!accessAt && accessAt > Date.now(),
    text,
    write,
    link,
    attach,
    url,
    file,
    upload,
    issue,
    warn,
    poll,
    update,
    toggle,
    date,
    schedule,
    progress,
    save,
  };
}
export function useThread(d: Discussion, p: Post) {
  const [text, write] = useState(""),
    [target, select] = useState<{ reply?: Reply; edit?: Reply }>({}),
    [choices, choose] = useState<number[]>([]),
    [expanded, expand] = useState(false);
  function start(reply?: Reply, edit?: Reply) {
    select({ reply, edit });
    write(edit?.text || "");
    expand(true);
  }
  const comments = p.comments.filter((c) => !c.removed);
  const visible = expanded ? comments : comments.slice(-2);
  const send = async () => {
    if (!text.trim()) return;
    if (
      await d.send({
        action: target.edit ? "editComment" : "comment",
        id: p.id,
        comment: target.edit?.id,
        parent: target.reply?.id,
        text,
      })
    ) {
      start();
      return true;
    }
  };
  const question = p.poll;
  const selected = question?.choices || choices;
  function pick(i: number) {
    choose(
      question?.multiple
        ? choices.includes(i)
          ? choices.filter((x) => x !== i)
          : [...choices, i]
        : [i],
    );
  }
  const vote = () => d.send({ action: "vote", id: p.id, choices });
  const canVote = !d.feed?.manage && !question?.closed && !question?.choices;
  function parent(c: Reply) {
    return c.parent
      ? comments.find((x) => x.id === c.parent)?.person?.name ||
          "Deleted comment"
      : "";
  }
  return {
    text,
    write,
    target,
    start,
    send,
    visible,
    count: comments.length,
    expanded,
    expand,
    selected,
    pick,
    vote,
    canVote,
    parent,
  };
}
