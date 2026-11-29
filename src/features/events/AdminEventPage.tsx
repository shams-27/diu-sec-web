import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { eventsMessageFor, EventsErrorView, EventsLoadingView } from "./EventsPage";

type AdminEventState =
  | { kind: "loading" }
  | { kind: "ready"; event: dto.EventDto; registrations: dto.RegistrationDto[] }
  | { kind: "error"; message: string };

/** A-05 registration desk: the same data the reference page renders, read through the API. */
export function AdminEventView({
  event,
  registrations,
}: {
  event: dto.EventDto;
  registrations: readonly dto.RegistrationDto[];
}) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          A-05 · {event.type.replace("_", " ")}
        </p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">{event.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {event.wingName ?? "Club-wide"} · {event.seatsTaken}/{event.capacity} seats · {registrations.length} registrations
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href="/admin/events"
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ← Events
          </a>
          <a
            href={`/admin/events/${event.id}/checkin`}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Open check-in scanner
          </a>
        </div>
      </div>

      {registrations.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nobody has registered yet.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide">
              <tr>
                <th scope="col" className="px-3 py-2">Name</th>
                <th scope="col" className="px-3 py-2">Email</th>
                <th scope="col" className="px-3 py-2">QR token</th>
                <th scope="col" className="px-3 py-2">Status</th>
                <th scope="col" className="px-3 py-2">Checked in</th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((registration) => (
                <tr key={registration.id} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{registration.name}</td>
                  <td className="px-3 py-2">{registration.email}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{registration.qrToken}</td>
                  <td className="px-3 py-2"><span className="pill">{registration.status}</span></td>
                  <td className="px-3 py-2 tabular-nums text-muted-foreground">
                    {registration.checkedInAt
                      ? new Date(registration.checkedInAt).toLocaleString("en-GB", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "UTC",
                        })
                      : "Not checked in"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminEventPage() {
  const { id = "" } = useParams();
  const [state, setState] = useState<AdminEventState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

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
        if (active) setState({ kind: "error", message: eventsMessageFor(cause, "Could not load the event") });
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  if (state.kind === "loading") return <EventsLoadingView />;
  if (state.kind === "error") {
    return <EventsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />;
  }
  return <AdminEventView event={state.event} registrations={state.registrations} />;
}
