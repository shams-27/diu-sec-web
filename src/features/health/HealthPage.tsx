import { useEffect, useState } from "react";
import { apiGet } from "../../shared/api/client";

type Health = { status: string };
type State =
  | { kind: "loading" }
  | { kind: "ready"; status: string }
  | { kind: "error"; message: string };

export function HealthPage() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let mounted = true;
    apiGet<Health>("/api/health")
      .then((health) => {
        if (mounted) setState({ kind: "ready", status: health.status });
      })
      .catch((error: unknown) => {
        if (mounted) {
          setState({
            kind: "error",
            message: error instanceof Error ? error.message : "Unknown error",
          });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="hero-surface border-2 border-foreground p-6 sm:p-10" aria-live="polite">
      <p className="eyebrow font-mono text-xs uppercase tracking-widest">Connection check</p>
      <h1 className="display-title mt-2 text-3xl sm:text-5xl">DIU SEC</h1>
      {state.kind === "loading" ? (
        <p className="mt-4">Checking API status…</p>
      ) : state.kind === "error" ? (
        <p className="mt-4 text-destructive" role="alert">
          API status unavailable: {state.message}
        </p>
      ) : (
        <p className="mt-4">API status: {state.status}</p>
      )}
    </section>
  );
}
