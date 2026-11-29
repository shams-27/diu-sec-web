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
const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Certificate issuance">
      <h2 className="font-heading text-2xl tracking-wide">Issue certificates</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Event
          <select name="eventId" disabled={busy} className={fieldClass}>
            <option value="">{user.role === "WING_LEAD" ? "Choose your event" : "No event"}</option>
            {visibleEvents.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Certificate type
          <select name="type" disabled={busy} defaultValue="PARTICIPANT" className={fieldClass}>
            {CERT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        Recipients (one &quot;Name, email&quot; per line, up to 50)
        <textarea name="recipients" required rows={5} maxLength={20000} disabled={busy} className={fieldClass} />
      </label>
      {user.role === "WING_LEAD" ? (
        <p className="font-mono text-xs text-muted-foreground">Wing leads may issue only for their own wing events.</p>
      ) : null}
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Issuing…" : "Issue certificates"}
      </button>
    </form>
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
      <p className="border-2 border-border bg-muted p-6" role="status">
        No certificates have been issued yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto border-2 border-foreground bg-card">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="bg-muted font-mono text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="border-b-2 border-foreground p-3">Recipient</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Certificate ID</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Type</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Event</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Status</th>
            <th scope="col" className="border-b-2 border-foreground p-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {certificates.map((certificate) => {
            const revoke = canRevokeCertificate(user, certificate);
            return (
              <tr key={certificate.id} className="border-b-2 border-border last:border-b-0">
                <th scope="row" className="p-3 font-semibold">
                  {certificate.recipientName}
                  <span className="mt-1 block font-mono text-xs font-normal text-muted-foreground">
                    {certificate.recipientEmail ?? "No email"}
                  </span>
                </th>
                <td className="p-3 font-mono">
                  <a href={`/verify/${certificate.certId}`} className="link-underline text-primary">
                    {certificate.certId}
                  </a>
                </td>
                <td className="p-3">{certificate.type}</td>
                <td className="p-3">{certificate.eventTitle ?? "General issuance"}</td>
                <td className="p-3">
                  <span className="pill">{certificate.status}</span>
                  {certificate.revokeReason ? (
                    <span className="mt-1 block text-xs text-muted-foreground">{certificate.revokeReason}</span>
                  ) : null}
                </td>
                <td className="p-3">
                  {certificate.pdfUrl ? (
                    <a
                      href={`/api/certificates/${certificate.certId}/pdf`}
                      download={`${certificate.certId}.pdf`}
                      className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary"
                    >
                      Download PDF
                    </a>
                  ) : null}
                  {revoke ? (
                    <form
                      className="mt-2 flex flex-wrap items-center gap-2"
                      onSubmit={(formEvent) => {
                        formEvent.preventDefault();
                        const reason = String(new FormData(formEvent.currentTarget).get("reason") ?? "").trim();
                        onRevoke?.(certificate, reason);
                      }}
                    >
                      <label className="sr-only" htmlFor={`revoke-reason-${certificate.id}`}>
                        Reason for revoking {certificate.recipientName}
                      </label>
                      <input
                        id={`revoke-reason-${certificate.id}`}
                        name="reason"
                        maxLength={300}
                        placeholder="Reason (optional)"
                        disabled={busy}
                        className="w-40 border-2 border-foreground bg-background px-2 py-1 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busy || !onRevoke}
                        aria-label={`Revoke certificate for ${certificate.recipientName}`}
                        className="border-2 border-destructive bg-card px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wide text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    </form>
                  ) : null}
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
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-06</p>
        <h1 className="section-title mt-2">Certificates</h1>
        <p className="lead-text mt-3">Issue PDF credentials with QR verification and revoke them when needed.</p>
      </header>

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
          <AdminCertificatesView
            certificates={state.certificates}
            user={user}
            busy={busy}
            onRevoke={(certificate, reason) => void revoke(certificate, reason)}
          />
          <AdminIssueForm events={state.events} user={user} busy={busy} onSubmit={(formEvent) => void issue(formEvent)} />
        </>
      ) : null}
    </section>
  );
}
