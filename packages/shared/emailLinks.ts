import { useEffect, useState, useRef } from "react";
import type { client } from "./client";
import { credentialIssue } from "./recordFields";
import { deletionResult } from "./privacy";
export const actions = {
  verify: "Verify email and sign in",
  login: "Confirm sign-in",
  reset: "Reset password",
  password: "Confirm password change",
  email: "Confirm new email",
  delete: "Confirm deletion",
};
export function parseLink(path: string, hash: string) {
  path = path.replace(/\/$/, "");
  try {
    hash = decodeURIComponent(hash.trim())
      .replace(/^#%23/i, "#")
      .replace(/^##/, "#");
  } catch {
    return;
  }
  const match = /^#(?:(login|reset|password|email)\.)?([a-f0-9]{64})$/.exec(
    hash,
  );
  if (!match || !["/verify-email", "/delete-account"].includes(path)) return;
  if (path === "/delete-account" && match[1]) return;
  const purpose = (match[1] ||
    (path === "/delete-account" ? "delete" : "verify")) as keyof typeof actions;
  return { purpose, token: match[2] };
}
export function useConfirmation(
  api: ReturnType<typeof client>,
  link: ReturnType<typeof parseLink>,
  login: (data: object, email: string) => Promise<unknown>,
  finish: (signedIn: boolean) => void,
) {
  const [email, show] = useState(""),
    [password, set] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [result, done] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    if (!link) return;
    const controller = new AbortController();
    warn("");
    api
      .call("auth/inspect", link, false, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) show(r.email);
      })
      .catch((e) => {
        if (!controller.signal.aborted) warn(e.message);
      });
    return () => controller.abort();
  }, [link, attempt]);
  const submitting = useRef(false);
  async function confirm() {
    if (submitting.current || !link || busy || !email || result) return;
    const { purpose } = link;
    if (purpose === "reset" && credentialIssue("password", password))
      return warn(credentialIssue("password", password));
    submitting.current = true;
    wait(true);
    warn("");
    try {
      if (purpose === "login" || purpose === "verify") {
        await login(link, email);
        finish(true);
        return;
      }
      if (purpose === "delete") {
        const r = await api.call(
          "account/confirm-deletion",
          { token: link.token, confirm: true },
          false,
        );
        done(deletionResult(r.pending));
      } else {
        await api.call(
          "auth/confirm",
          { ...link, ...(purpose === "reset" ? { password } : {}) },
          false,
        );
        done(
          purpose === "email"
            ? "Email changed. Sign in with your new address."
            : "Password changed. Sign in again.",
        );
      }
      set("");
      finish(false);
    } catch (e) {
      submitting.current = false;
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return {
    email,
    password,
    set,
    error: link
      ? error
      : "This link is invalid. Open the latest email or request a new link.",
    busy,
    result,
    confirm,
    retry: () => retry((i) => i + 1),
  };
}
