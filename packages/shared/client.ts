import {processRequest} from "./processing.ts";
import { send } from "./uploads.ts";
import { setAcademicZone } from "./access.ts";
import type { Room } from "./index.ts";
export class MissingApiRoute extends Error {}
const featureRoutes = new Map([
  ["conversations", "Messages"],
  ["messages", "Messages"],
  ["users", "User profiles"],
  ["profiles", "Profile sharing"],
  ["preferences","Privacy settings"],
  ["settings", "Profile settings"],
  ["photos", "Profile photos"],
  ["push", "Notifications"],
  ["banks", "Question Banks"],
  ["navigation", "navigation preferences"],
]);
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
  photo?: string;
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
      typeof value?.id !== "string" || !value.id ||
      typeof value.token !== "string" || !value.token ||
      typeof value.teacher !== "boolean" ||
      (value.admin !== undefined && typeof value.admin !== "boolean") ||
      (value.admin && !value.teacher) ||
      (storage && (typeof value.refresh !== "string" || !value.refresh))
    )
      throw Error(
        "Invalid account response. Check the API version and sign in again.",
      );
  }
  let refreshing: Promise<Session> | undefined;
  function call(path:string,data?:object,retry=true,signal?:AbortSignal):Promise<any>{
    return processRequest(path,data,()=>request(path,data,retry,signal))
  }
  async function request(
    path: string,
    data?: object,
    retry = true,
    signal?: AbortSignal,
  ): Promise<any> {
    if (signal?.aborted) throw Error("Request cancelled");
    const requested = session;
    const response = await send(url + "/api/v1/" + path, {
      signal,
      redirect: "error",
      cache: "no-store",
      method: data ? "POST" : "GET",
      ...(path === "navigation" ? { keepalive: true } : {}),
      credentials: storage ? "omit" : "include",
      headers: {
        ...(data instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(storage && !data ? { "X-Mobile-App": "Cogni" } : {}),
        Authorization: "Bearer " + (session?.token || ""),
      },
      body: data instanceof FormData ? data : JSON.stringify(data),
    }).catch(() => {
      throw Error("Could not connect. Check your connection and try again.");
    });
    setAcademicZone(response.headers.get("X-Academic-Zone"));
    if (path==="auth/otp" && (response.status===401 || response.status===404))
      throw Error("Email codes are unavailable on this server. Use password sign-in.");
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
      return request(path, data, false, signal);
    }
    if (
      response.ok &&
      (path === "assessments/import/template" ||
        path.startsWith("banks/template/") || (path.startsWith("banks/")&&path.endsWith("/export")) ||
        (path.startsWith("attendance/") && path.includes("/export.")))
    )
      return new Uint8Array(await response.arrayBuffer());
    const value = await response.json().catch(() => null);
    if (response.status === 404 && !value?.error) {
      const feature = featureRoutes.get(path.split(/[/?]/, 1)[0]);
      if (feature)
        throw new MissingApiRoute(
          "The API server at " +
            url +
            " is missing the route for " +
            feature +
            ". Update the server or check the app’s API URL.",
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
        "auth/otp",
        "verification/resend",
        "verify-email",
      ].includes(path)
    )
      throw Error(
        "Authentication endpoint unavailable. Check the API URL and deploy the latest server.",
      );
    if (!response.ok) {
      if (value?.error) throw Error(value.error);
      if (response.status === 401)
        throw Error("Session expired. Sign in again.");
      if (response.status === 429)
        throw Error("Too many requests. Please wait a minute and try again.");
      throw Error("The API returned HTTP " + response.status + ". Try again.");
    }
    if (path==="auth/otp" && (value?.pending!==true || value?.retryAfter!==60))
      throw Error("The server could not confirm your code request.");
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
  function login(data?:object){return processRequest("login",data,()=>establish(data))}
  async function establish(data?: object) {
    const next: Session = await request(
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
        photo: session.photo,
        appearance: session.appearance ?? "system",
      },
    canSetup: () => instructorSetup,
    socketToken: () => session?.token,
    isAuthenticated: () => !!session,
    isTeacher: () => !!session?.teacher,
    rooms: (): Promise<Room[]> => call("rooms"),
  };
}
