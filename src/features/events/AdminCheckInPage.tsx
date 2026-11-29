import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { apiGet, apiPost } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { eventsMessageFor } from "./EventsPage";
import { QrScanner } from "./QrScanner";

type CheckInState =
  | { kind: "loading" }
  | { kind: "ready"; event: dto.EventDto; registrations: dto.RegistrationDto[] }
  | { kind: "error"; message: string };

export function submitCheckIn(eventId: string, qrToken: string): Promise<{ checkedIn: string }> {
  return apiPost(`/api/admin/events/${encodeURIComponent(eventId)}/checkin`, { eventId, qrToken });
}

export function CheckInView({
  event,
  registrations = [],
  token = "",
  result,
  error,
  scannerError,
  busy = false,
  scanner,
  onTokenChange,
  onSubmit,
}: {
  event: dto.EventDto;
  registrations?: readonly dto.RegistrationDto[];
  token?: string;
  result?: string | null;
  error?: string | null;
  scannerError?: string | null;
  busy?: boolean;
  scanner?: ReactNode;
  onTokenChange?: (token: string) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <article className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <a href="/admin/events" className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
          ← All events
        </a>
        <h1 className="section-title mt-3">Check in — {event.title}</h1>
        <p className="lead-text mt-3">Scan a registration QR or type its token below.</p>
      </header>

      {scanner}
      {scannerError ? (
        <p className="border-2 border-foreground bg-muted p-3 font-mono text-xs uppercase tracking-wide" role="status">
          {scannerError}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5">
        <h2 className="font-heading text-2xl tracking-wide">Manual check-in</h2>
        <label className="block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          QR token
          <input
            name="qrToken"
            required
            minLength={4}
            maxLength={200}
            value={token}
            onChange={(change) => onTokenChange?.(change.target.value)}
            className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50"
        >
          {busy ? "Checking in…" : "Check in"}
        </button>
        {error ? (
          <p className="border-2 border-destructive p-3 font-semibold text-destructive" role="alert">{error}</p>
        ) : null}
        {result ? (
          <p className="border-2 border-foreground bg-background p-3 font-semibold" role="status">Checked in: {result}</p>
        ) : null}
      </form>

      <section className="space-y-3" aria-labelledby="checkin-registrations-title">
        <h2 id="checkin-registrations-title" className="font-heading text-2xl tracking-wide">
          Registrations
        </h2>
        {registrations.length === 0 ? (
          <p className="border-2 border-border bg-muted p-6" role="status">No registrations for this event yet.</p>
        ) : (
          <ul className="stagger-in space-y-3">
            {registrations.map((registration) => (
              <li key={registration.id} className="flex flex-wrap items-center gap-3 border-2 border-foreground bg-card p-4">
                <div className="min-w-48 flex-1">
                  <p className="font-semibold">{registration.name}</p>
                  <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{registration.email}</p>
                </div>
                <span className="font-mono text-xs">{registration.qrToken}</span>
                <span className="pill">
                  {registration.checkedInAt ? `Checked in ${registration.checkedInAt.slice(0, 16).replace("T", " ")}` : "Not checked in"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

export function AdminCheckInLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading check-in desk…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function AdminCheckInErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the check-in desk: {message}</p>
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

/** A-05: camera scan and manual token entry both post the same check-in contract. */
export function AdminCheckInPage() {
  const { id = "" } = useParams();
  const [state, setState] = useState<CheckInState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState("");
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) {
      setState({ kind: "error", message: "Event not found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    Promise.all([
      apiGet<dto.EventDto>(`/api/admin/events/${encodeURIComponent(id)}`),
      apiGet<{ registrations: dto.RegistrationDto[] }>(`/api/admin/events/${encodeURIComponent(id)}/registrations`),
    ])
      .then(([event, registrations]) => {
        if (active) setState({ kind: "ready", event, registrations: registrations.registrations });
      })
      .catch((cause: unknown) => {
        if (active) setState({ kind: "error", message: eventsMessageFor(cause, "Could not load the check-in desk") });
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function checkIn(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (state.kind !== "ready" || busy) return;
    const code = token.trim();
    if (!code) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const checked = await submitCheckIn(state.event.id, code);
      setResult(checked.checkedIn);
      setToken("");
      setState({
        kind: "ready",
        event: state.event,
        registrations: state.registrations.map((registration) =>
          registration.qrToken === code ? { ...registration, checkedInAt: new Date().toISOString() } : registration,
        ),
      });
    } catch (cause) {
      setError(eventsMessageFor(cause, "Could not check in"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      {state.kind === "loading" ? <AdminCheckInLoadingView /> : null}
      {state.kind === "error" ? (
        <AdminCheckInErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <CheckInView
          event={state.event}
          registrations={state.registrations}
          token={token}
          result={result}
          error={error}
          scannerError={scannerError}
          busy={busy}
          scanner={
            <QrScanner
              onScan={(value) => {
                setToken(value);
                setScannerError(null);
              }}
              onError={setScannerError}
            />
          }
          onTokenChange={(value) => {
            setToken(value);
            setScannerError(null);
          }}
          onSubmit={(formEvent) => void checkIn(formEvent)}
        />
      ) : null}
    </section>
  );
}
