import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { apiGet, apiPost } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { eventsMessageFor } from "./EventsPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; event: dto.EventDto }
  | { kind: "error"; message: string };

function prettySyllabus(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function dateTime(value: string): string {
  return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
}

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Native dialog keeps focus trapping and Escape dismissal without a UI dependency. */
function SyllabusDialog({ syllabus }: { syllabus: string }) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        View syllabus
      </button>
      <dialog
        ref={dialog}
        aria-label="Event syllabus"
        className="w-[min(92vw,640px)] rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/40"
      >
        <h2 className="font-heading text-2xl tracking-wide">Syllabus</h2>
        <pre className="mt-4 max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm">
          {syllabus}
        </pre>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Close
        </button>
      </dialog>
    </>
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
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
      <input type="hidden" name="eventId" value={event.id} />
      <h2 className="font-heading text-2xl tracking-wide">Reserve your seat</h2>
      <label className="block text-xs font-medium">
        Full name
        <input
          name="name"
          required
          minLength={2}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <label className="block text-xs font-medium">
        Email
        <input
          name="email"
          type="email"
          required
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
      >
        {busy ? "Reserving…" : "Reserve seat"}
      </button>
      {result ? (
        <div className="text-center">
          <p className="text-sm font-semibold text-primary">Seat reserved</p>
          <img
            src={result.qrDataUrl}
            alt="QR code for event check-in"
            className="mx-auto mt-4 size-48 rounded-xl border border-border bg-white p-2"
          />
          <p className="mt-4 break-all font-mono text-xs text-muted-foreground">{result.registration.qrToken}</p>
          <p className="mt-2 text-sm text-muted-foreground">Show this QR code at the check-in desk.</p>
        </div>
      ) : null}
    </form>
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
  const syllabus = prettySyllabus(event.syllabus);
  const full = event.capacity === 0 || event.seatsTaken >= event.capacity;
  const past = new Date(event.startsAt).getTime() < Date.now();

  return (
    <div className="space-y-8">
      <PageHero
        eyebrow={`${event.type.replace("_", " ")}${event.wingName ? ` · ${event.wingName}` : ""}`}
        title={event.title}
        description={event.description}
      >
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-medium text-primary tabular-nums">
            {dateTime(event.startsAt)}
            {event.endsAt ? ` → ${shortDate(event.endsAt)}` : ""}
          </p>
          {syllabus ? <SyllabusDialog syllabus={syllabus} /> : null}
        </div>
      </PageHero>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="space-y-5">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-2xl tracking-wide">About this event</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{event.description}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-2xl tracking-wide">Seats</h2>
            <p className="mt-2 font-heading text-4xl tabular-nums text-primary">
              {event.seatsTaken}<span className="text-xl text-muted-foreground"> / {event.capacity}</span>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {full ? "All seats are taken." : `${Math.max(0, event.capacity - event.seatsTaken)} seats available.`}
            </p>
          </div>
          <a
            href="/events"
            className="inline-block rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ← All events
          </a>
        </section>

        <aside aria-label="Registration">
          {past || full ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
              {past ? "This event has ended. Registrations are closed." : "Registration is closed — all seats are taken."}
            </div>
          ) : (
            <RegistrationForm event={event} result={result} error={error} busy={busy} onSubmit={onSubmit} />
          )}
        </aside>
      </div>
    </div>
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
    <div className="space-y-8">
      {state.kind === "loading" ? <EventDetailLoadingView /> : null}
      {state.kind === "error" ? (
        <EventDetailErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <EventDetailView event={state.event} result={result} error={error} busy={busy} onSubmit={(formEvent) => void reserve(formEvent)} />
      ) : null}
    </div>
  );
}
