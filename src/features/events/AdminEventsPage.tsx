import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { eventsMessageFor, EventsErrorView, EventsLoadingView, SeatCounter } from "./EventsPage";

type AdminEventsState =
  | { kind: "loading" }
  | { kind: "ready"; events: dto.EventDto[]; wings: dto.WingOptionDto[] }
  | { kind: "error"; message: string };

type EventDecision = "PUBLISH" | "ARCHIVE" | "UNARCHIVE";

const DECISIONS: readonly { decision: EventDecision; label: string }[] = [
  { decision: "PUBLISH", label: "Publish" },
  { decision: "ARCHIVE", label: "Archive" },
  { decision: "UNARCHIVE", label: "Unarchive" },
];

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Event editor">
      <h2 className="font-heading text-2xl tracking-wide">{event ? "Edit event" : "Add event"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Type
          <select name="type" defaultValue={event?.type ?? "WORKSHOP"} className={fieldClass}>
            <option value="HACKATHON">Hackathon</option>
            <option value="WORKSHOP">Workshop</option>
            <option value="COURSE">Course</option>
          </select>
        </label>
        <label className={labelClass}>
          Status
          <select name="status" defaultValue={event?.status ?? "DRAFT"} className={fieldClass}>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
      </div>
      <label className={labelClass}>
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={event?.title ?? ""} className={fieldClass} />
      </label>
      <label className={labelClass}>
        Description
        <textarea name="description" required minLength={10} maxLength={3000} rows={3} defaultValue={event?.description ?? ""} className={fieldClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Starts at (UTC)
          <input name="startsAt" type="datetime-local" required defaultValue={event?.startsAt.slice(0, 16) ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Ends at (UTC)
          <input name="endsAt" type="datetime-local" defaultValue={event?.endsAt?.slice(0, 16) ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Capacity
          <input name="capacity" type="number" required min={0} max={10000} defaultValue={event?.capacity ?? 30} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Wing
          <select name="wingId" defaultValue={event?.wingId ?? ""} className={fieldClass}>
            <option value="">All wings</option>
            {wings.map((wing) => (
              <option key={wing.id} value={wing.id}>
                {wing.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        Syllabus (JSON object)
        <textarea name="syllabus" rows={4} defaultValue={event?.syllabus ? JSON.stringify(event.syllabus, null, 2) : ""} className={fieldClass} />
      </label>
      {actionError ? (
        <p className="border-2 border-destructive p-3 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : event ? "Save event" : "Add event"}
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
}: {
  events: readonly dto.EventDto[];
  user: SessionUser | null;
  busy?: boolean;
  onEdit?: (event: dto.EventDto) => void;
  onDecision?: (event: dto.EventDto, decision: EventDecision) => void;
}) {
  if (events.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No events have been created yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in space-y-3" aria-label="Managed events">
      {events.map((event) => {
        const writable = canWriteEvent(user, event);
        return (
          <li key={event.id} className="flex flex-wrap items-center gap-4 border-2 border-foreground bg-card p-4">
            <div className="min-w-48 flex-1">
              <p className="font-semibold">{event.title}</p>
              <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                {event.type} · {event.status} · {event.startsAt.slice(0, 10)}
              </p>
            </div>
            <SeatCounter capacity={event.capacity} seatsTaken={event.seatsTaken} />
            {writable ? (
              <div className="flex flex-wrap items-center gap-2">
                <a href={`/admin/events/${event.id}/checkin`} className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
                  Check in
                </a>
                {onEdit ? (
                  <button type="button" onClick={() => onEdit(event)} className={buttonClass}>
                    Edit
                  </button>
                ) : null}
                {DECISIONS.map(({ decision, label }) => (
                  <button
                    key={decision}
                    type="button"
                    disabled={!onDecision || busy}
                    onClick={() => onDecision?.(event, decision)}
                    className="border-2 border-foreground bg-card px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wide"
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <span className="font-mono text-xs text-muted-foreground">Read only</span>
            )}
          </li>
        );
      })}
    </ul>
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

  const canCreate =
    session.kind === "ready" &&
    (session.user?.role === "SUPER_ADMIN" ||
      session.user?.role === "GENERAL_SECRETARY" ||
      session.user?.role === "WING_LEAD");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    const values = new FormData(event.currentTarget);
    const wingId = field(values, "wingId");
    const user = session.kind === "ready" ? session.user : null;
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
        ...(selected?.id ? { id: selected.id } : {}),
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
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-05</p>
        <h1 className="section-title mt-2">Events &amp; attendance</h1>
        <p className="lead-text mt-3">Create events, publish sessions and run QR check-in at the door.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}

      {state.kind === "loading" ? <EventsLoadingView /> : null}
      {state.kind === "error" ? <EventsErrorView message={state.message} onRetry={reload} /> : null}
      {state.kind === "ready" ? (
        <>
          <AdminEventsView
            events={state.events}
            user={session.kind === "ready" ? session.user : null}
            busy={busy}
            onEdit={setSelected}
            onDecision={(event, decision) => void decide(event, decision)}
          />
          <AdminEventForm
            event={selected}
            wings={state.wings}
            canWrite={canCreate && (!selected || canWriteEvent(session.kind === "ready" ? session.user : null, selected))}
            busy={busy}
            onSubmit={(formEvent) => void save(formEvent)}
          />
        </>
      ) : null}
    </section>
  );
}
