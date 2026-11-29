import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { apiGet, apiPost } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { eventsMessageFor, SeatCounter } from "./EventsPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; event: dto.EventDto }
  | { kind: "error"; message: string };

function syllabusText(value: unknown): string {
  if (Array.isArray(value)) return value.map(syllabusText).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "");
}

/** Native dialog keeps focus trapping and Escape dismissal without a UI dependency. */
function SyllabusDialog({ syllabus }: { syllabus: Record<string, unknown> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const entries = Object.entries(syllabus);

  return (
    <section className="space-y-3" aria-labelledby="syllabus-button">
      <button
        id="syllabus-button"
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
      >
        Syllabus
      </button>
      <dialog ref={dialog} aria-label="Event syllabus" className="max-w-lg border-2 border-foreground bg-card p-6 text-foreground">
        <h2 className="font-heading text-2xl tracking-wide">Syllabus</h2>
        <dl className="mt-4 space-y-3">
          {entries.map(([key, value]) => (
            <div key={key}>
              <dt className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">{key}</dt>
              <dd className="mt-1">{syllabusText(value)}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-6 border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
        >
          Close
        </button>
      </dialog>
    </section>
  );
}

export function RegistrationForm({
  event,
  result,
  error,
  busy = false,
  onSubmit,
}: {
  event: dto.EventDto;
  result?: dto.RegistrationResultDto | null;
  error?: string | null;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="space-y-4 border-2 border-foreground bg-card p-5" aria-labelledby="registration-title">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="registration-title" className="font-heading text-2xl tracking-wide">
          Reserve a seat
        </h2>
        <SeatCounter capacity={event.capacity} seatsTaken={event.seatsTaken} />
      </div>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <label className="block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Name
          <input name="name" required maxLength={100} className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm" />
        </label>
        <label className="block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          DIU email
          <input name="email" type="email" required maxLength={200} className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm" />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-fit border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50"
        >
          {busy ? "Reserving…" : "Reserve seat"}
        </button>
      </form>
      {error ? (
        <p className="border-2 border-destructive p-3 font-semibold text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="space-y-3 border-2 border-foreground bg-background p-4" role="status">
          <p className="font-semibold">You are registered, {result.registration.name}.</p>
          <a
            href={result.qrDataUrl}
            download={`${result.registration.qrToken}.png`}
            aria-label={`Download registration QR code for ${result.registration.name}`}
            className="inline-block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <img
              src={result.qrDataUrl}
              alt="Registration QR code"
              width={160}
              height={160}
              className="h-40 w-40 border-2 border-foreground bg-card"
            />
          </a>
          <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Token {result.registration.qrToken} — keep this code for check-in.
          </p>
        </div>
      ) : null}
    </section>
  );
}

export function EventDetailView({
  event,
  result,
  error,
  busy = false,
  onSubmit,
}: {
  event: dto.EventDto;
  result?: dto.RegistrationResultDto | null;
  error?: string | null;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <article className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <a href="/events" className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
          ← All events
        </a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="pill">{event.type}</span>
          <span className="pill">{event.status}</span>
        </div>
        <h1 className="page-title mt-3">{event.title}</h1>
        <p className="lead-text mt-4">{event.description}</p>
        <time dateTime={event.startsAt} className="mt-4 block font-mono text-xs uppercase tracking-wide">
          {event.startsAt.slice(0, 16).replace("T", " ")} UTC
          {event.endsAt ? ` – ${event.endsAt.slice(0, 16).replace("T", " ")} UTC` : ""}
        </time>
      </header>

      {event.syllabus ? <SyllabusDialog syllabus={event.syllabus} /> : null}
      <RegistrationForm event={event} result={result} error={error} busy={busy} onSubmit={onSubmit} />
    </article>
  );
}

export function EventDetailLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading event…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function EventDetailErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the event: {message}</p>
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

/** Module 05 detail: published event, on-page syllabus and seat reservation. */
export function EventDetailPage() {
  const { slug = "" } = useParams();
  const [state, setState] = useState<DetailState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<dto.RegistrationResultDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!slug) {
      setState({ kind: "error", message: "Event not found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    apiGet<dto.EventDto>(`/api/events/${encodeURIComponent(slug)}`)
      .then((event) => {
        if (active) setState({ kind: "ready", event });
      })
      .catch((cause: unknown) => {
        if (active) setState({ kind: "error", message: eventsMessageFor(cause, "Could not load the event") });
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  async function reserve(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (state.kind !== "ready" || busy) return;
    const values = new FormData(formEvent.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const created = await apiPost<dto.RegistrationResultDto>(`/api/events/${encodeURIComponent(slug)}/registrations`, {
        eventId: state.event.id,
        name: String(values.get("name") ?? ""),
        email: String(values.get("email") ?? ""),
      });
      setResult(created);
      setState({ kind: "ready", event: { ...state.event, seatsTaken: state.event.seatsTaken + 1 } });
    } catch (cause) {
      setError(eventsMessageFor(cause, "Could not reserve a seat"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      {state.kind === "loading" ? <EventDetailLoadingView /> : null}
      {state.kind === "error" ? (
        <EventDetailErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <EventDetailView event={state.event} result={result} error={error} busy={busy} onSubmit={(formEvent) => void reserve(formEvent)} />
      ) : null}
    </section>
  );
}
