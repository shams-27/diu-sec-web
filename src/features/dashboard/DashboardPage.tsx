import { useEffect, useState } from "react";
import { apiGet } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { WingDistributionChart } from "./WingDistributionChart";

type DashboardState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.DashboardDto }
  | { kind: "error"; message: string };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not load the dashboard";
}

export function dashboardSubtitle(role: SessionUser["role"]): string {
  return role === "WING_LEAD" ? "Your wing at a glance." : "The club at a glance.";
}

export function DashboardCards({ cards }: { cards: readonly dto.DashboardCardDto[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card, index) => (
        <div
          key={card.label}
          className="group/card flex flex-col gap-4 overflow-hidden bg-card py-4 text-sm text-card-foreground ring-1 ring-foreground/10 rise-in card-lift border-t-2 border-t-primary/70"
          style={{ animationDelay: `${index * 60}ms` }}
        >
          <div className="grid auto-rows-min items-start gap-1 px-4">
            <div className="font-heading text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {card.label}
            </div>
          </div>
          <div className="px-4">
            <p className="stat-value text-primary">{card.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** A-01: four API cards plus the reference Recharts wing distribution. */
export function DashboardPage() {
  const [state, setState] = useState<DashboardState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const { state: session } = useSession();
  const role = session.kind === "ready" ? (session.user?.role ?? null) : null;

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
    <div className="space-y-8">
      <div className="admin-banner rise-in rounded-2xl border border-border p-6 sm:p-8">
        <span className="pill">A-01 · Overview</span>
        <h1 className="mt-4 font-heading text-5xl leading-none tracking-wide sm:text-6xl">Dashboard</h1>
        <p className="mt-3 max-w-xl text-sm text-muted-foreground">{dashboardSubtitle(role)}</p>
      </div>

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
          <section
            aria-labelledby="distribution-heading"
            className="hero-surface rise-in card-lift rounded-2xl border border-border p-5 sm:p-6"
            style={{ animationDelay: "260ms" }}
          >
            <span className="pill">Analytics</span>
            <h2 id="distribution-heading" className="mt-3 font-heading text-3xl tracking-wide">
              Wing-wise member distribution
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Approved members by preferred wing.</p>
            <div className="mt-5">
              <WingDistributionChart data={state.data.chart} />
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
