import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { wingsMessageFor } from "./WingsPage";

type AdminWingsState =
  | { kind: "loading" }
  | { kind: "ready"; wings: dto.WingDetailDto[]; members: dto.EligibleMemberDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const adminWingsMessageFor = wingsMessageFor;

/** Presentation only: the API re-checks the wing id before every write. */
export function canWriteWing(user: SessionUser | null, wingId: string): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY") return true;
  return user.role === "WING_LEAD" && user.wingId === wingId;
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function AdminWingCard({
  wing,
  members,
  canWrite,
  onSaved,
}: {
  wing: dto.WingDetailDto;
  members: readonly dto.EligibleMemberDto[];
  canWrite: boolean;
  onSaved?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const lead = wing.roster.find((member) => member.role === "LEAD");

  async function saveWing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/wings", {
        wingId: wing.id,
        name: field(values, "name"),
        description: field(values, "description"),
        responsibilities: field(values, "responsibilities"),
        syllabusUrl: field(values, "syllabusUrl"),
        leadMemberId: field(values, "leadMemberId"),
      });
      onSaved?.();
    } catch (error) {
      setActionError(adminWingsMessageFor(error, "Could not save the wing"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl tracking-wide">{wing.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {lead ? `Lead · ${lead.name}` : "No lead assigned"} · {wing.roster.length} roster members
          </p>
        </div>
        <span className="pill">/{wing.slug}</span>
      </div>

      {!canWrite ? (
        <p className="mt-3 border-2 border-border bg-muted p-3 font-mono text-xs uppercase tracking-wide" role="status">
          Read only
        </p>
      ) : null}
      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="mt-3 border-2 border-destructive p-3 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Edit wing &amp; assign lead
        </summary>
        <form onSubmit={(event) => void saveWing(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="wingId" value={wing.id} />
          <label className="text-xs font-medium">
            Name <input name="name" defaultValue={wing.name} required className={`mt-1 w-full ${inputClass}`} />
          </label>
          <label className="text-xs font-medium">
            Syllabus URL <input name="syllabusUrl" type="url" defaultValue={wing.syllabusUrl ?? ""} className={`mt-1 w-full ${inputClass}`} />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Description <textarea name="description" defaultValue={wing.description} rows={2} required className={`mt-1 w-full ${inputClass}`} />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Responsibilities (one per line) <textarea name="responsibilities" defaultValue={wing.responsibilities.join("\n")} rows={3} className={`mt-1 w-full ${inputClass}`} />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Wing lead
            <select name="leadMemberId" defaultValue={lead?.memberId ?? ""} className={`mt-1 w-full ${inputClass}`}>
              <option value="">No lead</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}{member.batch ? ` · ${member.batch}` : ""}</option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={!canWrite || busy} className={`w-fit ${buttonClass} sm:col-span-2`}>Save wing</button>
        </form>
      </details>

      <div className="mt-5 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-muted text-xs uppercase tracking-wide">
            <tr>
              <th scope="col" className="px-3 py-2">Member</th>
              <th scope="col" className="px-3 py-2">Role</th>
              <th scope="col" className="px-3 py-2">Update</th>
              <th scope="col" className="px-3 py-2">Remove</th>
            </tr>
          </thead>
          <tbody>
            {wing.roster.length === 0 ? (
              <tr><td colSpan={4} className="px-3 py-5 text-center text-sm text-muted-foreground">No roster members yet.</td></tr>
            ) : (
              wing.roster.map((entry) => (
                <tr key={entry.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    {entry.name}
                    <span className="block text-xs text-muted-foreground">{entry.batch ?? "—"} · {entry.status}</span>
                  </td>
                  <td className="px-3 py-2">
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const values = new FormData(event.currentTarget);
                        values.set("wingId", wing.id);
                        values.set("decision", "UPDATE");
                        void saveRosterFrom(values);
                      }}
                      className="flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="wingId" value={wing.id} />
                      <input type="hidden" name="memberId" value={entry.memberId} />
                      <input type="hidden" name="decision" value="UPDATE" />
                      <select name="role" aria-label={`Role for ${entry.name}`} defaultValue={entry.role} className={inputClass}>
                        <option value="LEAD">Lead</option>
                        <option value="CORE">Core</option>
                        <option value="MEMBER">Member</option>
                      </select>
                      <button type="submit" disabled={!canWrite || busy} className={buttonClass}>Save</button>
                    </form>
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">—</td>
                  <td className="px-3 py-2">
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const values = new FormData(event.currentTarget);
                        values.set("wingId", wing.id);
                        values.set("decision", "REMOVE");
                        values.set("role", "MEMBER");
                        void saveRosterFrom(values);
                      }}
                    >
                      <input type="hidden" name="wingId" value={wing.id} />
                      <input type="hidden" name="memberId" value={entry.memberId} />
                      <input type="hidden" name="decision" value="REMOVE" />
                      <input type="hidden" name="role" value="MEMBER" />
                      <button type="submit" disabled={!canWrite || busy} className="text-xs font-semibold text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Remove</button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          values.set("wingId", wing.id);
          values.set("decision", "ADD");
          void saveRosterFrom(values);
        }}
        className="mt-4 flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="wingId" value={wing.id} />
        <input type="hidden" name="decision" value="ADD" />
        <label className="text-xs font-medium">Add approved member
          <select name="memberId" required className={`mt-1 block ${inputClass}`}>
            <option value="">Choose a member</option>
            {members
              .filter((member) => !wing.roster.some((entry) => entry.memberId === member.id))
              .map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">
          Role
          <select name="role" defaultValue="MEMBER" className={`mt-1 block ${inputClass}`}>
            <option value="LEAD">Lead</option>
            <option value="CORE">Core</option>
            <option value="MEMBER">Member</option>
          </select>
        </label>
        <button type="submit" disabled={!canWrite || busy} className={buttonClass}>Add to roster</button>
      </form>
    </section>
  );

  async function saveRosterFrom(values: FormData) {
    if (!canWrite) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/wings/roster", {
        wingId: wing.id,
        memberId: field(values, "memberId"),
        role: field(values, "role"),
        decision: field(values, "decision"),
      });
      onSaved?.();
    } catch (error) {
      setActionError(adminWingsMessageFor(error, "Could not save the roster"));
    } finally {
      setBusy(false);
    }
  }
}

