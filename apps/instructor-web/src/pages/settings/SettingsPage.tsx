import { ProfileFields, detailIssue } from "../../components/ProfileFields";
import type { PersonalDetails } from "../../../../../packages/shared/community";
import React from "react";
import { credentialIssue } from "../../../../../packages/shared/recordFields";
import { api } from "../../services/api";
import { confirmDiscard, Segments } from "../../components/Controls";
export function SettingsPage({
  student = false,
  onSaved,
  account,
  profile,
  setAppearance,
  run,
  collapsed,
  collapse,
  savingNav,
  setModal,
  busy,
  reviewCount,
  dirty,
}: {
  student?: boolean;
  onSaved?: (name: string) => void;
  account: React.ReactNode;
  setAppearance: (value: "system" | "light" | "dark") => void;
  profile: {
    admin?: boolean;
    appearance: "system" | "light" | "dark";
    version?: number;
    name: string;
    email?: string;
  };
  run: (fn: () => Promise<unknown>) => Promise<void>;
  collapsed?: boolean;
  savingNav?: boolean;
  collapse?: (v: boolean) => void;
  setModal: (x: string) => void;
  busy: boolean;
  reviewCount: number;
  dirty: React.MutableRefObject<boolean>;
}) {
  type Details = PersonalDetails & { name: string; version: number };
  const [details, update] = React.useState<Details>();
  const [loadFailed, failed] = React.useState(false);
  const [retry, refresh] = React.useState(0);
  const [errors, show] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (profile.admin) return;
    const controller = new AbortController();
    failed(false);
    void api
      .call("settings", undefined, true, controller.signal)
      .then(update)
      .catch(() => {
        if (!controller.signal.aborted) failed(true);
      });
    return () => controller.abort();
  }, [retry, profile.admin]);
  const [issue, setIssue] = React.useState("");
  const [passwordIssue, setPasswordIssue] = React.useState("");
  const [passwordStatus, setPasswordStatus] = React.useState("");
  const nameDirty = React.useRef(false);
  const passwordDirty = React.useRef(false);
  function accountFields() {
    if (profile.admin) return <p>This account is managed by the server.</p>;
    return (
      <>
        {loadFailed && (
          <button onClick={() => refresh((x) => x + 1)}>
            Retry loading profile
          </button>
        )}
        {details && (
          <form
            key={details.version}
            noValidate
            onChange={() => {
              nameDirty.current = true;
              dirty.current = true;
            }}
            onReset={async (e) => {
              if (nameDirty.current) {
                e.preventDefault();
                const form = e.currentTarget;
                if (!(await confirmDiscard())) return;
                nameDirty.current = false;
                form.reset();
                return;
              }
              setIssue("");
              show({});
              nameDirty.current = false;
              dirty.current = passwordDirty.current;
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem(
                "name",
              ) as HTMLInputElement;
              const problem = credentialIssue("name", input.value);
              setIssue(problem);
              if (problem) {
                input.focus();
                return;
              }
              const data = Object.fromEntries(
                new FormData(e.currentTarget),
              ) as Record<string, string>;
              const problems = Object.fromEntries(
                Object.entries(data).map(([k, v]) => [k, detailIssue(k, v)]),
              );
              show(problems);
              if (Object.values(problems).some(Boolean)) return;
              const name = input.value.trim();
              void run(() =>
                api
                  .call("settings", {
                    ...data,
                    name,
                    version: details.version,
                  })
                  .then(() => {
                    update({
                      ...details,
                      ...data,
                      name,
                      version: details.version + 1,
                    });
                    onSaved?.(name);
                    nameDirty.current = false;
                    dirty.current = passwordDirty.current;
                  }),
              );
            }}
          >
            <label>
              <span>
                Full name <span aria-hidden="true">*</span>
              </span>
              <input
                name="name"
                required
                aria-label="Full name"
                aria-invalid={!!issue}
                aria-describedby={issue ? "name-error" : undefined}
                onBlur={(e) =>
                  setIssue(credentialIssue("name", e.target.value))
                }
                onChange={(e) => {
                  if (issue) setIssue(credentialIssue("name", e.target.value));
                }}
                maxLength={100}
                defaultValue={details.name}
              />
              {issue && (
                <small role="alert" id="name-error">
                  {issue}
                </small>
              )}
            </label>
            {profile.email && (
              <label>
                Email
                <input readOnly value={profile.email} />
              </label>
            )}
            <label>
              Public biography
              <textarea
                name="bio"
                maxLength={1000}
                defaultValue={details.bio}
              />
            </label>
            <ProfileFields values={details} errors={errors} />
            <div className="formActions">
              <button type="reset" className="link" disabled={busy}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        )}
        <section className="settingsSubsection">
          <h2>Change password</h2>
          <p>Verify your current password before choosing a new one.</p>
          <form
            noValidate
            onChange={() => {
              passwordDirty.current = true;
              dirty.current = true;
              setPasswordStatus("");
            }}
            onReset={() => {
              setPasswordIssue("");
              setPasswordStatus("");
              passwordDirty.current = false;
              dirty.current = nameDirty.current;
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget;
              const currentPassword = (
                form.elements.namedItem("currentPassword") as HTMLInputElement
              ).value;
              const newPassword = (
                form.elements.namedItem("newPassword") as HTMLInputElement
              ).value;
              const confirmation = (
                form.elements.namedItem("confirmPassword") as HTMLInputElement
              ).value;
              const problem = !currentPassword
                ? "Enter your current password."
                : credentialIssue("password", newPassword) ||
                  (newPassword === currentPassword
                    ? "Choose a new password different from your current password."
                    : confirmation !== newPassword
                      ? "Passwords do not match."
                      : "");
              setPasswordIssue(problem);
              if (problem) return;
              void run(() =>
                api
                  .call("password", { currentPassword, newPassword })
                  .then(() => {
                    form.reset();
                    setPasswordStatus("Password updated.");
                  }),
              );
            }}
          >
            <label>
              Current password
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                aria-label="Current password"
                maxLength={72}
                required
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
              />
            </label>
            <label>
              New password
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                aria-label="New password"
                minLength={10}
                maxLength={72}
                required
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
              />
            </label>
            <label>
              Confirm new password
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-label="Confirm new password"
                minLength={10}
                maxLength={72}
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
                required
              />
            </label>
            <small>Use at least 10 characters and no more than 72 bytes.</small>
            {passwordIssue && (
              <small role="alert" id="password-error">
                {passwordIssue}
              </small>
            )}
            {passwordStatus && <small role="status">{passwordStatus}</small>}
            <div className="formActions">
              <button type="reset" className="link" disabled={busy}>
                Clear
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
        </section>
      </>
    );
  }
  return (
    <div className="duo">
      <section className="panel settings">
        <h2>Personal information</h2>
        {account}
        {accountFields()}
        {!profile.admin && <a href="/delete-account">Delete account</a>}
      </section>
      <section className="panel">
        <h2>Preferences</h2>
        <h3 className="preferenceHeading">Appearance</h3>
        <Segments
          options={["System", "Light", "Dark"]}
          current={
            profile.appearance === "dark"
              ? "Dark"
              : profile.appearance === "light"
                ? "Light"
                : "System"
          }
          set={(value) => {
            const appearance = value.toLowerCase() as typeof profile.appearance;
            if (busy || profile.appearance === appearance) return;
            if (profile.admin) return setAppearance(appearance);
            void run(async () => {
              await api.call("appearance", { appearance });
              if (student) setAppearance(appearance);
            });
          }}
        />
        {collapse && (
          <button
            className="line"
            disabled={savingNav}
            aria-pressed={collapsed}
            onClick={() => {
              collapse(!collapsed);
            }}
          >
            Compact navigation <b>{collapsed ? "On" : "Off"}</b>
          </button>
        )}
        <button className="line" onClick={() => setModal("Needs review")}>
          {student ? "Alerts" : "Notifications"} <b>{reviewCount}</b>
        </button>
      </section>
    </div>
  );
}
