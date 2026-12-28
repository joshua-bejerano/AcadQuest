import { useEffect, useRef, useState } from "react";
import type { Room } from "../../../../packages/shared";
import { api } from "../services/api";

export function useRooms(enabled: boolean, initialRooms?: Room[]) {
  const [rooms, set] = useState<Room[] | undefined>(initialRooms),
    [busy, lock] = useState(false),
    [error, report] = useState(""),
    [notice, notify] = useState("");
  const pending = useRef(false),
    version = useRef(0);
  const [syncError, setSyncError] = useState("");
  const [now, tick] = useState(Date.now);
  function failure(e: unknown) {
    const message = (e as Error).message;
    if (message === "Sign in again")
      location.replace(
        "/login?return=" +
          encodeURIComponent(location.pathname + location.search),
      );
    else report(message);
  }
  async function refresh() {
    const request = ++version.current;
    try {
      const data = await api.rooms();
      if (request === version.current) {
        set(data);
        tick(Date.now());
        setSyncError("");
      }
    } catch (e) {
      if (request !== version.current) return;
      if ((e as Error).message === "Sign in again") failure(e);
      else setSyncError((e as Error).message);
    }
  }
  useEffect(() => {
    if (!enabled) return;
    let fetching = false,
      skipInitial =
        initialRooms !== undefined &&
        initialRooms.every(
          (room) =>
            Array.isArray(room.lessons) &&
            Array.isArray(room.quizzes) &&
            Array.isArray(room.tasks),
        );
    const sync = async () => {
      if (skipInitial) {
        skipInitial = false;
        return;
      }
      if (document.hidden || pending.current || fetching) return;
      fetching = true;
      try {
        await refresh();
      } finally {
        fetching = false;
      }
    };
    void sync();
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      version.current++;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled]);
  async function run(work: () => Promise<unknown>, message = "") {
    if (pending.current) return;
    version.current++;
    pending.current = true;
    lock(true);
    report("");
    notify("");
    try {
      await work();
      if (!api.isAuthenticated()) return;
      notify(message);
      await refresh();
    } catch (e) {
      failure(e);
    } finally {
      pending.current = false;
      lock(false);
    }
  }
  return { rooms, now, error: error || syncError, notice, run, busy };
}
