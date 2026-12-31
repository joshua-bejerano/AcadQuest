import {RoleBadge} from "../components/RoleBadge";
import { Skeleton } from "../layouts/Loading";
import { useEffect, useRef, useState, useLayoutEffect, Fragment } from "react";
import { useViewport } from "../hooks/useViewport";
import { Back } from "../components/Back";
import {
  Search,
  SquarePen,
  X,
  ArrowUp,
  PanelRight,
  Settings,
  Link2,
} from "lucide-react";
import {
  roleOf,
  type HistoryPage,
  type DirectMessage,
} from "../../../../packages/shared/community";
import { api } from "../services/api";
import { Clay } from "../components/Discovery";
import { Avatar } from "../components/Avatar";
import { Dialog, Segments } from "../components/Controls";
import { Profile } from "./Community";
import { useInbox } from "./Inbox";

const time = (n: number) =>
  new Date(n).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (n: number) =>
  new Date(n).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const selectedPeer = () =>
  new URLSearchParams(location.search).get("peer") || "";
type ThreadState = { text: string; history?: HistoryPage; top?: number };
export function Messages() {
  const { items, error } = useInbox();
  const mobile = useViewport("mobile");
  const wide = useViewport("wide");
  const [selected, select] = useState(selectedPeer);
  const listRef = useRef<HTMLElement>(null),
    listY = useRef(0),
    cache = useRef(new Map<string, ThreadState>());
  useLayoutEffect(() => {
    // Insert the list beneath deep-linked threads, once per history entry.
    if (mobile && selectedPeer() && !history.state?.cogniThread) {
      const url = location.href;
      history.replaceState(
        { ...history.state, cogniList: true },
        "",
        "/messages",
      );
      history.pushState({ cogniThread: true }, "", url);
    }
    function sync() {
      select(selectedPeer());
      show(undefined);
    }
    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, [mobile]);
  useLayoutEffect(() => {
    if (!selected && listRef.current) listRef.current.scrollTop = listY.current;
  }, [selected]);
  const [filter, set] = useState("All"),
    [q, search] = useState(""),
    [details, show] = useState<boolean>();
  const list = items?.filter(
    (x) =>
      (filter === "All" || x.unread) &&
      [x.peer.name, x.latest.text].some((s) =>
        s.toLowerCase().includes(q.toLowerCase()),
      ),
  );
  const [first, choose] = useState("");
  useEffect(() => {
    if (!selected && !mobile && items?.length && !first)
      choose(items[0].peer.id);
  }, [items, first, mobile]);
  const peer = selected || (mobile ? "" : first);
  const visible = details ?? wide;
  return (
    <div className="inbox" data-open={!!peer} data-details={!!peer && visible}>
      <section
        ref={listRef}
        onScroll={(e) => {
          if (!selected) listY.current = e.currentTarget.scrollTop;
        }}
        className="conversations"
      >
        <div className="spread">
          <div className="inline">
            {mobile && (
              <Back
                label="Back to Cogni"
                fallback={api.isTeacher() ? "/dashboard" : "/student/dashboard"}
              />
            )}
            <h1>Messages</h1>
          </div>
          <div className="inline">
            <a
              className="round chip"
              href="/settings?section=Notifications"
              aria-label="Message settings"
            >
              <Settings />
            </a>
            <a
              className="round chip"
              href="/search?scope=users"
              aria-label="New message"
            >
              <SquarePen />
            </a>
          </div>
        </div>
        <label className="conversationSearch">
          <Search />
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Search messages"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Segments options={["All", "Unread"]} current={filter} set={set} />
        {error && <p role="alert">{error}</p>}
        {!list && !error && <Skeleton />}
        {list?.map(({ peer: p, unread, latest }) => (
          <a
            className="conversation"
            onClick={(e) => {
              if (!mobile || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                return;
              e.preventDefault();
              listY.current = listRef.current?.scrollTop || 0;
              history.pushState(
                { cogniThread: true },
                "",
                e.currentTarget.href,
              );
              select(p.id);
              show(undefined);
            }}
            key={p.id}
            href={"/messages?peer=" + p.id}
            aria-current={peer === p.id ? "page" : undefined}
          >
            <Avatar {...p} />
            <div>
              <div className="inline">
                <strong>{p.name}</strong>
                <small>
                  {day(latest.time) === day(Date.now())
                    ? time(latest.time)
                    : day(latest.time)}
                </small>
              </div>
              <small>{latest.text}</small>
            </div>
            {!!unread && <b aria-label={unread + " unread"}>{unread}</b>}
          </a>
        ))}
        {list && !list.length && (
          <div className="empty">
            <Clay name="chat" />
            <h3>
              {q
                ? "No matching conversations"
                : filter === "Unread"
                  ? "All caught up"
                  : "No messages yet"}
            </h3>
            <a href="/search?scope=users">Find people</a>
          </div>
        )}
      </section>
      {peer ? (
        <Thread
          cache={cache.current}
          key={peer}
          peer={peer}
          details={visible}
          toggle={() => show(!visible)}
        />
      ) : (
        <section className="empty">
          <Clay name="chat" />
          <h2>Select a conversation</h2>
        </section>
      )}
    </div>
  );
}
function merge(old: DirectMessage[], next: DirectMessage[]) {
  const rows = new Map(old.map((x) => [x.sequence, x]));
  for (const x of next) rows.set(x.sequence, x);
  return [...rows.values()].sort((a, b) => a.sequence - b.sequence);
}
const urls = /https?:\/\/[^\s<>]+/gi;
function Thread({
  peer,
  details,
  toggle,
  cache,
}: {
  cache: Map<string, ThreadState>;
  peer: string;
  details: boolean;
  toggle: () => void;
}) {
  const wide = useViewport("wide");
  const { items, active, watch, typing, send, composing, refresh } = useInbox();
  const [history, set] = useState<HistoryPage | undefined>(
      cache.get(peer)?.history,
    ),
    [text, write] = useState(cache.get(peer)?.text || ""),
    [error, fail] = useState(""),
    [busy, saving] = useState(false),
    [older, loading] = useState(false),
    [attach, open] = useState(false);
  const box = useRef<HTMLDivElement>(null),
    pending = useRef<{ text: string; id: string } | null>(null),
    scroll = useRef(true),
    lastRead = useRef(0),
    anchor = useRef(0);
  const back = () =>
    window.history.state?.cogniThread
      ? window.history.back()
      : location.replace("/messages");
  useLayoutEffect(() => {
    const old = cache.get(peer);
    if (box.current && old?.top !== undefined) {
      box.current.scrollTop = old.top;
      scroll.current = false;
    }
    return () => {
      if (box.current) {
        const entry = cache.get(peer);
        if (entry) entry.top = box.current.scrollTop;
      }
    };
  }, [cache, peer]);
  useLayoutEffect(() => {
    cache.set(peer, { text, history });
  }, [cache, peer, text, history]);
  const current = items?.find((x) => x.peer.id === peer);
  const path = "messages/" + encodeURIComponent(peer);
  useEffect(() => watch(peer), [peer, watch]);
  useEffect(() => {
    if (!active) return;
    const c = new AbortController();
    async function sync() {
      const next: HistoryPage = await api.call(path, undefined, true, c.signal);
      if (c.signal.aborted) return;
      set((prev) => ({
        ...next,
        items: merge(prev?.items || [], next.items),
        more: prev && prev.items.length ? prev.more : next.more,
      }));
      const newest = next.items[0]?.sequence;
      if (
        newest &&
        newest > lastRead.current &&
        !document.hidden &&
        next.items.some((m) => m.sender === peer)
      ) {
        await api.call(path + "/read", { sequence: newest }, true, c.signal);
        lastRead.current = newest;
      }
    }
    void sync().catch((e) => {
      if (!c.signal.aborted) fail(e.message);
    });
    return () => c.abort();
  }, [
    path,
    active,
    current?.latest.sequence,
    current?.readThrough,
    current?.deliveredThrough,
    current?.unread,
    peer,
  ]);
  useLayoutEffect(() => {
    const el = box.current;
    if (el) {
      if (anchor.current) {
        el.scrollTop += el.scrollHeight - anchor.current;
        anchor.current = 0;
      } else if (scroll.current) el.scrollTop = el.scrollHeight;
    }
  }, [history]);
  async function more() {
    loading(true);
    try {
      const next: HistoryPage = await api.call(
        path + "?before=" + history!.items[0].sequence,
      );
      anchor.current = box.current?.scrollHeight || 0;
      set((prev) => ({
        ...prev!,
        items: merge(prev!.items, next.items),
        more: next.more,
      }));
    } catch (e) {
      fail((e as Error).message);
    } finally {
      loading(false);
    }
  }
  async function post() {
    const value = text.trim();
    if (!value || busy) return;
    if (pending.current?.text !== value)
      pending.current = { id: crypto.randomUUID(), text: value };
    saving(true);
    fail("");
    try {
      const item = await send(peer, pending.current);
      scroll.current = true;
      set((prev) => ({ ...prev!, items: merge(prev!.items, [item]) }));
      write("");
      pending.current = null;
      refresh();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      saving(false);
    }
  }
  if (!history)
    return (
      <section className="empty">
        <Back action={back} label="Back to messages" fallback="/messages" />
        {error ? <p role="alert">{error}</p> : <Skeleton />}
      </section>
    );
  const p = history.peer;
  const links = [
    ...new Set(history.items.flatMap((x) => x.text.match(urls) || [])),
  ];
  const profile = (
    <Profile preview path={"users/" + encodeURIComponent(peer)}>
      <section>
        <h3>Shared links</h3>
        {links.length ? (
          links.map((url) => (
            <a
              className="line"
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {url}
            </a>
          ))
        ) : (
          <small>No shared links in these messages</small>
        )}
      </section>
    </Profile>
  );
  return (
    <>
      <section className="thread">
        <div className="threadTitle">
          <Back action={back} label="Back to messages" fallback="/messages" />
          <Avatar {...p} />
          <a href={"/users/" + peer}>
            <strong>{p.name}</strong>
            {typing===peer?<small>Typing…</small>:<RoleBadge role={roleOf(p)}/>}
          </a>
          <button
            className="round"
            aria-label="Conversation details"
            aria-expanded={details}
            onClick={toggle}
          >
            <PanelRight />
          </button>
        </div>
        <div
          className="bubbles"
          role="log"
          aria-label="Messages"
          ref={box}
          onScroll={(e) => {
            const el = e.currentTarget;
            scroll.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
        >
          {history.more && (
            <button disabled={older} onClick={more}>
              Earlier messages
            </button>
          )}
          {history.items.map((x, i) => {
            const sent = x.sender !== peer;
            return (
              <Fragment key={x.sequence}>
                {(!i || day(history.items[i - 1].time) !== day(x.time)) && (
                  <small className="day">{day(x.time)}</small>
                )}
                <div className={sent ? "bubble sent" : "bubble"}>
                  <p>
                    {x.text.split(/(https?:\/\/[^\s<>]+)/gi).map((v, j) =>
                      j % 2 ? (
                        <a href={v} key={j} target="_blank" rel="noreferrer">
                          {v}
                        </a>
                      ) : (
                        v
                      ),
                    )}
                  </p>
                  <small>
                    {time(x.time)}
                    {sent &&
                      (history.readThrough >= x.sequence
                        ? " · Read"
                        : history.deliveredThrough >= x.sequence
                          ? " · Delivered"
                          : " · Sent")}
                  </small>
                </div>
              </Fragment>
            );
          })}
        </div>
        {error && <p role="alert">{error}</p>}
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            void post();
          }}
        >
          <button
            type="button"
            aria-label="Attach link"
            className="round"
            disabled={busy}
            onClick={() => open(true)}
          >
            <Link2 />
          </button>
          <textarea
            rows={1}
            placeholder="Write a message"
            aria-label="Message"
            value={text}
            maxLength={4000}
            readOnly={busy}
            onChange={(e) => {
              write(e.target.value);
              composing(peer);
            }}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void post();
              }
            }}
          />
          <button
            className="round solid"
            disabled={busy || !text.trim()}
            aria-label="Send"
          >
            <ArrowUp />
          </button>
        </form>
        {attach && (
          <Dialog title="Attach link" close={() => open(false)}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                write(
                  (
                    text +
                    " " +
                    new FormData(e.currentTarget).get("url")
                  ).trim(),
                );
                open(false);
              }}
            >
              <label>
                Link
                <input
                  type="url"
                  required
                  pattern="https?://.+"
                  maxLength={Math.max(0, 3999 - text.length)}
                  name="url"
                />
              </label>
              <button className="primary">Add link</button>
            </form>
          </Dialog>
        )}
      </section>
      {details &&
        (wide ? (
          <aside className="context">
            <div className="spread">
              <h2>Details</h2>
              <button
                className="round"
                aria-label="Close details"
                onClick={toggle}
              >
                <X />
              </button>
            </div>
            {profile}
          </aside>
        ) : (
          <Dialog title="Details" close={toggle}>
            {profile}
          </Dialog>
        ))}
    </>
  );
}
