import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiRequest, ApiError } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";

type AccessPayload = {
  userId: string;
  role: dto.AccessUserDto["role"];
  wingId: string;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; users: dto.AccessUserDto[]; wings: dto.WingOptionDto[] }
  | { kind: "error"; message: string };

const ROLE_OPTIONS: NonNullable<dto.AccessUserDto["role"]>[] = [
  "SUPER_ADMIN",
  "GENERAL_SECRETARY",
  "WING_LEAD",
  "PUBLICATION_EDITOR",
];

const selectClass =
  "rounded-md border border-border bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: the API re-checks A-12 permissions on every read and write. */
export function canReadAccess(user: SessionUser | null): boolean {
  return user?.role === "SUPER_ADMIN";
}

export function canWriteAccess(user: SessionUser | null): boolean {
  return canReadAccess(user);
}

export function accessMessageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** An empty role means "no role"; an empty wing leaves the stored wing untouched. */
export function accessPayload(form: FormData): AccessPayload {
  const role = String(form.get("role") ?? "").trim();
  return {
    userId: String(form.get("userId") ?? "").trim(),
    role: role === "" ? null : (role as AccessPayload["role"]),
    wingId: String(form.get("wingId") ?? "").trim(),
  };
}

/** The user id belongs in the URL, never in the PATCH body. */
export function accessSaveRequest(payload: AccessPayload): { path: string; body: string } {
  return {
    path: `/api/admin/access/${encodeURIComponent(payload.userId)}`,
    body: JSON.stringify({ role: payload.role, wingId: payload.wingId }),
  };
}

export function AccessList({
  users,
  wings = [],
  canWrite = false,
  busy = false,
  onSave,
}: {
  users: dto.AccessUserDto[];
  wings?: dto.WingOptionDto[];
  canWrite?: boolean;
  busy?: boolean;
  onSave?: (payload: AccessPayload) => void;
}) {
  if (users.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No admin users yet. Seed a super admin to get started.
      </p>
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave?.(accessPayload(new FormData(event.currentTarget)));
  }

  return (
    <div role="region" aria-label="Access users table, scroll horizontally" tabIndex={0} className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-muted text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="px-3 py-2">User</th>
            <th scope="col" className="px-3 py-2">Role &amp; wing</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-t border-border">
              <td className="px-3 py-2">
                <span className="font-medium">{user.name ?? user.email}</span>
                <span className="block text-xs text-muted-foreground">{user.email}</span>
              </td>
              <td className="px-3 py-2">
                {canWrite ? (
                  <form onSubmit={submit} className="flex flex-wrap items-center gap-2" aria-label={`Role for ${user.email}`}>
                    <input type="hidden" name="userId" value={user.id} />
                    <label className="sr-only" htmlFor={`role-${user.id}`}>Role for {user.email}</label>
                    <select id={`role-${user.id}`} name="role" defaultValue={user.role ?? ""} disabled={busy} className={selectClass}>
                      <option value="">No role (no admin access)</option>
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>{role.replaceAll("_", " ")}</option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor={`wing-${user.id}`}>Wing for {user.email}</label>
                    <select id={`wing-${user.id}`} name="wingId" defaultValue={user.wingId ?? ""} disabled={busy} className={selectClass}>
                      <option value="">No wing</option>
                      {wings.map((wing) => (
                        <option key={wing.id} value={wing.id}>{wing.name}</option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-md bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <span className="font-mono text-xs">{user.role ?? "No role (no admin access)"}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A-12: only a SUPER_ADMIN can read or change roles; the API enforces both. */
export function AdminAccessPage() {
  const { state: session } = useSession();
  const user = session.kind === "ready" ? session.user : null;
  const allowed = canReadAccess(user);
  const editable = canWriteAccess(user);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    Promise.all([
      apiGet<dto.AccessPageDto>("/api/admin/access"),
      apiGet<{ wings: dto.WingOptionDto[] }>("/api/wings"),
    ])
      .then(([access, wings]) => {
        if (active) setState({ kind: "ready", users: access.users, wings: wings.wings });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: accessMessageFor(error, "Could not load access") });
      });
    return () => {
      active = false;
    };
  }, [allowed, attempt]);

  async function save(payload: AccessPayload) {
    if (!editable || busyId) return;
    setBusyId(payload.userId);
    setActionError(null);
    try {
      const request = accessSaveRequest(payload);
      await apiRequest(request.path, { method: "PATCH", body: request.body });
      setAttempt((value) => value + 1);
    } catch (error) {
      setActionError(accessMessageFor(error, "Could not save access"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-4xl tracking-wide">Access &amp; roles</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Assign club roles and wings. Every change is written to the immutable audit log.
        </p>
      </div>

      {session.kind !== "ready" ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Checking permissions…</p>
      ) : null}
      {session.kind === "ready" && !allowed ? (
        <p className="border-2 border-destructive bg-card p-6 font-semibold text-destructive" role="alert">
          Not allowed: only a Super Admin can manage access.
        </p>
      ) : null}

      {allowed ? (
        <>
          {actionError ? (
            <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
          ) : null}
          {state.kind === "loading" ? (
            <div className="space-y-3" aria-live="polite" aria-busy="true">
              <span className="sr-only">Loading access…</span>
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-12 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
              ))}
            </div>
          ) : null}
          {state.kind === "error" ? (
            <div className="border-2 border-destructive bg-card p-6" role="alert">
              <p className="font-semibold text-destructive">Could not load access: {state.message}</p>
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className={`mt-4 ${buttonClass}`}>
                Retry
              </button>
            </div>
          ) : null}
          {state.kind === "ready" ? (
            <AccessList
              users={state.users}
              wings={state.wings}
              canWrite={editable}
              busy={busyId !== null}
              onSave={(payload) => void save(payload)}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