/** A-04: a wing lead gets only their own wing from the API and write controls for that wing alone. */
export function AdminWingsView({
  wings,
  members,
  user,
  onSaved,
}: {
  wings: readonly dto.WingDetailDto[];
  members: readonly dto.EligibleMemberDto[];
  user: SessionUser | null;
  onSaved?: () => void;
}) {
  if (wings.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No wings are available to you yet.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {wings.map((wing) => (
        <AdminWingCard
          key={wing.id}
          wing={wing}
          members={members}
          canWrite={canWriteWing(user, wing.id)}
          onSaved={onSaved}
        />
      ))}
    </div>
  );
}

export function AdminWingsLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading wings…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-24 animate-pulse rounded-xl border border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function AdminWingsErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load wings: {message}</p>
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

export function AdminWingsPage() {
  const { state: session } = useSession();
  const [state, setState] = useState<AdminWingsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.WingsPageDto>("/api/admin/wings")
      .then((data) => {
        if (active) setState({ kind: "ready", wings: data.wings, members: data.members });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: adminWingsMessageFor(error, "Could not load wings") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const user = session.kind === "ready" ? session.user : null;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-04</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Wings &amp; rosters</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Edit wing details, assign a lead and maintain the core roster.
          {user?.role === "WING_LEAD" ? " You can only change your own wing." : ""}
        </p>
      </div>

      {state.kind === "loading" ? <AdminWingsLoadingView /> : null}
      {state.kind === "error" ? (
        <AdminWingsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <AdminWingsView
          wings={state.wings}
          members={state.members}
          user={user}
          onSaved={() => setAttempt((value) => value + 1)}
        />
      ) : null}
    </div>
  );
}
