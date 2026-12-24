import { useEffect, useState } from "react";
import { VerificationRequired, type client } from "./client.ts";

export function useVerification(api: ReturnType<typeof client>) {
  const [email, setEmail] = useState("");
  const [until, setUntil] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  function wait(seconds: number) {
    setRemaining(seconds);
    setUntil(Date.now() + seconds * 1000);
  }
  useEffect(() => {
    if (!email || !until) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setRemaining(left);
      if (!left) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [email, until]);

  // Only a successful login may continue to the workspace.
  async function attempt(address: string, submit: () => Promise<unknown>) {
    let message = "";
    try {
      const result = (await submit()) as
        | { pending?: boolean; retryAfter?: number; existing?: boolean }
        | undefined;
      if (!result?.pending) return true;
      if (result.existing)
        message =
          "Registration is already pending. Use your latest link or request a new one.";
      wait(result.retryAfter ?? 0);
    } catch (error) {
      if (!(error instanceof VerificationRequired)) throw error;
      if (!error.retryAfter)
        message =
          "Request a new link if your email is missing or the link has expired.";
      wait(error.retryAfter);
    }
    setNotice(message);
    setEmail(address);
    return false;
  }

  async function resend() {
    if (sending || remaining || !email) return;
    setSending(true);
    setNotice("");
    try {
      const result = await api.call("verification/resend", { email }, false);
      wait(result.retryAfter);
      setNotice("If verification is still pending, a new link is on its way.");
    } catch (error) {
      if (error instanceof VerificationRequired) wait(error.retryAfter);
      setNotice((error as Error).message);
    } finally {
      setSending(false);
    }
  }

  return {
    email,
    setEmail,
    attempt,
    resend,
    sending,
    notice,
    disabled: sending || remaining > 0,
    label: sending
      ? "Sending…"
      : remaining
        ? "Resend in " + remaining + "s"
        : "Resend verification email",
    back: () => setEmail(""),
  };
}
