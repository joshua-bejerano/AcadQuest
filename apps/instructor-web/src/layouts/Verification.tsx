import { useEffect, useState, type ReactNode } from "react";
import {
  parseLink,
  actions,
  useConfirmation,
} from "../../../../packages/shared/emailLinks";
import { roleDestination } from "../routes/routes";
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
        For eligible accounts, check <strong>{state.email}</strong> for a{" "}
        {state.purpose === "verify"
          ? "verification"
          : state.purpose === "login"
            ? "sign-in"
            : "password reset"}{" "}
        link. Use the latest email within 30 minutes.
      </p>
      <p>Check your spam folder if it hasn’t arrived.</p>
      {state.notice && <p role="status">{state.notice}</p>}
      <button className="primary" onClick={state.back} disabled={state.sending}>
        Change email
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

// Retain a scrubbed fragment only within this document across React remounts.
let pending: ReturnType<typeof parseLink>;
function incoming(){
 if(location.hash) pending=parseLink(location.pathname,location.hash);
 return pending;
}
export function VerifyEmail() {
  const [{ link, revision }, open] = useState(() => ({
    link: incoming(),
    revision: 0,
  }));
  useEffect(() => {
    const clean = () => history.replaceState(null, "", location.pathname);
    clean();
    const changed = () => {
      const next = pending = parseLink(location.pathname, location.hash);
      open((previous) => ({ link: next, revision: previous.revision + 1 }));
      clean();
    };
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  return <Confirmation key={revision} link={link} />;
}
function Confirmation({ link }: { link: ReturnType<typeof parseLink> }) {
  const state = useConfirmation(
    api,
    link,
    async (data) => {
      await api.login(data);
      if (!(await api.restore()))
        throw Error("Enable cookies and request a fresh sign-in link.");
    },
    (signedIn) => {
      pending=undefined;
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("aq-account");
        channel.postMessage(signedIn ? "login" : "logout");
        channel.close();
      }
      if (signedIn) location.replace(roleDestination(api.isTeacher(), null));
    },
  );
  const action = link ? actions[link.purpose] : "Invalid link";
  return (
    <Panel title={state.result ? "Account updated" : action}>
      {state.result ? (
        <p role="status">{state.result}</p>
      ) : (
        <>
          {state.error && <p role="alert">{state.error}</p>}
          {state.email ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void state.confirm();
              }}
            >
              <p>
                Continue for <strong>{state.email}</strong> only if you
                requested this action.
              </p>
              {link?.purpose === "delete" && (
                <p>This ends all sessions and cannot be undone.</p>
              )}
              {link?.purpose === "reset" && (
                <label>
                  New password
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={state.password}
                    onChange={(e) => state.set(e.target.value)}
                  />
                </label>
              )}
              <button
                className={
                  link?.purpose === "delete" ? "primary danger" : "primary"
                }
                disabled={state.busy}
              >
                {state.busy ? "Processing…" : action}
              </button>
            </form>
          ) : state.error ? (
            link && (
              <>
                {link.purpose === "verify" && <ReplacementLink />}
                <button onClick={state.retry}>Check link again</button>
              </>
            )
          ) : (
            <p>Checking link…</p>
          )}
        </>
      )}
      <a href="/login">Back to sign in</a>
    </Panel>
  );
}

// Expired signup links must never reveal which address was registered.
function ReplacementLink() {
  const state = useVerification(api);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!state.email.trim() || state.disabled) return;
        void state.resend();
      }}
    >
      <label>
        Email
        <input
          name="email"
          autoComplete="email"
          type="email"
          value={state.email}
          disabled={state.sending}
          onChange={(e) => state.setEmail(e.target.value.trim())}
        />
      </label>
      {state.notice && <p role="status">{state.notice}</p>}
      <button className="primary" disabled={state.disabled || !state.email}>
        {state.disabled ? state.label : "Resend verification email"}
      </button>
    </form>
  );
}
