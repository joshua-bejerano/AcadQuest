import { ProfileFields, detailIssue } from "../components/ProfileFields";
import { credentialIssue } from "../../../../packages/shared/recordFields";

import { downloads } from "../../../../packages/shared/downloads";
import { Footer } from "./Footer";
import React, { useState } from "react";
import { applyAppearance, useDarkMode } from "../theme";
import { markUrl } from "../../../../packages/shared/brand";
import { useViewport } from "../hooks/useViewport";
import {
  X,
  ArrowLeft,
  Sun,
  Moon,
  Users,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";

const Landing = React.lazy(() => import("./Landing"));

const platforms = downloads(
  import.meta.env.VITE_IOS_DOWNLOAD_URL,
  import.meta.env.VITE_ANDROID_DOWNLOAD_URL,
);
function DownloadButtons() {
  return (
    <div className="appDownloads" role="group" aria-label="Download Cogni">
      {platforms.map(({ label, url, path, viewBox }) => {
        const content = (
          <>
            <svg
              width="21"
              height="22"
              viewBox={viewBox}
              fill="currentColor"
              aria-hidden="true"
            >
              <path d={path} fillRule="evenodd" />
            </svg>
            <span>
              {label}
              {!url && <small>Coming Soon</small>}
            </span>
          </>
        );
        return url ? (
          <a
            key={label}
            className="primary"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {content}
          </a>
        ) : (
          <button key={label} type="button" disabled>
            {content}
          </button>
        );
      })}
    </div>
  );
}

export function Credentials({
  brand,
  landing,
  submit,
  request,
  canSetup,
  busy,
  error,
}: {
  brand: React.ReactNode;
  landing: boolean;
  request: (email: string, purpose: "reset" | "login") => void;
  submit: (
    data: { email: string; password: string; name?: string },
    mode: "login" | "register" | "instructor-setup",
  ) => void;
  canSetup: boolean;
  busy: boolean;
  error: React.ReactNode;
}) {
  const dark = useDarkMode();
  const mobile = useViewport("mobile");
  const nextTheme = dark ? "light" : "dark";
  const [mode, toggle] = useState<"login" | "register" | "instructor-setup">(
    location.hash === "#register" ? "register" : "login",
  );
  const setup = mode !== "login";
  const instructor = mode === "instructor-setup";
  const [visible, set] = useState(false),
    [method, choose] = useState<"login" | "password" | "reset">("login");
  const [issues, showIssues] = useState<Record<string, string>>({});
  function field(name: string) {
    const validate = (e: React.SyntheticEvent<HTMLInputElement>) => {
      const message = credentialIssue(name, e.currentTarget.value);
      showIssues((old) => ({ ...old, [name]: message }));
    };
    return {
      name,
      required: true,
      "aria-invalid": !!issues[name],
      "aria-describedby": issues[name] ? name + "-issue" : undefined,
      onBlur: validate,
      onChange: issues[name] ? validate : undefined,
    };
  }
  function feedback(name: string) {
    return (
      issues[name] && (
        <small id={name + "-issue"} role="alert">
          {issues[name]}
        </small>
      )
    );
  }
  if (landing && location.hash !== "#sign-in")
    return (
      <React.Suspense fallback={<div role="status">Opening Cogni…</div>}>
        <Landing downloads={<DownloadButtons />} />
      </React.Suspense>
    );
  const entry = !setup && method === "login";
  function back() {
    showIssues({});
    set(false);
    toggle("login");
    choose(method === "reset" && !setup ? "password" : "login");
  }
  return (
    <div className="welcome">
      <div className="publicBar">
        {mobile ? (
          <>
            {!entry && (
              <button
                type="button"
                aria-label="Back"
                disabled={busy}
                onClick={back}
              >
                <ArrowLeft size={21} />
              </button>
            )}
            <span className="spacer" />
            <a aria-label="Close" href="/">
              <X size={21} />
            </a>
          </>
        ) : (
          <>
            <a className="homeBrand" href="/">
              {brand}
            </a>
            <button
              type="button"
              aria-label={`Switch to ${nextTheme} mode`}
              title={`Switch to ${nextTheme} mode`}
              onClick={() => applyAppearance(nextTheme)}
            >
              {dark ? <Sun size={21} /> : <Moon size={21} />}
            </button>
          </>
        )}
      </div>
      <main className="entry">
        <article id="sign-in">
          {mobile ? (
            entry && (
              <img
                className="authMark"
                alt="Cogni"
                width={92}
                height={92}
                src={dark ? markUrl.dark : markUrl.light}
              />
            )
          ) : (
            <div className="authLabel">
              {setup ? "Registration" : "Sign in"}
            </div>
          )}
          <h1>
            {mobile && entry
              ? "Log in or sign up"
              : !setup && method === "password"
                ? "Enter your password"
                : instructor
                  ? "Create instructor account"
                  : setup
                    ? "Create student account"
                    : method === "reset"
                      ? "Reset your password"
                      : "Welcome back"}
          </h1>
          <p>
            {instructor
              ? "Set up the first instructor on this computer."
              : setup
                ? "We’ll email you a link to finish registration."
                : method === "password"
                  ? "Sign in to your Cogni account."
                  : method === "reset"
                    ? "We’ll send you a password reset link."
                    : "We’ll email you a secure sign-in link."}
          </p>
          {error}
          <form
            key={setup ? "setup" : "login"}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget;
              const data = Object.fromEntries(new FormData(form)) as Record<
                string,
                string
              >;
              const errors = Object.fromEntries(
                Object.entries(data).map(([k, v]) => [
                  k,
                  credentialIssue(k, v) || detailIssue(k, v),
                ]),
              );
              showIssues(errors);
              const first = Object.keys(data).find((k) => errors[k]);
              if (first) {
                (form.elements.namedItem(first) as HTMLInputElement).focus();
                return;
              }
              if (!setup && method !== "password")
                return request(data.email.trim(), method);
              submit(
                {
                  ...data,
                  password: data.password,
                  email: data.email.trim(),
                },
                mode,
              );
            }}
          >
            {setup && (
              <div className="authField">
                <label>
                  <Users />
                  <input
                    {...field("name")}
                    maxLength={100}
                    aria-label="Full name"
                    placeholder="Full name"
                    autoComplete="name"
                  />
                </label>
                {feedback("name")}
              </div>
            )}
            <div className="authField">
              <label>
                <Mail />
                <input
                  {...field("email")}
                  type="email"
                  aria-label="Email"
                  placeholder="Email address"
                  autoComplete="username"
                />
              </label>
              {feedback("email")}
            </div>
            {(setup || method === "password") && (
              <div className="authField">
                <label>
                  <LockKeyhole />
                  <input
                    {...field("password")}
                    type={visible ? "text" : "password"}
                    aria-label="Password"
                    placeholder="Password"
                    minLength={10}
                    autoComplete={setup ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => set(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </label>
                {feedback("password")}
              </div>
            )}
            {setup && <ProfileFields errors={issues} />}
            {setup ? (
              <small>
                Use at least 10 characters and no more than 72 bytes.
              </small>
            ) : null}
            <button className="primary" disabled={busy} aria-busy={busy}>
              {busy
                ? "Please wait…"
                : setup
                  ? "Create account"
                  : method === "login"
                    ? "Continue with email"
                    : method === "reset"
                      ? "Send reset link"
                      : "Sign In"}
            </button>
            {!setup && (!mobile || entry) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  showIssues({});
                  choose(method === "login" ? "password" : "login");
                }}
              >
                {method === "login" ? "Use password" : "Use email link"}
              </button>
            )}
            {!setup && method === "password" && (
              <button
                className="link"
                type="button"
                onClick={() => choose("reset")}
              >
                Forgot password?
              </button>
            )}
            {(!mobile || !setup) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  toggle(setup ? "login" : "register");
                  showIssues({});
                  set(false);
                  choose("login");
                }}
              >
                {setup ? "Back to sign in" : "Create student account"}
              </button>
            )}
            {canSetup && !setup && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  toggle("instructor-setup");
                  showIssues({});
                  set(false);
                }}
              >
                Create instructor account
              </button>
            )}
          </form>
        </article>
      </main>
      <Footer />
    </div>
  );
}
