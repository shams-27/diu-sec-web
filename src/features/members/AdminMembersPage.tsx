import { useEffect, useState, type FormEvent } from "react";
import { apiPost, apiRequest } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, MemberAdminDto, MemberReviewDecision } from "../../shared/contracts";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; members: MemberAdminDto[]; wings: Map<string, string> }
  | { kind: "error"; message: string };

const inputClass =
  "rounded-md border border-border bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "REVOKED"] as const;

function messageFor(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** A-02: read-only for wing leads; review actions require an admin role. */
export function AdminMembersPage() {
  const { state: session } = useSession();
  const [status, setStatus] = useState("");
  const [wingPrefId, setWingPrefId] = useState("");
  const [filters, setFilters] = useState({ status: "", wingPrefId: "" });
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const user = session.kind === "ready" ? session.user : null;
  const isWingLead = user?.role === "WING_LEAD";
  const canReview = user?.role === "SUPER_ADMIN" || user?.role === "GENERAL_SECRETARY";

  const query = new URLSearchParams();
  if (filters.status) query.set("status", filters.status);
  if (filters.wingPrefId) query.set("wingPrefId", filters.wingPrefId);
  const queryString = query.toString();

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    Promise.all([
      apiRequest<{ members: MemberAdminDto[] }>(`/api/admin/members?${queryString}`),
      apiRequest<{ wings: dto.WingOptionDto[] }>("/api/wings"),
    ])
      .then(([memberBody, wingBody]) => {
        if (active) {
          setState({
            kind: "ready",
            members: memberBody.members,
            wings: new Map(wingBody.wings.map((wing) => [wing.id, wing.name])),
          });
        }
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: messageFor(error, "Could not load members") });
      });
    return () => {
      active = false;
    };
  }, [queryString, reload]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters({ status, wingPrefId: isWingLead ? "" : wingPrefId });
  }

  async function review(id: string, decision: MemberReviewDecision) {
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/members/${encodeURIComponent(id)}/review`, { decision });
      setReload((value) => value + 1);
    } catch (error) {
      setActionError(messageFor(error, "Review failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl tracking-wide">Members</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Review applications and manage digital member ID cards.
          </p>
        </div>
        <a
          href={`/api/admin/members/export?${query.toString()}`}
          className={primaryButtonClass}
        >
          Export CSV
        </a>
      </div>

      {actionError ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      <form onSubmit={applyFilters} method="get" className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Status
          <select name="status" defaultValue={filters.status} onChange={(event) => setStatus(event.target.value)} className={inputClass}>
            <option value="">All</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        {isWingLead ? null : (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Preferred wing
            <select
              name="wingPrefId"
              defaultValue={filters.wingPrefId}
              onChange={(event) => setWingPrefId(event.target.value)}
              className={inputClass}
            >
              <option value="">All</option>
              {state.kind === "ready"
                ? [...state.wings.entries()].map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))
                : null}
            </select>
          </label>
        )}
        <button type="submit" className={`w-fit ${buttonClass} sm:col-span-2`}>
          Apply filters
        </button>
      </form>

      {state.kind === "loading" ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading members…</span>
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="h-12 animate-pulse rounded-xl border border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "error" ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          <p>Could not load members: {state.message}</p>
          <button type="button" onClick={() => setReload((value) => value + 1)} className={`mt-3 ${buttonClass}`}>
            Retry
          </button>
        </div>
      ) : null}

      {state.kind === "ready" && state.members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No applications match these filters yet.
        </p>
      ) : null}

      {state.kind === "ready" && state.members.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-muted text-xs uppercase tracking-wide">
              <tr>
                <th scope="col" className="px-3 py-2">Applicant</th>
                <th scope="col" className="px-3 py-2">Student ID</th>
                <th scope="col" className="px-3 py-2">Wing</th>
                <th scope="col" className="px-3 py-2">Status</th>
                <th scope="col" className="px-3 py-2">Card no.</th>
                <th scope="col" className="px-3 py-2">Review</th>
              </tr>
            </thead>
            <tbody>
              {state.members.map((member) => (
                <tr key={member.id} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    <span className="font-medium">{member.name}</span>
                    <span className="block text-xs text-muted-foreground">{member.email}</span>
                    {member.batch ? <span className="block text-xs text-muted-foreground">Batch {member.batch}</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{member.studentId}</td>
                  <td className="px-3 py-2">{state.wings.get(member.wingPrefId ?? "") ?? "—"}</td>
                  <td className="px-3 py-2"><span className="pill">{member.status}</span></td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{member.memberCardNo ?? "—"}</td>
                  <td className="px-3 py-2">
                    {canReview ? (
                      <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => event.preventDefault()}>
                        <input type="hidden" name="memberId" value={member.id} />
                        <select
                          name="decision"
                          aria-label={`Decision for ${member.name}`}
                          defaultValue="APPROVE"
                          className={inputClass}
                          onChange={(event) => {
                            const decision = event.target.value as MemberReviewDecision;
                            void review(member.id, decision);
                          }}
                        >
                          <option value="APPROVE">Approve</option>
                          <option value="REJECT">Reject</option>
                          <option value="REVOKE">Revoke</option>
                          <option value="REISSUE" disabled={member.status === "APPROVED"}>Reissue card</option>
                        </select>
                        <button
                          type="submit"
                          disabled={busy}
                          onClick={(event) => {
                            event.preventDefault();
                            const form = event.currentTarget.form;
                            const decision = form?.querySelector<HTMLSelectElement>('select[name="decision"]')?.value;
                            if (decision) void review(member.id, decision as MemberReviewDecision);
                          }}
                          className={`${buttonClass} px-3 py-1 text-xs`}
                        >
                          Apply
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-muted-foreground">Read only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
