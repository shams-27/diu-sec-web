import { useEffect, useState, type FormEvent } from "react";
import { parseCertificateRecipients } from "@diu-sec/contracts";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { certificateMessageFor } from "./VerifyPage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; certificates: dto.CertificateAdminDto[]; events: dto.EventDto[] }
  | { kind: "error"; message: string };

export interface CertificateIssuePayload {
  eventId?: string;
  type: dto.CertificateAdminDto["type"];
  recipients: string;
}

const CERT_TYPES: readonly dto.CertificateAdminDto["type"][] = ["PARTICIPANT", "WINNER", "EXECUTIVE", "COURSE"];
const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: the API re-checks event ownership and wing scope before every write. */
export function canIssueCertificate(user: SessionUser | null, event: dto.EventDto | null): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY") return true;
  return user.role === "WING_LEAD" && event !== null && event.wingId === user.wingId;
}

export function canRevokeCertificate(user: SessionUser | null, certificate: dto.CertificateAdminDto): boolean {
  if (!user || certificate.status !== "VALID") return false;
  if (user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY") return true;
  return user.role === "WING_LEAD" && certificate.eventId !== null;
}

export function issuePayload(form: FormData): CertificateIssuePayload {
  const eventId = String(form.get("eventId") ?? "").trim();
  const type = String(form.get("type") ?? "PARTICIPANT") as dto.CertificateAdminDto["type"];
  return {
    ...(eventId ? { eventId } : {}),
    type,
    recipients: String(form.get("recipients") ?? "").trim(),
  };
}

/** Reuse the shared parser so the form reports the same line-level errors as the API. */
export function recipientError(input: string): string | null {
  try {
    parseCertificateRecipients(input);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid recipients";
  }
}

export async function issueCertificates(payload: CertificateIssuePayload): Promise<dto.CertificateAdminDto[]> {
  const result = await apiPost<{ certificates: dto.CertificateAdminDto[] }>("/api/admin/certificates/issue", payload);
  return result.certificates;
}

export async function revokeCertificate(certId: string, reason: string): Promise<dto.CertificateAdminDto> {
  return apiPost<dto.CertificateAdminDto>(`/api/admin/certificates/${encodeURIComponent(certId)}/revoke`, { reason });
}

export function AdminIssueForm({
  events,
  user,
  busy = false,
  onSubmit,
}: {
  events: readonly dto.EventDto[];
  user: SessionUser | null;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!user?.role) {
    return (
      <p className="border-2 border-border bg-muted p-4 font-mono text-xs uppercase tracking-wide" role="status">
        Read only
      </p>
    );
  }

  const visibleEvents = user.role === "WING_LEAD" ? events.filter((event) => event.wingId === user.wingId) : events;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-2xl tracking-wide">Issue certificates</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        One recipient per line: <code className="font-mono">Name, email</code>. Each certificate gets its own PDF and verification URL.
      </p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Certificate issuance">
        <label className="text-xs font-medium">Type
          <select name="type" defaultValue="PARTICIPANT" disabled={busy} className={inputClass}>
            {CERT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.charAt(0) + type.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">Event
          <select name="eventId" required={user.role === "WING_LEAD"} disabled={busy} className={inputClass}>
            <option value="">No event</option>
            {visibleEvents.map((event) => (
              <option key={event.id} value={event.id}>{event.title}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium sm:col-span-2">
          Recipients
          <textarea
            name="recipients"
            required
            rows={5}
            maxLength={20000}
            placeholder={"Jane Doe, jane@diu.edu.bd\nJohn Roe, john@diu.edu.bd"}
            disabled={busy}
            className={inputClass}
          />
        </label>
        {user.role === "WING_LEAD" ? (
          <p className="font-mono text-xs text-muted-foreground">Wing leads may issue only for their own wing events.</p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-2"
        >
          {busy ? "Issuing…" : "Issue certificates"}
        </button>
      </form>
    </section>
  );
}

export function AdminCertificatesLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading certificates…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-12 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function AdminCertificatesErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load certificates: {message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`mt-4 ${buttonClass}`}>
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function AdminCertificatesView({
  certificates,
  user,
  busy = false,
  onRevoke,
}: {
  certificates: readonly dto.CertificateAdminDto[];
  user: SessionUser | null;
  busy?: boolean;
  onRevoke?: (certificate: dto.CertificateAdminDto, reason: string) => void;
}) {
  if (certificates.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No certificates in your scope yet. Issue the first one above.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="bg-muted text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="px-3 py-2">Certificate</th>
            <th scope="col" className="px-3 py-2">Recipient</th>
            <th scope="col" className="px-3 py-2">Type</th>
            <th scope="col" className="px-3 py-2">Event</th>
            <th scope="col" className="px-3 py-2">Issued</th>
            <th scope="col" className="px-3 py-2">Status</th>
            <th scope="col" className="px-3 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {certificates.map((certificate) => {
            const revoke = canRevokeCertificate(user, certificate);
            return (
              <tr key={certificate.id} className="border-t border-border align-top">
                <td className="px-3 py-2">
                  <a href={`/verify/${certificate.certId}`} className="font-mono text-xs text-primary underline-offset-4 hover:underline">
                    {certificate.certId}
                  </a>
                </td>
                <td className="px-3 py-2">
                  {certificate.recipientName}
                  <span className="block text-xs text-muted-foreground">{certificate.recipientEmail ?? "—"}</span>
                </td>
                <td className="px-3 py-2">{certificate.type.replace("_", " ")}</td>
                <td className="px-3 py-2">{certificate.eventTitle ?? "—"}</td>
                <td className="px-3 py-2 tabular-nums text-muted-foreground">
                  {new Date(certificate.issuedAt).toLocaleDateString("en-GB", { timeZone: "UTC" })}
                </td>
                <td className="px-3 py-2">
                  <span className={`pill ${certificate.status === "REVOKED" ? "border-destructive/40 text-destructive" : ""}`}>
                    {certificate.status}
                  </span>
                  {certificate.revokeReason ? (
                    <span className="mt-1 block text-xs text-muted-foreground">{certificate.revokeReason}</span>
                  ) : null}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    {certificate.pdfUrl ? (
                      <a
                        href={certificate.pdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        PDF ↗
                      </a>
                    ) : null}
                    {revoke ? (
                      <form
                        className="flex items-center gap-2"
                        onSubmit={(formEvent) => {
                          formEvent.preventDefault();
                          const reason = String(new FormData(formEvent.currentTarget).get("reason") ?? "").trim();
                          onRevoke?.(certificate, reason);
                        }}
                      >
                        <input
                          name="reason"
                          maxLength={300}
                          aria-label={`Reason for revoking ${certificate.certId}`}
                          placeholder="Reason (optional)"
                          disabled={busy}
                          className="w-24 rounded-md border border-border bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-40"
                        />
                        <button
                          type="submit"
                          disabled={busy || !onRevoke}
                          className="text-xs font-semibold text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Revoke
                        </button>
                      </form>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** A-06: bulk issuance, PDF links and revocation with authoritative status from the API. */
export function AdminCertificatesPage() {
  const { state: session } = useSession();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const user = session.kind === "ready" ? session.user : null;

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    Promise.all([
      apiGet<dto.CertificateAdminDto[]>("/api/admin/certificates"),
      apiGet<dto.EventsPageDto>("/api/admin/events"),
    ])
      .then(([certificates, events]) => {
        if (active) setState({ kind: "ready", certificates, events: events.events });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: certificateMessageFor(error, "Could not load certificates") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function issue(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (busy || state.kind !== "ready") return;
    const form = formEvent.currentTarget;
    const payload = issuePayload(new FormData(form));
    const invalid = recipientError(payload.recipients);
    if (invalid) {
      setActionError(invalid);
      return;
    }
    if (user?.role === "WING_LEAD") {
      const selected = state.events.find((event) => event.id === payload.eventId);
      if (!canIssueCertificate(user, selected ?? null)) {
        setActionError("Wing leads can only issue certificates for their own wing events.");
        return;
      }
    }
    setBusy(true);
    setActionError(null);
    try {
      await issueCertificates(payload);
      form.reset();
      reload();
    } catch (error) {
      setActionError(certificateMessageFor(error, "Could not issue certificates"));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(certificate: dto.CertificateAdminDto, reason: string) {
    if (busy || !canRevokeCertificate(user, certificate)) return;
    setBusy(true);
    setActionError(null);
    try {
      await revokeCertificate(certificate.certId, reason);
      reload();
    } catch (error) {
      setActionError(certificateMessageFor(error, "Could not revoke the certificate"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-06</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Certification engine</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Issue unique, verifiable certificates in bulk and revoke them instantly.
        </p>
      </div>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <AdminCertificatesLoadingView /> : null}
      {state.kind === "error" ? <AdminCertificatesErrorView message={state.message} onRetry={reload} /> : null}
      {state.kind === "ready" ? (
        <>
          <AdminIssueForm events={state.events} user={user} busy={busy} onSubmit={(formEvent) => void issue(formEvent)} />
          <AdminCertificatesView
            certificates={state.certificates}
            user={user}
            busy={busy}
            onRevoke={(certificate, reason) => void revoke(certificate, reason)}
          />
        </>
      ) : null}
    </div>
  );
}
