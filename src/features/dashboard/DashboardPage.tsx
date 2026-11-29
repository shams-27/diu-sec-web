import { useEffect, useState } from "react";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { WingDistributionChart } from "./WingDistributionChart";

type DashboardState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.DashboardDto }
  | { kind: "error"; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not load the dashboard";
}

export function DashboardCards({ cards }: { cards: readonly dto.DashboardCardDto[] }) {
  return (
    <dl className="stagger-in grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="card-lift border-2 border-foreground bg-card p-5">
          <dt className="font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">{card.label}</dt>
          <dd className="stat-value mt-3">{card.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A-01: four API cards plus a CSS-only wing distribution chart. */
export function DashboardPage() {
  const [state, setState] = useState<DashboardState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.DashboardDto>("/api/admin/dashboard")
      .then((data) => {
        if (active) setState({ kind: "ready", data });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-01</p>
        <h1 className="section-title mt-2">Dashboard</h1>
        <p className="lead-text mt-3">Club-wide activity at a glance.</p>
      </header>

      {state.kind === "loading" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading dashboard…</span>
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="h-28 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "error" ? (
        <div className="border-2 border-destructive bg-card p-6" role="alert">
          <p className="font-semibold text-destructive">Could not load the dashboard: {state.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
          >
            Retry
          </button>
        </div>
      ) : null}

      {state.kind === "ready" ? (
        <div className="space-y-8">
          <DashboardCards cards={state.data.cards} />
          <section className="border-2 border-foreground bg-card p-5 sm:p-6" aria-labelledby="wing-distribution-title">
            <h2 id="wing-distribution-title" className="font-heading text-2xl tracking-wide">
              Wing distribution
            </h2>
            <div className="mt-5">
              <WingDistributionChart entries={state.data.chart} />
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
