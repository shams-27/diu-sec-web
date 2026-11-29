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
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Membership</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide sm:text-5xl">Join the club</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Apply with your DIU SWE student ID and institutional email. Your digital member ID card is ready
          straight away and becomes active after approval.
        </p>
      </div>

      {state.kind === "loading" ? (
        <p role="status" className="border-2 border-border bg-muted p-6">
          Loading membership form…
        </p>
      ) : null}
      {state.kind === "error" ? (
        <p role="alert" className="border-2 border-destructive bg-card p-4 text-destructive">
          Could not load wings: {state.message}. Refresh to try again.
        </p>
      ) : null}
      {state.kind === "ready" ? (
        <>
          {state.wings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Wing preferences are not available yet — you can still apply without one.
            </p>
          ) : null}
          <MembershipForm wings={state.wings} />
        </>
      ) : null}
    </div>
  );
}
