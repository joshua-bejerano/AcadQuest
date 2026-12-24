import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "./Navigation";
import { api } from "../services/api";
import { useVerification } from "../../../../packages/shared/useVerification";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="entry verification">
      <article>
        <div className="authLabel">
          <Brand />
        </div>
        <div className="verificationBody" aria-live="polite">
          <h1>{title}</h1>
          {children}
        </div>
      </article>
    </main>
  );
}
export function PendingVerification({
  state,
}: {
  state: ReturnType<typeof useVerification>;
}) {
  return (
    <Panel title="Check your email">
      <p>
        Use the latest verification link for <strong>{state.email}</strong>, then
        come back to sign in.
      </p>
      <p>Check your spam folder if it hasn’t arrived.</p>
      {state.notice && <p role="status">{state.notice}</p>}
      <button className="primary" onClick={state.back} disabled={state.sending}>
        Back to sign in
      </button>
      <button
        disabled={state.disabled}
        aria-busy={state.sending}
        onClick={state.resend}
      >
        {state.label}
      </button>
    </Panel>
  );
}

const titles = {
  checking: "Verifying your email…",
  verified: "Email verified",
  expired: "Verification link expired",
  invalid: "Invalid or already used link",
  error: "Couldn’t verify your email",
};
type Result = { status: keyof typeof titles };
export function VerifyEmail() {
  const resend = useVerification(api);
  const [link, open] = useState(() => ({ token: location.hash.slice(1) }));
  // A mail app can reuse the tab holding the expired link. Only its fragment
  // changes, so there may be no new document load.
  useEffect(() => {
    const changed = () => open({ token: location.hash.slice(1) });
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const [result, setResult] = useState<Result>({ status: "checking" });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const { token } = link;
    history.replaceState(null, "", location.pathname);
    if (!/^[a-f0-9]{64}$/.test(token)) return setResult({ status: "invalid" });
    setResult({ status: "checking" });
    let current = true;
    api.call("verify-email", { token }, false).then(
      (result) => {
        if (current) setResult(result);
      },
      () => {
        if (current) setResult({ status: "error" });
      },
    );
    return () => {
      current = false;
    };
  }, [link, attempt]);
  const { status } = result;
  return (
    <Panel title={titles[status]}>
      {status === "verified" && (
        <p>
          Your account is ready. Sign in here or return to the AcadQuest app.
        </p>
      )}
      {(status === "expired" || status === "invalid") && (
        <p>
          Use your latest link or enter your registration email to request a new
          one. If you’ve already verified, you can sign in normally.
        </p>
      )}
      {status === "error" && (
        <>
          <p>Check your connection and try again in a minute.</p>
          <button onClick={() => retry((x) => x + 1)}>Try again</button>
        </>
      )}
      {(status === "expired" || status === "invalid") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void resend.resend();
          }}
        >
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={resend.email}
              disabled={resend.disabled}
              onChange={(e) => resend.setEmail(e.target.value)}
            />
          </label>
          <button disabled={resend.disabled}>{resend.label}</button>
          {resend.notice && <p role="status">{resend.notice}</p>}
        </form>
      )}
      {status !== "checking" && (
        <a href="/login" className="primary">
          Sign in
        </a>
      )}
    </Panel>
  );
}
