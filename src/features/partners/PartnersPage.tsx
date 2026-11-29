import { SPONSOR_KINDS } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

type PartnersState =
  | { kind: "loading" }
  | { kind: "ready"; sponsors: dto.SponsorDto[] }
  | { kind: "error"; message: string };

export function partnersMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** The API returns sponsors in display order; grouping keeps that order inside each kind. */
export function SponsorList({ sponsors }: { sponsors: readonly dto.SponsorDto[] }) {
  if (sponsors.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No partners or sponsors have been published yet.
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
          <section key={kind} aria-labelledby={headingId} className="space-y-4">
            <h2 id={headingId} className="section-title break-words">
              {kind}
            </h2>
            <ul className="stagger-in grid gap-5 sm:grid-cols-2">
              {group.map((sponsor) => (
                <li key={sponsor.id} className="card-lift space-y-3 border-2 border-foreground bg-card p-5">
                  <div className="flex items-center gap-4">
                    {sponsor.logoUrl ? (
                      <img
                        src={sponsor.logoUrl}
                        alt={`${sponsor.name} logo`}
                        width={64}
                        height={64}
                        className="h-16 w-16 border-2 border-foreground bg-background object-contain"
                      />
                    ) : (
                      <span role="img" aria-label={`${sponsor.name} logo`} className="flex h-16 w-16 items-center justify-center border-2 border-foreground bg-muted font-heading text-3xl">{sponsor.name.charAt(0).toUpperCase()}</span>
                    )}
                    <div>
                      <h3 className="font-heading text-2xl tracking-wide">{sponsor.name}</h3>
                      {sponsor.tier ? <span className="pill">{sponsor.tier}</span> : null}
                    </div>
                  </div>
                  {sponsor.bio ? <p className="text-sm text-muted-foreground">{sponsor.bio}</p> : null}
                  {sponsor.websiteUrl ? (
                    <a href={sponsor.websiteUrl} target="_blank" rel="noreferrer" className="link-underline text-primary">
                      Visit website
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
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">12 · Partners</p>
        <h1 className="page-title mt-2">Partners &amp; sponsors</h1>
        <p className="lead-text mt-4">The industry partners, sponsors and faculty advisors behind the club.</p>
      </header>

      {state.kind === "loading" ? <PartnersLoadingView /> : null}
      {state.kind === "error" ? (
        <PartnersErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <SponsorList sponsors={state.sponsors} /> : null}
    </section>
  );
}
