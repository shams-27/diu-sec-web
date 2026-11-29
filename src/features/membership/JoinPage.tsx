import { useEffect, useState } from "react";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { MembershipForm } from "./MembershipForm";

type WingsState =
  | { kind: "loading" }
  | { kind: "ready"; wings: dto.WingOptionDto[] }
  | { kind: "error"; message: string };

export function JoinPage() {
  const [state, setState] = useState<WingsState>({ kind: "loading" });

  useEffect(() => {
    let mounted = true;
    apiGet<{ wings: dto.WingOptionDto[] }>("/api/wings")
      .then((data) => {
        if (mounted) setState({ kind: "ready", wings: data.wings });
      })
      .catch((caught: unknown) => {
        if (mounted) {
          setState({ kind: "error", message: caught instanceof Error ? caught.message : "Unknown error" });
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="hero-surface border-2 border-foreground p-6 sm:p-10">
      <p className="eyebrow font-mono text-xs uppercase tracking-widest">Membership application</p>
      <h1 className="page-title mt-2">Join DIU SEC</h1>
      <p className="lead-text mt-4">Apply with your DIU SWE student ID and get an instant digital membership card.</p>
      {state.kind === "loading" && <p role="status" className="mt-6">Loading membership form…</p>}
      {state.kind === "error" && (
        <p role="alert" className="mt-6 text-destructive">Could not load wings: {state.message}. Refresh to try again.</p>
      )}
      {state.kind === "ready" && (
        <>
          {state.wings.length === 0 && (
            <p className="mt-6">No wings are available yet; you can still apply without a preference.</p>
          )}
          <MembershipForm wings={state.wings} />
        </>
      )}
    </section>
  );
}
