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
  const resolvedToken = token || registrations[0]?.qrToken || "";

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-05 · Attendance</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Check-in: {event.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Scan a QR or paste its token. Double check-ins are blocked.</p>
        <a
          href={`/admin/events/${event.id}`}
          className="mt-4 inline-block rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Registrations
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {scanner ?? <QrScanner onScan={() => {}} />}
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-heading text-2xl tracking-wide">Check in</h2>
          <form onSubmit={onSubmit} className="mt-4 space-y-4">
            <input type="hidden" name="eventId" value={event.id} />
            <label className="block text-xs font-medium">
              QR token
              <input
                name="qrToken"
                required
                minLength={4}
                maxLength={200}
                value={resolvedToken}
                onChange={(change) => onTokenChange?.(change.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              {busy ? "Checking in…" : "Check in"}
            </button>
            {error ? (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {result ? (
              <p role="status" className="rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
                Checked in: {result}
              </p>
            ) : null}
          </form>
          {scannerError ? (
            <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {scannerError}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export function AdminCheckInLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading check-in desk…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse rounded-xl border border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function AdminCheckInErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the check-in desk: {message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
