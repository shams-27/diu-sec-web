import { useState } from "react";
import { Link } from "react-router-dom";
import { apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";

/** Public-shell auth link; `Admin` only when signed in with an assigned role. */
export function AuthButtons() {
  const { state } = useSession();
  if (state.kind !== "ready" || !state.user?.role) return null;
  return (
    <Link to="/admin" className="font-mono text-sm font-semibold uppercase tracking-wide text-primary hover:underline">
      Admin
    </Link>
  );
}

/** Admin-shell sign out: POST /api/auth/logout, then refresh the session. */
export function SignOutButton() {
  const { refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignOut() {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/auth/logout", {});
    } catch {
      // The cookie is HttpOnly; a failed POST cannot clear it client-side.
      setError("Could not sign out. Please try again.");
      setBusy(false);
      return;
    }
    await refresh();
    // Re-render every session consumer (e.g. ProtectedRoute) against the cleared cookie.
    window.location.reload();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { void onSignOut(); }}
        disabled={busy}
        className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-foreground hover:bg-muted disabled:opacity-60"
      >
        Sign out
      </button>
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    </>
  );
}
