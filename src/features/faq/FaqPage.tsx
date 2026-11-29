import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type FaqState =
  | { kind: "loading" }
  | { kind: "ready"; faqs: dto.FaqDto[] }
  | { kind: "error"; message: string };

export function faqMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** The API returns FAQs in display order; disclosures preserve it. */
export function FaqList({ faqs }: { faqs: readonly dto.FaqDto[] }) {
  if (faqs.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No FAQs have been published yet.
      </p>
    );
  }

  return (
    <div className="stagger-in space-y-3">
      {faqs.map((faq) => (
        <details key={faq.id} className="border-2 border-foreground bg-card p-5">
          <summary className="cursor-pointer font-heading text-xl tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {faq.question}
          </summary>
          <p className="mt-3 whitespace-pre-line text-sm">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function FaqLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading FAQs…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function FaqErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the FAQs: {message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

/** Module 14: answers to membership, lab and activity questions from the public API. */
export function FaqPage() {
  const [state, setState] = useState<FaqState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.FaqPageDto>("/api/faq")
      .then((data) => {
        if (active) setState({ kind: "ready", faqs: data.faqs });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: faqMessageFor(error, "Could not load FAQs") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">14 · FAQ</p>
        <h1 className="page-title mt-2">Frequently asked questions</h1>
        <p className="lead-text mt-4">Everything you need to know about joining and taking part in DIU SEC.</p>
      </header>

      {state.kind === "loading" ? <FaqLoadingView /> : null}
      {state.kind === "error" ? (
        <FaqErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <FaqList faqs={state.faqs} /> : null}
    </section>
  );
}
