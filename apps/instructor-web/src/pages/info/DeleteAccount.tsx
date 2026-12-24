import { useState } from "react";
import {
  deletionResult,
  instructorDeletion,
  studentDeletion,
} from "../../../../../packages/shared/privacy";
import { confirmAction } from "../../components/Controls";
import { api } from "../../services/api";

export function DeleteAccount() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [token] = useState(() => location.hash.slice(1));
  if (result) return <p role="status">{result}</p>;
  if (token)
    return (
      <section className="panel">
        <p>Review this account deletion request. Opening this page has not deleted your account.</p>
        {error && <p role="alert">{error}</p>}
        <button
          className="destructive"
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              const { pending } = await api.call(
                "account/confirm-deletion",
                { token },
                false,
              );
              history.replaceState(null, "", location.pathname);
              setResult(deletionResult(pending));
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Confirming…" : "Confirm deletion"}
        </button>
      </section>
    );
  return (
    <>
      <p>{studentDeletion}</p>
      <p>{instructorDeletion}</p>
      <p>
        Legacy files are queued for removal. Backups expire on your school’s
        backup schedule. See the <a href="/privacy">privacy policy</a> for
        details.
      </p>
      <form
        className="panel"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          const email = String(data.get("email")).trim().toLowerCase();
          setBusy(true);
          setError("");
          try {
            if (
              !(await confirmAction(
                "Delete your AcadQuest account?",
                "Confirm deletion",
                "This will sign you out on every device.",
                true,
              ))
            )
              return;
            await api.call("account/delete-by-email", {
              email,
              password: data.get("password"),
              confirm: true,
            });
            form.reset();
            setResult("Check your email and follow the confirmation link to continue.");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            disabled={busy}
          />
        </label>
        <label>
          Current password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={busy}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="formActions">
          <a href="/privacy">Cancel</a>
          <button className="destructive" disabled={busy}>
            {busy ? "Please wait…" : "Delete account"}
          </button>
        </div>
      </form>
      <p>
        Can’t sign in? Contact your school administrator for help verifying your
        identity.
      </p>
    </>
  );
}
