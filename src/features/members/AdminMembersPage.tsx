import { useEffect, useState } from "react";
import { apiPost, apiRequest } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, MemberAdminDto, MemberReviewDecision } from "../../shared/contracts";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; members: MemberAdminDto[]; wings: Map<string, string> }
  | { kind: "error"; message: string };

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "REVOKED"] as const;
const REVIEW_DECISIONS: readonly MemberReviewDecision[] = ["APPROVE", "REJECT", "REVOKE", "REISSUE"];
const REVIEW_LABELS: Record<MemberReviewDecision, string> = {
  APPROVE: "Approve",
  REJECT: "Reject",
  REVOKE: "Revoke",
  REISSUE: "Reissue",
};

function messageFor(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** A-02: read-only for wing leads; review actions require an admin role. */
export function AdminMembersPage() {
  const { state: session } = useSession();
  const [status, setStatus] = useState("");
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canReview =
    session.kind === "ready" && (session.user?.role === "SUPER_ADMIN" || session.user?.role === "GENERAL_SECRETARY");
  const query = status ? `?status=${encodeURIComponent(status)}` : "";

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    Promise.all([
      apiRequest<{ members: MemberAdminDto[] }>(`/api/admin/members${query}`),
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
  }, [query, reload]);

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
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-02</p>
        <h1 className="section-title mt-2">Members</h1>
        <p className="lead-text mt-3">Review applications and manage digital member cards.</p>
      </header>

      <div className="flex flex-wrap items-end gap-4 border-2 border-foreground bg-card p-4 sm:p-5">
        <div className="min-w-48 flex-1">
          <label htmlFor="member-status" className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Status
          </label>
          <select
            id="member-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <a
          href={`/api/admin/members/export.csv${query}`}
          className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Export CSV
        </a>
      </div>

      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {state.kind === "loading" ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading members…</span>
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="h-12 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "error" ? (
        <div className="border-2 border-destructive bg-card p-6" role="alert">
          <p className="font-semibold text-destructive">Could not load members: {state.message}</p>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
          >
            Retry
          </button>
        </div>
      ) : null}

      {state.kind === "ready" && state.members.length === 0 ? (
        <p className="border-2 border-border bg-muted p-6" role="status">
          No members match this filter.
        </p>
      ) : null}

      {state.kind === "ready" && state.members.length > 0 ? (
        <div className="overflow-x-auto border-2 border-foreground bg-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead className="bg-muted font-mono text-xs uppercase tracking-wide">
              <tr>
                <th scope="col" className="border-b-2 border-foreground p-3">Name</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Student ID</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Email</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Wing</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Status</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Card</th>
                <th scope="col" className="border-b-2 border-foreground p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.members.map((member) => (
                <tr key={member.id} className="border-b-2 border-border last:border-b-0">
                  <th scope="row" className="p-3 font-semibold">{member.name}</th>
                  <td className="p-3 font-mono">{member.studentId}</td>
                  <td className="p-3">{member.email}</td>
                  <td className="p-3">{state.wings.get(member.wingPrefId ?? "") ?? "Unassigned"}</td>
                  <td className="p-3">
                    <span className="pill">{member.status}</span>
                  </td>
                  <td className="p-3 font-mono">{member.memberCardNo ?? "—"}</td>
                  <td className="p-3">
                    {canReview ? (
                      <div className="flex flex-wrap gap-2">
                        {REVIEW_DECISIONS.map((decision) => (
                          <button
                            key={decision}
                            type="button"
                            disabled={busy}
                            onClick={() => void review(member.id, decision)}
                            className={`border-2 border-foreground px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wide disabled:opacity-50 ${
                              decision === "REJECT" || decision === "REVOKE"
                                ? "bg-card text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                : "bg-primary text-primary-foreground hover:bg-secondary"
                            }`}
                          >
                            {REVIEW_LABELS[decision]}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-muted-foreground">Read only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
