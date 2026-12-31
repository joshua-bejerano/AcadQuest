import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import type { Center, Notice } from "../../../../packages/shared/useNotices";
import { api } from "../services/api";
import { Dialog, Segments } from "../components/Controls";
import "../styles/notices.css";

const supported =
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export function BrowserPush({ center: c }: { center: Center }) {
  const [web, enabled] = useState(
    () =>
      supported &&
      localStorage.getItem("cogni.push") === "on" &&
      Notification.permission === "granted",
  );
  return (
    <>
      {" "}
      {supported && c.vapid && (
        <button
          onClick={async () => {
            try {
              if (web) {
                localStorage.removeItem("cogni.push");
                const reg = await navigator.serviceWorker.ready;
                await (await reg.pushManager.getSubscription())?.unsubscribe();
                await api.call("push/unregister", {});
                enabled(false);
              } else if (
                (await Notification.requestPermission()) === "granted"
              ) {
                await subscribe(c.vapid!);
                localStorage.setItem("cogni.push", "on");
                enabled(true);
              } else c.error("Allow notifications in your browser settings.");
            } catch {
              c.error("Unable to update browser notifications.");
            }
          }}
        >
          {web ? "Disable browser push" : "Enable browser push"}
        </button>
      )}
      {c.issue && <p role="alert">{c.issue}</p>}
    </>
  );
}
async function subscribe(key: string) {
  const registration = await navigator.serviceWorker.register(
    "/notifications-sw.js",
  );
  await navigator.serviceWorker.ready;
  const current = await registration.pushManager.getSubscription();
  const subscription =
    current ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    }));
  await api.call("notifications/web", subscription.toJSON());
}
function Banner({ item, center }: { item: Notice; center: Center }) {
  const { dismiss } = center;
  const start = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(item.id), 6500);
    return () => clearTimeout(timer);
  }, [dismiss, item.id]);
  return (
    <div
      className="noticeBanner"
      onPointerDown={(e) => {
        start.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (Math.abs(e.clientX - start.current) > 48) dismiss(item.id);
      }}
    >
      <Bell />
      <button
        onClick={(e) => {
          if (!e.detail || Math.abs(e.clientX - start.current) < 48)
            void visit(center, item);
        }}
      >
        <strong>{item.title}</strong>
        <span>{item.body}</span>
      </button>
      <button
        aria-label="Dismiss notification"
        onClick={() => dismiss(item.id)}
      >
        <X size={17} />
      </button>
    </div>
  );
}
async function visit(center: Center, n: Notice) {
  center.dismiss(n.id);
  await center.read([n]);
  location.assign(n.web);
}
export function NoticeStack({ center: c }: { center: Center }) {
  const audio = useRef<AudioContext | null>(null);

  const top = c.banners[0]?.id;
  const played = useRef(new Set<string>());
  const handled = useRef(false);
  useEffect(() => {
    function unlock() {
      if (!window.AudioContext) return;
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {});
    }
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      void audio.current?.close();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    if (!top || played.current.has(top)) return;
    if (played.current.size > 200) played.current.clear();
    for (const n of c.banners) played.current.add(n.id);
    const ctx = audio.current;
    if (!c.sound || !ctx || ctx.state !== "running") return;
    const source = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    source.frequency.value = 880;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
    source.connect(gain).connect(ctx.destination);
    source.start();
    source.stop(t + 0.28);
  }, [top, c.sound, c.banners]);
  useEffect(() => {
    if (
      supported &&
      c.vapid &&
      localStorage.getItem("cogni.push") === "on" &&
      Notification.permission === "granted"
    )
      void subscribe(c.vapid).catch(() => {});
  }, [supported, c.vapid]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (handled.current || !c.items.length) return;
    handled.current = true;
    const n = c.items.find((x) => x.id === params.get("notice"));
    if (n && !n.read) void c.read([n]);
    else if (!n && params.has("notice"))
      void api
        .call("notifications/read", { ids: [params.get("notice")] })
        .catch(() => {});
    if (params.has("notifications")) c.show(true);
  }, [c]);
  return (
    <>
      <aside className="noticeStack" aria-live="polite">
        {c.banners.map((item) => (
          <Banner key={item.id} item={item} center={c} />
        ))}
      </aside>
      {c.open && (
        <Dialog title="Notifications" close={() => c.show(false)}>
          <div className="noticeList">
            {c.issue && <p role="alert">{c.issue}</p>}
            <div className="spread">
              <strong>{c.unread} unread</strong>
              {!!c.unread && (
                <button onClick={() => c.markAll()}>Mark as read</button>
              )}
            </div>
            <Segments
              options={["All", "Unread", "Read"]}
              current={c.filter}
              set={c.selectFilter}
            />
            {c.pending && <p role="status">Loading notifications…</p>}
            {!c.pending && !c.visible.length && !c.issue && <p>No matching notifications</p>}
            {c.visible.map((n) => (
              <button
                className="noticeItem"
                key={n.id}
                data-unread={!n.read}
                onClick={() => visit(c, n)}
              >
                <strong>{n.title}</strong>
                <span>{n.body}</span>
                <small>{new Date(n.time).toLocaleString()}</small>
              </button>
            ))}
            {c.more && (
              <button onClick={c.load}>Show older notifications</button>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
