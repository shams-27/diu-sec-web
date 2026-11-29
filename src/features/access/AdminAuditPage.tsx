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

const EMPTY_FILTERS: AuditFilters = { action: "", entity: "", email: "", from: "", to: "" };
const ACTIONS = ["CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT", "REVOKE", "REISSUE", "PUBLISH", "LOGIN", "EXPORT"] as const;
const fieldClass = "mt-1 w-full border-2 border-foreground bg-background px-3 py-2 text-sm";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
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

export function AuditList({ rows }: { rows: dto.AuditLogDto[] }) {
  if (rows.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No audit entries
      </p>
    );
  }

  return (
    <div role="region" aria-label="Audit log table, scroll horizontally" tabIndex={0} className="overflow-x-auto border-2 border-foreground bg-card">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="bg-muted font-mono text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="border-b-2 border-foreground p-3">Created (UTC)</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Actor</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Action</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Entity</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Entity ID</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b-2 border-border last:border-b-0">
              <td className="p-3 font-mono">
                <time dateTime={row.createdAt}>{row.createdAt}</time>
              </td>
              <td className="p-3">{row.actorEmail ?? "System"}</td>
              <td className="p-3 font-mono">{row.action}</td>
              <td className="p-3">{row.entity}</td>
              <td className="p-3 font-mono">{row.entityId ?? "—"}</td>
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
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-12</p>
        <h1 className="section-title mt-2">Audit log</h1>
        <p className="lead-text mt-3">Read-only history of every audited admin action.</p>
      </header>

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
          <form onSubmit={applyFilters} className="grid gap-4 border-2 border-foreground bg-card p-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Audit filters">
            <label className={labelClass}>
              Action
              <select name="action" defaultValue={filters.action} className={fieldClass}>
                <option value="">All actions</option>
                {ACTIONS.map((action) => (
                  <option key={action} value={action}>{action}</option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Entity
              <input name="entity" defaultValue={filters.entity} placeholder="User, Event…" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Actor email
              <input name="email" type="email" defaultValue={filters.email} className={fieldClass} />
            </label>
            <label className={labelClass}>
              From (UTC)
              <input name="from" type="date" defaultValue={filters.from} className={fieldClass} />
            </label>
            <label className={labelClass}>
              To (UTC)
              <input name="to" type="date" defaultValue={filters.to} className={fieldClass} />
            </label>
            <div className="flex items-end">
              <button type="submit" className={buttonClass}>Apply filters</button>
            </div>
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
    </section>
  );
}
