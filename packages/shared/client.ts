import { send } from "./uploads.ts";
import { setAcademicZone } from "./access.ts";
import type { Room } from "./index.ts";
export class VerificationRequired extends Error {
  constructor(
    message: string,
    readonly retryAfter: number,
  ) {
    super(message);
  }
}
type Session = {
  token: string;
  refresh?: string;
  id: string;
  name: string;
  teacher: boolean;
  admin?: boolean;
  appearance?: "system" | "light" | "dark";
};
export function client(
  url: string,
  storage?: {
    get: () => Promise<string | null>;
    set: (s: string) => Promise<void>;
  },
) {
  let session: Session | undefined;
  let instructorSetup = false;
  function validateSession(value: Session) {
    if (
      !value?.id ||
      !value.token ||
      typeof value.teacher !== "boolean" ||
      (value.admin && !value.teacher) ||
      (storage && !value.refresh)
    )
      throw Error(
        "Invalid account response. Check the API version and sign in again.",
      );
  }
  let refreshing: Promise<Session> | undefined;
  async function call(
    path: string,
    data?: object,
    retry = true,
    signal?: AbortSignal,
  ): Promise<any> {
    if (signal?.aborted) throw Error("Request cancelled");
    const requested = session;
    const response = await send(url + "/api/v1/" + path, {
      signal,
      method: data ? "POST" : "GET",
      ...(path === "navigation" ? { keepalive: true } : {}),
      credentials: storage ? "omit" : "include",
      headers: {
        ...(data instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        Authorization: "Bearer " + (session?.token || ""),
      },
      body: data instanceof FormData ? data : JSON.stringify(data),
    }).catch(() => {
      throw Error("Could not connect. Check your connection and try again.");
    });
    setAcademicZone(response.headers.get("X-Academic-Zone"));
    if (response.status === 401 && retry) {
      if (storage) {
        if (requested !== session && (!session || requested?.id !== session.id))
          throw Error("Account changed. Sign in again.");
        if (requested === session) {
          refreshing ??= login().finally(() => {
            refreshing = undefined;
          });
          await refreshing;
        }
      } else if (!(await restore())) throw Error("Sign in again");
      return call(path, data, false, signal);
    }
    if (
      response.ok &&
      (path === "assessments/import/template" ||
        path.startsWith("banks/template/") ||
        (path.startsWith("attendance/") && path.includes("/export.")))
    )
      return new Uint8Array(await response.arrayBuffer());
    const value = await response.json().catch(() => null);
    if (
      response.status === 404 &&
      !value?.error &&
      (path === "banks" || path === "navigation")
    ) {
      const feature =
        path === "banks" ? "Question Banks" : "navigation preferences";
      throw Error(
        "The API server is missing the route for " +
          feature +
          ". Restart the API with the latest code.",
      );
    }
    if (
      !response.ok &&
      (value?.code === "EMAIL_UNVERIFIED" ||
        (path === "verification/resend" && value?.retryAfter))
    )
      throw new VerificationRequired(value.error, value.retryAfter);
    if (
      response.status === 401 &&
      path === "refresh" &&
      storage &&
      requested === session
    )
      await forgetSession();
    if (
      response.status === 404 &&
      !value?.error &&
      [
        "register",
        "login",
        "refresh",
        "refresh/session",
        "verification/resend",
        "verify-email",
      ].includes(path)
    )
      throw Error(
        "Authentication endpoint unavailable. Check the API URL and deploy the latest server.",
      );
    if (!response.ok)
      throw Error(value?.error || "Unable to connect. Try again.");
    if (value === null)
      throw Error(
        "The response was interrupted. Refresh to check your changes.",
      );
    if (
      (path === "register" ||
        (path === "instructor-setup" && !(data && "checkOnly" in data))) &&
      value.pending !== true
    )
      throw Error(
        "The server did not confirm pending verification. Check the API version before trying again.",
      );
    if (path.startsWith("files/") && value.url?.startsWith("/api/v1/material/"))
      value.url = url + value.url;
    return value;
  }
  async function restore() {
    const result = await call("refresh/session", {}, false);
    instructorSetup =
      result.authenticated === false && result.instructorSetup === true;
    if (result.authenticated === false) {
      session = undefined;
      return false;
    }
    validateSession(result);
    if (
      session &&
      (session.id !== result.id || session.teacher !== result.teacher)
    )
      throw Error("Account changed. Reload this page.");
    session = result;
    return true;
  }
  async function login(data?: object) {
    const next: Session = await call(
      data ? "login" : "refresh",
      {
        ...data,
        mobile: !!storage,
        refresh: data ? undefined : await storage?.get(),
      },
      false,
    );
    validateSession(next);
    if (
      !data &&
      session &&
      (next.id !== session.id || next.teacher !== session.teacher)
    ) {
      await forgetSession();
      throw Error("Account changed. Sign in again.");
    }
    if (storage) await storage.set(next.refresh!);
    session = next;
    return next;
  }
  async function forgetSession() {
    session = undefined;
    await storage?.set("");
  }
  async function logout() {
    await call("logout", {});
    await forgetSession();
  }
  async function deleteAccount(password: string) {
    const result: { pending: boolean } = await call("account/delete", {
      password,
      confirm: true,
    });
    await forgetSession();
    return result;
  }
  return {
    call,
    login,
    restore,
    logout,
    deleteAccount,
    profile: () =>
      session && {
        id: session.id,
        name: session.name,
        appearance: session.appearance ?? "system",
      },
    canSetup: () => instructorSetup,
    isAuthenticated: () => !!session,
    isTeacher: () => !!session?.teacher,
    rooms: (): Promise<Room[]> => call("rooms"),
  };
}
