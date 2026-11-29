import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { eventsMessageFor, EventsErrorView, EventsLoadingView } from "./EventsPage";

type AdminEventsState =
  | { kind: "loading" }
  | { kind: "ready"; events: dto.EventDto[]; wings: dto.WingOptionDto[] }
  | { kind: "error"; message: string };

type EventDecision = "PUBLISH" | "ARCHIVE" | "UNARCHIVE";

const DECISIONS: readonly { decision: EventDecision; label: string }[] = [
  { decision: "PUBLISH", label: "Publish" },
  { decision: "ARCHIVE", label: "Archive" },
  { decision: "UNARCHIVE", label: "Back to draft" },
];

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Presentation only: the API re-checks the event's wing before every write. */
export function canWriteEvent(user: SessionUser | null, event: dto.EventDto): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY") return true;
  return user.role === "WING_LEAD" && event.wingId === user.wingId;
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

/** A-05 editor: native form values round-trip as UTC datetime-local strings. */
export function AdminEventForm({
  event,
  wings,
  canWrite = true,
  busy = false,
  actionError,
  onSubmit,
}: {
  event: dto.EventDto | null;
  wings: readonly dto.WingOptionDto[];
  canWrite?: boolean;
  busy?: boolean;
  actionError?: string | null;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) {
    return (
      <p className="border-2 border-border bg-muted p-4 font-mono text-xs uppercase tracking-wide" role="status">
        Read only
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <label className="text-xs font-medium">
        Title <input name="title" required minLength={3} defaultValue={event?.title ?? ""} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Type
        <select name="type" defaultValue={event?.type ?? "WORKSHOP"} className={inputClass}>
          <option value="HACKATHON">Hackathon</option>
          <option value="WORKSHOP">Workshop</option>
          <option value="COURSE">Course</option>
        </select>
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Description <textarea name="description" required rows={2} defaultValue={event?.description ?? ""} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Starts at (UTC)
        <input name="startsAt" type="datetime-local" required defaultValue={event?.startsAt.slice(0, 16) ?? ""} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Ends at (UTC)
        <input name="endsAt" type="datetime-local" defaultValue={event?.endsAt?.slice(0, 16) ?? ""} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Capacity <input name="capacity" type="number" min={0} defaultValue={event?.capacity ?? 30} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Status
        <select name="status" defaultValue={event?.status ?? "DRAFT"} className={inputClass}>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </label>
      {event?.wingId ? <input type="hidden" name="wingId" value={event.wingId} /> : null}
      {!event || !event.wingId ? (
        <label className="text-xs font-medium">
          Wing
          <select name="wingId" defaultValue={event?.wingId ?? ""} className={inputClass}>
            <option value="">No wing</option>
            {wings.map((wing) => (
              <option key={wing.id} value={wing.id}>{wing.name}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="text-xs font-medium sm:col-span-2">
        Syllabus (JSON object)
        <textarea
          name="syllabus"
          rows={3}
          defaultValue={event?.syllabus ? JSON.stringify(event.syllabus) : '{"schedule":[]}'}
          className={inputClass}
        />
      </label>
      {actionError ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:col-span-2"
      >
        {busy ? "Saving…" : event ? "Save event" : "Create event"}
      </button>
    </form>
  );
}

export function AdminEventsView({
  events,
  user,
  busy = false,
  onEdit,
  onDecision,
  renderEditor,
}: {
  events: readonly dto.EventDto[];
  user: SessionUser | null;
  busy?: boolean;
  onEdit?: (event: dto.EventDto) => void;
  onDecision?: (event: dto.EventDto, decision: EventDecision) => void;
  renderEditor?: (event: dto.EventDto) => ReactNode;
}) {
  if (events.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No events in your scope yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {events.map((event) => {
        const writable = canWriteEvent(user, event);
        return (
          <section key={event.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap gap-2">
                  <span className="pill">{event.status}</span>
                  <span className="pill">{event.type.replace("_", " ")}</span>
                </div>
                <h2 className="mt-3 font-heading text-2xl tracking-wide">{event.title}</h2>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {new Date(event.startsAt).toLocaleDateString("en-GB", { timeZone: "UTC" })} · {event.seatsTaken}/{event.capacity} seats · {event.seatsTaken} registrations
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={`/admin/events/${event.id}`} className={buttonClass}>Registrations</a>
                <a href={`/admin/events/${event.id}/checkin`} className={buttonClass}>Check-in</a>
              </div>
            </div>

            <details className="mt-4">
              <summary
                onClick={() => onEdit?.(event)}
                className="cursor-pointer text-sm font-semibold text-primary"
              >
                Edit details
              </summary>
              {renderEditor?.(event)}
            </details>

            <div className="mt-4 flex flex-wrap gap-2">
              {DECISIONS.map(({ decision, label }) => (
                <button
                  key={decision}
                  type="button"
                  disabled={!onDecision || busy || !writable}
                  onClick={() => onDecision?.(event, decision)}
                  className={buttonClass}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** A-05: event CRUD, publish/archive decisions and a link to each QR check-in desk. */
export function AdminEventsPage() {
  const { state: session } = useSession();
  const [state, setState] = useState<AdminEventsState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.EventDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    Promise.all([
      apiGet<dto.EventsPageDto>("/api/admin/events"),
      apiGet<{ wings: dto.WingOptionDto[] }>("/api/wings"),
    ])
      .then(([events, wings]) => {
        if (active) setState({ kind: "ready", events: events.events, wings: wings.wings });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: eventsMessageFor(error, "Could not load events") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  const user = session.kind === "ready" ? session.user : null;
  const canCreate =
    session.kind === "ready" &&
    (user?.role === "SUPER_ADMIN" || user?.role === "GENERAL_SECRETARY" || user?.role === "WING_LEAD");
  const wings = state.kind === "ready" ? state.wings : [];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    const values = new FormData(event.currentTarget);
    const id = field(values, "id");
    const wingId = field(values, "wingId") || user?.wingId || "";
    if (user?.role === "WING_LEAD" && wingId !== user.wingId) {
      setActionError("Wing leads can only edit events in their own wing.");
      return;
    }

    let syllabus: Record<string, unknown> | undefined;
    const syllabusText = field(values, "syllabus");
    if (syllabusText) {
      try {
        const parsed: unknown = JSON.parse(syllabusText);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not an object");
        syllabus = parsed as Record<string, unknown>;
      } catch {
        setActionError("Syllabus must be a JSON object.");
        return;
      }
    }

    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/events", {
        ...(id ? { id } : {}),
        type: field(values, "type"),
        title: field(values, "title"),
        description: field(values, "description"),
        startsAt: field(values, "startsAt"),
        endsAt: field(values, "endsAt"),
        capacity: Number(field(values, "capacity")),
        status: field(values, "status"),
        wingId,
        syllabus,
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(eventsMessageFor(error, "Could not save the event"));
    } finally {
      setBusy(false);
    }
  }

  async function decide(event: dto.EventDto, decision: EventDecision) {
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/events/${encodeURIComponent(event.id)}`, { decision });
      reload();
    } catch (error) {
      setActionError(eventsMessageFor(error, "Could not update the event"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-05</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Events, courses & attendance</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Publish events, watch seats fill and check attendees in with a QR scan.
        </p>
      </div>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{actionError}</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-heading text-2xl tracking-wide">Create an event</h2>
        <AdminEventForm
          event={null}
          wings={wings}
          canWrite={canCreate}
          busy={busy}
          actionError={actionError}
          onSubmit={(formEvent) => void save(formEvent)}
        />
      </section>

      {state.kind === "loading" ? <EventsLoadingView /> : null}
      {state.kind === "error" ? <EventsErrorView message={state.message} onRetry={reload} /> : null}
      {state.kind === "ready" ? (
        <AdminEventsView
          events={state.events}
          user={user}
          busy={busy}
          onEdit={setSelected}
          onDecision={(event, decision) => void decide(event, decision)}
          renderEditor={(event) => (
            <AdminEventForm
              event={selected?.id === event.id ? selected : event}
              wings={wings}
              canWrite={canWriteEvent(user, event)}
              busy={busy}
              actionError={actionError}
              onSubmit={(formEvent) => void save(formEvent)}
            />
          )}
        />
      ) : null}
    </div>
  );
}
