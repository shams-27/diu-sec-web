import { useEffect, useState, type FormEvent } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";

type AuditFilters = {
  action: string;
  entity: string;
  email: string;
  from: string;
  to: string;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: dto.AuditLogDto[] }
  | { kind: "error"; message: string };

/** The API DTO has no relation field, but older payloads may include one. */
type AuditRow = dto.AuditLogDto & { actor?: { email?: string | null } | null };

const EMPTY_FILTERS: AuditFilters = { action: "", entity: "", email: "", from: "", to: "" };
const ACTIONS = ["CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT", "REVOKE", "REISSUE", "PUBLISH", "LOGIN", "EXPORT"] as const;
const inputClass =
  "rounded-md border border-border bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const labelClass = "flex flex-col gap-1 text-xs font-medium";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-2 lg:col-span-5";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary";

/** Presentation only: the API re-checks A-12 read permission. */
export function canReadAudit(user: SessionUser | null): boolean {
  return user?.role === "SUPER_ADMIN" || user?.role === "GENERAL_SECRETARY";
}

export function auditMessageFor(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** Empty filters are omitted so the API's shared schema can preprocess them. */
export function auditUrl(filters: AuditFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = value.trim();
    if (trimmed) params.set(key, trimmed);
  }
  const query = params.toString();
  return `/api/admin/audit${query ? `?${query}` : ""}`;
}

export function AuditList({ rows }: { rows: readonly AuditRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No audit entries match these filters.
      </p>
    );
  }

  return (
    <div role="region" aria-label="Audit log table, scroll horizontally" tabIndex={0} className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-muted text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="px-3 py-2">When</th>
            <th scope="col" className="px-3 py-2">Actor</th>
            <th scope="col" className="px-3 py-2">Action</th>
            <th scope="col" className="px-3 py-2">Entity</th>
            <th scope="col" className="px-3 py-2">ID</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((log) => (
            <tr key={log.id} className="border-t border-border">
              <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{log.createdAt}</td>
              <td className="px-3 py-2">{log.actor?.email ?? log.actorEmail ?? "System"}</td>
              <td className="px-3 py-2">{log.action}</td>
              <td className="px-3 py-2">{log.entity}</td>
              <td className="px-3 py-2 font-mono text-xs">{log.entityId ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A-12: read-only audit viewer; the append-only log has no mutation controls. */
export function AdminAuditPage() {
  const { state: session } = useSession();
  const user = session.kind === "ready" ? session.user : null;
  const allowed = canReadAudit(user);
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_FILTERS);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const url = auditUrl(filters);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    setState({ kind: "loading" });
    apiGet<dto.AuditPageDto>(url)
      .then((data) => {
        if (active) setState({ kind: "ready", rows: data.rows });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: auditMessageFor(error, "Could not load the audit log") });
      });
    return () => {
      active = false;
    };
  }, [allowed, url, attempt]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (key: keyof AuditFilters) => String(values.get(key) ?? "").trim();
    setFilters({
      action: value("action"),
      entity: value("entity"),
      email: value("email"),
      from: value("from"),
      to: value("to"),
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-4xl tracking-wide">Audit log</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Read-only activity history. Entries cannot be edited or deleted.
        </p>
      </div>

      {session.kind !== "ready" ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Checking permissions…</p>
      ) : null}
      {session.kind === "ready" && !allowed ? (
        <p className="border-2 border-destructive bg-card p-6 font-semibold text-destructive" role="alert">
          Not allowed: only a Super Admin or General Secretary can view the audit log.
        </p>
      ) : null}

      {allowed ? (
        <>
          <form onSubmit={applyFilters} className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className={labelClass}>
              Action
              <select name="action" defaultValue={filters.action} className={inputClass}>
                <option value="">All</option>
                {ACTIONS.map((action) => <option key={action} value={action}>{action}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              Entity
              <input name="entity" defaultValue={filters.entity} className={inputClass} placeholder="User" />
            </label>
            <label className={labelClass}>
              Actor email
              <input name="email" type="email" defaultValue={filters.email} className={inputClass} placeholder="who@diu.edu.bd" />
            </label>
            <label className={labelClass}>
              From
              <input name="from" type="date" defaultValue={filters.from} className={inputClass} />
            </label>
            <label className={labelClass}>
              To
              <input name="to" type="date" defaultValue={filters.to} className={inputClass} />
            </label>
            <button type="submit" className={primaryButtonClass}>Apply filters</button>
          </form>

          {state.kind === "loading" ? (
            <div className="space-y-3" aria-live="polite" aria-busy="true">
              <span className="sr-only">Loading audit log…</span>
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-12 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
              ))}
            </div>
          ) : null}
          {state.kind === "error" ? (
            <div className="border-2 border-destructive bg-card p-6" role="alert">
              <p className="font-semibold text-destructive">Could not load the audit log: {state.message}</p>
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className={`mt-4 ${buttonClass}`}>
                Retry
              </button>
            </div>
          ) : null}
          {state.kind === "ready" ? <AuditList rows={state.rows} /> : null}
        </>
      ) : null}
    </div>
  );
}
