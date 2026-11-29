import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type FaqState =
  | { kind: "loading" }
  | { kind: "ready"; faqs: dto.FaqDto[] }
  | { kind: "error"; message: string };

export function faqMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** The API does not sort FAQs; reference pages use the stored display order. */
export function FaqList({ faqs }: { faqs: readonly dto.FaqDto[] }) {
  const ordered = [...faqs].sort(
    (a, b) => a.order - b.order || a.question.localeCompare(b.question, "en", { ignorePunctuation: true }),
  );

  if (ordered.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No questions have been posted yet. Check back soon.
      </p>
    );
  }

  return (
    <div className="stagger-in space-y-4">
      {ordered.map((faq) => (
        <details key={faq.id} className="card-lift rounded-xl border border-border bg-card p-5 shadow-sm">
          <summary className="cursor-pointer rounded-md font-heading text-xl leading-tight tracking-wide marker:text-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {faq.question}
          </summary>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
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
    <div className="space-y-10">
      <PageHero
        eyebrow="Good to know"
        title="Frequently asked questions"
        description="Membership eligibility, where we meet and what to expect — answered before you ask."
      />

      <section aria-labelledby="faq-heading" className="space-y-5">
        <SectionTitle id="faq-heading">Questions & answers</SectionTitle>
        {state.kind === "loading" ? <FaqLoadingView /> : null}
        {state.kind === "error" ? (
          <FaqErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? <FaqList faqs={state.faqs} /> : null}
      </section>
    </div>
  );
}
