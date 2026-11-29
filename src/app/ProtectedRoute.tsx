import type { ReactNode } from "react";
import { useSession } from "../shared/auth/use-session";

/** Admin gate: loading first, then a DIU sign-in prompt when there is no assigned role. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { state } = useSession();

  if (state.kind === "loading") {
    return (
      <section className="mx-auto max-w-3xl px-6 py-16" aria-live="polite">
        <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground">Loading…</p>
      </section>
    );
  }

  const authorized = state.kind === "ready" && Boolean(state.user?.role);
  if (!authorized) {
    return (
      <section className="mx-auto max-w-3xl border-2 border-foreground bg-card p-6 px-6 py-16 sm:p-10" aria-live="polite">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">Admin</p>
        <h1 className="section-title mt-2">Admin access</h1>
        <p className="lead-text mt-4">
          Requires a <span className="font-semibold">@diu.edu.bd</span> Google account with an assigned role.
        </p>
        {state.kind === "error" ? (
          <p className="mt-4 text-sm text-destructive" role="alert">
            Could not verify your session: {state.message}
          </p>
        ) : null}
        <a
          href="/api/auth/google"
          className="mt-6 inline-flex items-center border-2 border-foreground bg-primary px-5 py-3 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Sign in with your DIU account
        </a>
      </section>
    );
  }

  return <>{children}</>;
}
