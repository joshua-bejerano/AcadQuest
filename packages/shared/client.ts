import type { Room } from "./index.ts";
type Session = {
  token: string;
  refresh?: string;
  id: string;
  name: string;
  teacher: boolean;
};
export function client(
  url: string,
  storage?: {
    get: () => Promise<string | null>;
    set: (s: string) => Promise<void>;
  },
) {
  let session: Session | undefined;
  async function call(path: string, data?: object, retry = true): Promise<any> {
    const response = await fetch(url + "/api/v1/" + path, {
      method: data ? "POST" : "GET",
      credentials: storage ? "omit" : "include",
      headers: {
        ...(data instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        Authorization: "Bearer " + (session?.token || ""),
      },
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
    if (response.status === 401 && retry) {
      await login();
      return call(path, data, false);
    }
    const value = await response.json().catch(() => null);
    if (!response.ok)
      throw Error(value?.error || "Unable to connect. Try again.");
    return value;
  }
  async function login(data?: object) {
    const next: Session = await call(
      data ? "login" : "refresh",
      { ...data, mobile: !!storage, refresh: await storage?.get() },
      false,
    );
    session = next;
    if (storage) await storage.set(next.refresh!);
    if (next.teacher === !!storage) {
      await logout();
      throw Error("Use the correct portal for your role");
    }
    return next;
  }
  async function logout() {
    await call("logout", {});
    session = undefined;
    await storage?.set("");
  }
  return { call, login, logout, rooms: (): Promise<Room[]> => call("rooms") };
}
