import { SPONSOR_KINDS } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

type PartnersState =
  | { kind: "loading" }
  | { kind: "ready"; sponsors: dto.SponsorDto[] }
  | { kind: "error"; message: string };

const kindLabels: Record<(typeof SPONSOR_KINDS)[number], string> = {
  PARTNER: "Industry partners",
  SPONSOR: "Sponsors",
  FACULTY_ADVISOR: "Faculty advisors",
};

export function partnersMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** The API returns sponsors in display order; grouping keeps that order inside each kind. */
export function SponsorList({ sponsors }: { sponsors: readonly dto.SponsorDto[] }) {
  if (sponsors.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No partners or sponsors have been announced yet. Check back soon.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {SPONSOR_KINDS.map((kind) => {
        const group = sponsors.filter((sponsor) => sponsor.kind === kind);
        if (group.length === 0) return null;
        const headingId = `sponsors-${kind.toLowerCase()}`;
        return (
          <section key={kind} aria-labelledby={headingId} className="space-y-5">
            <SectionTitle id={headingId}>{kindLabels[kind]}</SectionTitle>
            <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((sponsor) => (
                <li key={sponsor.id} className="card-lift rounded-2xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex items-start gap-4">
                    {sponsor.logoUrl ? (
                      <img src={sponsor.logoUrl} alt="" className="size-16 shrink-0 rounded-xl border border-border object-contain p-1" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted font-heading text-2xl text-primary"
                      >
                        {sponsor.name.slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-heading text-xl leading-tight tracking-wide">{sponsor.name}</h3>
                      {sponsor.tier ? <p className="mt-1 text-sm font-semibold text-primary">{sponsor.tier}</p> : null}
                    </div>
                  </div>
                  {sponsor.bio ? (
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{sponsor.bio}</p>
                  ) : null}
                  {sponsor.websiteUrl ? (
                    <a
                      href={sponsor.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex max-w-full items-start gap-2 rounded-md text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ExternalLink aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span className="break-all">{sponsor.websiteUrl}</span>
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function PartnersLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading partners…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function PartnersErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the partners: {message}</p>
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

/** Module 12: industry partners, sponsors and faculty advisors grouped by kind. */
export function PartnersPage() {
  const [state, setState] = useState<PartnersState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.SponsorPageDto>("/api/partners")
      .then((data) => {
        if (active) setState({ kind: "ready", sponsors: data.sponsors });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: partnersMessageFor(error, "Could not load partners") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="space-y-10">
      <PageHero
        eyebrow="Our community"
        title="Partners & sponsors"
        description="The organisations and Department of SWE faculty who back our events, projects and members."
      />

      {state.kind === "loading" ? <PartnersLoadingView /> : null}
      {state.kind === "error" ? (
        <PartnersErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <SponsorList sponsors={state.sponsors} /> : null}
    </div>
  );
}
