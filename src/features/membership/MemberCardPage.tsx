import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { MemberIdCard, type MemberCardData } from "./MemberIdCard";

type CardState =
  | { kind: "loading" }
  | { kind: "ready"; member: MemberCardData }
  | { kind: "error"; message: string };

function cardMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Module 04 detail: the public DTO is authoritative; the signed PDF token stays client-side. */
export function MemberCardPage() {
  const { memberId = "" } = useParams();
  const [state, setState] = useState<CardState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    if (!memberId) {
      setState({ kind: "error", message: "Member not found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    apiGet<dto.MemberCardDto>(`/api/members/public/${encodeURIComponent(memberId)}`)
      .then((member) => {
        if (!active) return;
        const card: MemberCardData = {
          ...member,
          memberId,
          cardToken: sessionStorage.getItem(`diu-sec-card-${memberId}`) ?? "",
        };
        setState({ kind: "ready", member: card });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: cardMessageFor(error, "Could not load the member card") });
      });
    return () => {
      active = false;
    };
  }, [memberId, attempt]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Digital member ID</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide sm:text-5xl">Your club card</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Save this page or download your card. The status always reflects the latest review decision.
        </p>
      </div>

      {state.kind === "loading" ? (
        <p role="status" className="border-2 border-border bg-muted p-6">
          Loading member card…
        </p>
      ) : null}
      {state.kind === "error" ? (
        <div role="alert" className="space-y-3 border-2 border-destructive bg-card p-6">
          <p className="font-semibold text-destructive">Could not load the member card: {state.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
          >
            Retry
          </button>
        </div>
      ) : null}
      {state.kind === "ready" ? <MemberIdCard member={state.member} /> : null}

      <a
        href="/join"
        className="inline-block rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Back to application
      </a>
    </div>
  );
}
