import { feedChanged } from "../../../packages/shared/usePosts";
import {useNotices,type Center} from "../../../packages/shared/useNotices";
import {NoticeStack} from "./NoticeStack";
import * as Notifications from "expo-notifications";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { io, type Socket } from "socket.io-client";
import type {
  Conversation,
  DirectMessage,
} from "../../../packages/shared/community";
import { api, SessionContext, serverUrl } from "./session";

type Outgoing = Pick<DirectMessage, "id" | "text">;
const Inbox = createContext<{
  center:Center;
  items?: Conversation[];
  active: boolean;
  error: string;
  refresh: () => void;
  watch: (peer: string) => () => void;
  typing: string;
  composing: (peer: string) => void;
  send: (peer: string, message: Outgoing) => Promise<DirectMessage>;
} | null>(null);
export function useInbox() {
  return useContext(Inbox)!;
}
export function InboxProvider({ children }: { children: ReactNode }) {
  const { account, clearAccount } = useContext(SessionContext)!;
  const [items, setItems] = useState<Conversation[]>();
  const [error, fail] = useState("");
  const [active, setActive] = useState(AppState.currentState !== "background");
  const [typing, setTyping] = useState("");
  const socket = useRef<Socket | null>(null);
  const watching = useRef("");
  const center=useNotices(api,account,active,watching);
  const updates=center.refresh;
  const lastTyped = useRef(0);
  const refresh = useRef(() => {});
  useEffect(() => {
    if (active && items)
      void Notifications.setBadgeCountAsync(
        items.reduce((sum, row) => sum + row.unread, 0),
      ).catch(() => {});
  }, [active, items]);
  const watch = useCallback((peer: string) => {
    lastTyped.current = 0;
    watching.current = peer;
    if (socket.current?.connected) socket.current.emit("join", { peer });
    return () => {
      if (watching.current !== peer) return;
      watching.current = "";
      setTyping("");
      if (socket.current?.connected) socket.current.emit("leave");
    };
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      setActive(state === "active"),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!active || !account) return;
    const controller = new AbortController();
    const { signal } = controller;
    const live = (socket.current = io(serverUrl, {
      autoConnect: false,
      transports: ["websocket"],
      auth: (done) => done({ token: api.socketToken() }),
    }));
    let running = false,
      again = false;
    let timer: ReturnType<typeof setTimeout>,
      idle: ReturnType<typeof setTimeout>;
    function schedule(delay: number) {
      clearTimeout(timer);
      if (!signal.aborted) timer = setTimeout(sync, delay);
    }
    // REST is the source of truth after reconnects, token rotation and missed events.
    async function sync() {
      if (signal.aborted) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      clearTimeout(timer);
      try {
        const { items: rows }: { items: Conversation[] } = await api.call(
          "conversations",
          undefined,
          true,
          signal,
        );
        if (signal.aborted) return;
        setItems(rows);
        fail("");
        if (!live.active) live.connect();
        const batch = rows
          .filter((x) => x.acknowledge)
          .map((x) => ({ peer: x.peer.id, sequence: x.latest.sequence }));
        for (let i = 0; i < batch.length; i += 100)
          await api.call("delivered", batch.slice(i, i + 100), true, signal);
      } catch (e) {
        if (signal.aborted) return;
        if (!api.isAuthenticated()) return clearAccount();
        fail((e as Error).message);
      } finally {
        running = false;
        schedule(again ? 50 : live.connected ? 45000 : 5000);
        again = false;
      }
    }
    refresh.current = sync;
    live.on("posts",feedChanged);
    live.on("notices",()=>updates.current());
    live.on("connect", () => {
      feedChanged("");
      updates.current();
      if (watching.current) live.emit("join", { peer: watching.current });
      void sync();
    });
    live.on("typing", (id: string) => {
      if (watching.current !== id) return;
      setTyping(id);
      clearTimeout(idle);
      idle = setTimeout(() => setTyping(""), 2600);
    });
    live.on("sync", () => {
      // Do not let the in-flight read replace a newly queued refresh with its idle timer.
      if (running) again = true;
      else schedule(50);
    });
    live.on("disconnect", () => {
      setTyping("");
      schedule(500);
    });
    // Start one read on connect, with a short fallback if the handshake stalls.
    live.on("connect_error", () => {
      if (!running) schedule(800);
    });
    const received = Notifications.addNotificationReceivedListener(() => {
      if (!live.connected) schedule(50);
    });
    schedule(800);
    live.connect();
    return () => {
      received.remove();
      controller.abort();
      clearTimeout(timer);
      clearTimeout(idle);
      setTyping("");
      refresh.current = () => {};
      socket.current = null;
      live.removeAllListeners().disconnect();
    };
  }, [active, account,updates]);
  async function send(peer: string, message: Outgoing) {
    const live = socket.current;
    if (live?.connected) {
      const result = await live
        .timeout(8000)
        .emitWithAck("message", { peer, message })
        .catch(() => undefined);
      if (result?.error) throw Error(result.error);
      if (result?.message) return result.message;
    }
    if (api.profile()?.id !== account) throw Error("Sign in again.");
    // A timed out acknowledgement can still have committed. Reuse the client ID.
    const sent = await api.call(
      "messages/" + encodeURIComponent(peer),
      message,
    );
    refresh.current();
    return sent;
  }
  function composing(peer: string) {
    if (socket.current?.connected && Date.now() - lastTyped.current >= 1200) {
      lastTyped.current = Date.now();
      socket.current.volatile.emit("typing", { peer });
    }
  }
  return (
    <Inbox.Provider
      value={{center,
        items,
        active,
        error,
        refresh: () => refresh.current(),
        watch,
        send,
        typing,
        composing,
      }}
    >
      {children}
      {account&&<NoticeStack center={center}/>}
    </Inbox.Provider>
  );
}
