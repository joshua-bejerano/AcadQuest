import { credentialIssue } from "../../../../packages/shared/recordFields";
import { Dialog } from "../components/Controls";
import { Art } from "../components/Art";
import { ProductShowcase } from "../components/ProductShowcase";
import { logoPath } from "../../../../packages/shared/imac";
import { Footer } from "./Footer";
import React, { useState } from "react";
import { applyAppearance, useDarkMode } from "../theme";
import { Sun, Moon, Users, Mail, LockKeyhole, Eye, EyeOff } from "lucide-react";

function downloadLink(value: string | undefined, platform: "iOS" | "Android") {
  const link = value?.trim();
  if (!link || !/^https:\/\/[^/\s\\]+/i.test(link)) return;
  try {
    const url = new URL(link);
    if (url.username || url.password) return;
    // iOS users need a distribution page. Raw IPA links cannot install the app.
    const path = decodeURIComponent(url.pathname + url.search);
    if (/\.ipa(?:$|[/?&#;])/i.test(path)) return;
    if (platform === "iOS" && /\.apk(?:$|[/?&#;])/i.test(path)) return;
    return url.href;
  } catch {
    return;
  }
}

const downloads = [
  {
    platform: "iOS",
    url: downloadLink(import.meta.env.VITE_IOS_DOWNLOAD_URL, "iOS"),
    prefix: "Download for",
    icon: (
      <svg
        width="18"
        height="20"
        viewBox="333 430 30 36"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d={logoPath} />
      </svg>
    ),
  },
  {
    platform: "Android",
    url: downloadLink(import.meta.env.VITE_ANDROID_DOWNLOAD_URL, "Android"),
    prefix: "Download APK for",
    icon: (
      <svg
        width="21"
        height="20"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          d="M1 18a11 11 0 0 1 22 0H1Zm6-6a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 7 12Zm10 0a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 17 12Z"
          fillRule="evenodd"
        />
        <path
          d="m5 4 3 5m11-5-3 5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
].filter(({ url }) => url);

export function Credentials({
  brand,
  landing,
  submit,
  canSetup,
  busy,
  error,
}: {
  brand: React.ReactNode;
  landing: boolean;
  submit: (data: object, setup: boolean) => void;
  canSetup: boolean;
  busy: boolean;
  error: React.ReactNode;
}) {
  const dark = useDarkMode();
  const nextTheme = dark ? "light" : "dark";
  const [creating, toggle] = useState(false);
  const setup = creating && canSetup;
  const [visible, set] = useState(false),
    [help, explain] = useState(false);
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
  return (
    <div className="welcome">
      <div className="publicBar">
        {brand}
        {landing && downloads.length > 0 && (
          <div
            className="appDownloads"
            role="group"
            aria-label="Download AcadQuest"
          >
            {downloads.map(({ platform, url, prefix, icon }) => (
              <a
                key={platform}
                className="primary"
                href={url}
                aria-label={prefix + " " + platform}
                target="_blank"
                rel="noopener noreferrer"
              >
                {icon}
                <span>
                  <span className="downloadPrefix">{prefix} </span>
                  {platform}
                </span>
              </a>
            ))}
          </div>
        )}
        <button
          type="button"
          aria-label={`Switch to ${nextTheme} mode`}
          title={`Switch to ${nextTheme} mode`}
          onClick={() => applyAppearance(nextTheme)}
        >
          {dark ? <Sun size={21} /> : <Moon size={21} />}
        </button>
      </div>
      <div className="authViewport">
        <div className="authBackdrop" aria-hidden="true">
          <ProductShowcase mode={landing ? "hero" : "login"} />
        </div>
        <div className="entry">
          <article id="instructor-sign-in">
            <div className="authLabel">Instructor sign in</div>
            <h1>{setup ? "Create instructor account" : "Welcome back"}</h1>
            <p>
              {setup
                ? "Set up the first instructor on this computer."
                : "Sign in to the instructor portal."}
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
                    credentialIssue(k, v),
                  ]),
                );
                showIssues(errors);
                const first = Object.keys(data).find((k) => errors[k]);
                if (first) {
                  (form.elements.namedItem(first) as HTMLInputElement).focus();
                  return;
                }
                submit({ ...data, email: data.email.trim() }, setup);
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
              {setup ? (
                <small>
                  Use at least 10 characters and no more than 72 bytes.
                </small>
              ) : (
                <button
                  className="link"
                  type="button"
                  onClick={() => explain(true)}
                >
                  Forgot password?
                </button>
              )}
              <button className="primary" disabled={busy} aria-busy={busy}>
                {busy
                  ? "Please wait…"
                  : setup
                    ? "Create and sign in"
                    : "Sign In"}
              </button>
              {canSetup ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    toggle(!setup);
                    showIssues({});
                    set(false);
                    explain(false);
                  }}
                >
                  {setup ? "Back to sign in" : "Create instructor account"}
                </button>
              ) : null}
            </form>
            {help && (
              <Dialog title="Password help" close={() => explain(false)}>
                <div className="confirmContent">
                  <p>
                    Contact your school administrator to reset your instructor
                    password.
                  </p>
                  <div className="confirmActions">
                    <button
                      type="button"
                      className="primary"
                      onClick={() => explain(false)}
                    >
                      OK
                    </button>
                  </div>
                </div>
              </Dialog>
            )}
          </article>
        </div>
      </div>
      <section className="welcomeFeatures" aria-labelledby="features-heading">
        <div className="featuresIntro">
          <p>Learning, connected</p>
          <h2 id="features-heading">
            Everything your classroom needs to grow.
          </h2>
          <p>
            Bring teaching, student progress, and classroom recognition into one
            thoughtful experience.
          </p>
        </div>
        <div className="featureGrid">
          <article className="featureCard">
            <Art name="Lessons" />
            <h3>Learning resources in one place</h3>
            <p>
              Keep lessons organized and make classroom materials easier to
              find.
            </p>
          </article>
          <article className="featureCard">
            <Art name="Assessments" />
            <h3>Progress you can understand</h3>
            <p>
              Create assessments, review student work, and follow learning
              progress.
            </p>
          </article>
          <article className="featureCard">
            <Art name="Rewards" />
            <h3>Celebrate meaningful effort</h3>
            <p>
              Recognize participation and encourage positive classroom routines.
            </p>
          </article>
        </div>
        <div className="mobilePromo">
          <ProductShowcase mode="assessment" />
          <div>
            <p>AcadQuest on mobile</p>
            <h2>Stay close to class, wherever learning happens.</h2>
            <p>
              Students can answer questions, see when their work is saved, and
              review answers before submitting an assessment.
            </p>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
