import { ProfileFields, detailIssue } from "../components/ProfileFields";
import { credentialIssue } from "../../../../packages/shared/recordFields";
import { Dialog } from "../components/Controls";
import { Art } from "../components/Art";
import { ProductShowcase } from "../components/ProductShowcase";
import { downloads } from "../../../../packages/shared/downloads";
import { Footer } from "./Footer";
import React, { useState } from "react";
import { applyAppearance, useDarkMode } from "../theme";
import { Sun, Moon, Users, Mail, LockKeyhole, Eye, EyeOff } from "lucide-react";

const Landing = React.lazy(() => import("./Landing"));

const platforms = downloads(
  import.meta.env.VITE_IOS_DOWNLOAD_URL,
  import.meta.env.VITE_ANDROID_DOWNLOAD_URL,
);
function DownloadButtons() {
  return (
    <div className="appDownloads" role="group" aria-label="Download AcadQuest">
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
  canSetup,
  busy,
  error,
}: {
  brand: React.ReactNode;
  landing: boolean;
  submit: (
    data: { email: string; password: string; name?: string },
    mode: "login" | "register" | "instructor-setup",
  ) => void;
  canSetup: boolean;
  busy: boolean;
  error: React.ReactNode;
}) {
  const dark = useDarkMode();
  const nextTheme = dark ? "light" : "dark";
  const [mode, toggle] = useState<"login" | "register" | "instructor-setup">(
    location.hash === "#register" ? "register" : "login",
  );
  const setup = mode !== "login";
  const instructor = mode === "instructor-setup";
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
  if (landing && location.hash !== "#sign-in")
    return (
      <React.Suspense fallback={<div role="status">Opening AcadQuest…</div>}>
        <Landing downloads={<DownloadButtons />} />
      </React.Suspense>
    );
  return (
    <div className="welcome">
      <div className="publicBar">
        {brand}
        <button
          type="button"
          aria-label={`Switch to ${nextTheme} mode`}
          title={`Switch to ${nextTheme} mode`}
          onClick={() => applyAppearance(nextTheme)}
        >
          {dark ? <Sun size={21} /> : <Moon size={21} />}
        </button>
      </div>
      <div className="showcaseTrack">
        <div className="authViewport">
          <div className="authBackdrop" aria-hidden="true">
            <ProductShowcase mode="login" />
          </div>
          <div className="entry">
            <article id="sign-in">
              <div className="authLabel">
                {setup ? "Registration" : "AcadQuest sign in"}
              </div>
              <h1>
                {instructor
                  ? "Create instructor account"
                  : setup
                    ? "Create student account"
                    : "Welcome back"}
              </h1>
              <p>
                {instructor
                  ? "Set up the first instructor on this computer."
                  : setup
                    ? "We’ll email you a link to finish registration."
                    : "Sign in as a student or instructor."}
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
                    (
                      form.elements.namedItem(first) as HTMLInputElement
                    ).focus();
                    return;
                  }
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
                {setup && <ProfileFields errors={issues} />}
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
                  {busy ? "Please wait…" : setup ? "Create account" : "Sign In"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    toggle(setup ? "login" : "register");
                    showIssues({});
                    set(false);
                    explain(false);
                  }}
                >
                  {setup ? "Back to sign in" : "Create student account"}
                </button>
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
              {help && (
                <Dialog title="Password help" close={() => explain(false)}>
                  <div className="confirmContent">
                    <p>
                      Contact your school administrator to reset your password.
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
        <div className="showcaseTrack">
          <div className="mobilePromo">
            <ProductShowcase mode="assessment" />
            <div>
              <p>AcadQuest on Mobile</p>
              <h2>Stay close to class, wherever learning happens.</h2>
              <p>
                Students can answer questions, see when their work is saved, and
                review answers before submitting an assessment.
              </p>
              <DownloadButtons />
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
