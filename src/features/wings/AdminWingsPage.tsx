import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { wingsMessageFor } from "./WingsPage";

type AdminWingsState =
  | { kind: "loading" }
  | { kind: "ready"; wings: dto.WingDetailDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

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
  canWrite,
  onSaved,
}: {
  wing: dto.WingDetailDto;
  canWrite: boolean;
  onSaved?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const leadId = wing.roster.find((member) => member.role === "LEAD")?.memberId ?? "";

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

  async function saveRoster(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const values = new FormData(event.currentTarget);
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

  return (
    <section className="space-y-5 border-2 border-foreground bg-card p-5" aria-label={`${wing.name} settings`}>
      <header>
        <h2 className="font-heading text-2xl tracking-wide">{wing.name}</h2>
        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">{wing.slug}</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive p-3 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {canWrite ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={(event) => void saveWing(event)} className="space-y-3">
            <h3 className="font-heading text-xl tracking-wide">Wing details</h3>
            <label className={labelClass}>
              Name
              <input name="name" required defaultValue={wing.name} className={fieldClass} />
            </label>
            <label className={labelClass}>
              Description
              <textarea name="description" required rows={3} defaultValue={wing.description} className={fieldClass} />
            </label>
            <label className={labelClass}>
              Responsibilities (one per line)
              <textarea
                name="responsibilities"
                required
                rows={3}
                defaultValue={wing.responsibilities.join("\n")}
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Syllabus URL
              <input name="syllabusUrl" type="url" defaultValue={wing.syllabusUrl ?? ""} className={fieldClass} />
            </label>
            <label className={labelClass}>
              Lead member ID
              <input name="leadMemberId" defaultValue={leadId} className={fieldClass} />
            </label>
            <button type="submit" disabled={busy} className={buttonClass}>Save wing</button>
          </form>

          <form onSubmit={(event) => void saveRoster(event)} className="space-y-3">
            <h3 className="font-heading text-xl tracking-wide">Roster change</h3>
            <label className={labelClass}>
              Approved member ID
              <input name="memberId" required className={fieldClass} />
            </label>
            <label className={labelClass}>
              Role
              <select name="role" defaultValue="MEMBER" className={fieldClass}>
                <option value="LEAD">Lead</option>
                <option value="CORE">Core</option>
                <option value="MEMBER">Member</option>
              </select>
            </label>
            <label className={labelClass}>
              Decision
              <select name="decision" defaultValue="ADD" className={fieldClass}>
                <option value="ADD">Add</option>
                <option value="UPDATE">Update</option>
                <option value="REMOVE">Remove</option>
              </select>
            </label>
            <button type="submit" disabled={busy} className={buttonClass}>Save roster</button>
          </form>
        </div>
      ) : (
        <p className="border-2 border-border bg-muted p-4 font-mono text-xs uppercase tracking-wide" role="status">
          Read only
        </p>
      )}

      <div>
        <h3 className="font-heading text-xl tracking-wide">Current roster</h3>
        {wing.roster.length === 0 ? (
          <p className="border-2 border-border bg-muted p-4" role="status">No roster members yet.</p>
        ) : (
          <ul className="stagger-in grid gap-3 sm:grid-cols-2">
            {wing.roster.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center gap-3 border-2 border-foreground p-3">
                <span className="font-semibold">{member.name}</span>
                <span className="pill">{member.role}</span>
                <span className="font-mono text-xs text-muted-foreground">{member.batch ?? "No batch"}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** A-04: a wing lead gets only their own wing from the API and write controls for that wing alone. */
export function AdminWingsView({
  wings,
  user,
  onSaved,
}: {
  wings: readonly dto.WingDetailDto[];
  user: SessionUser | null;
  onSaved?: () => void;
}) {
  if (wings.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No wings available for your account.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {wings.map((wing) => (
        <AdminWingCard
          key={wing.id}
          wing={wing}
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
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function AdminWingsErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load wings: {message}</p>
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

export function AdminWingsPage() {
  const { state: session } = useSession();
  const [state, setState] = useState<AdminWingsState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.WingsPageDto>("/api/admin/wings")
      .then((data) => {
        if (active) setState({ kind: "ready", wings: data.wings });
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
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-04</p>
        <h1 className="section-title mt-2">Wings &amp; rosters</h1>
        <p className="lead-text mt-3">Manage wing details, leads and core rosters.</p>
      </header>

      {state.kind === "loading" ? <AdminWingsLoadingView /> : null}
      {state.kind === "error" ? (
        <AdminWingsErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? (
        <AdminWingsView
          wings={state.wings}
          user={user}
          onSaved={() => setAttempt((value) => value + 1)}
        />
      ) : null}
    </section>
  );
}
