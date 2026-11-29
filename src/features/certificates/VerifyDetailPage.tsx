import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { certIdSchema } from "@diu-sec/contracts";
import { CheckCircle2, ShieldX } from "lucide-react";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";
import { certificateMessageFor, VerifyErrorView, VerifyLoadingView } from "./VerifyPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; result: dto.VerifyDto }
  | { kind: "not-found" }
  | { kind: "error"; message: string };

function formatDate(value: string, style: "long" | "medium"): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: style, timeZone: "UTC" }).format(new Date(value));
}

export function VerifyNotFoundView({ rawId }: { rawId: string }) {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHero
        eyebrow="Verification result"
        title="Certificate not found"
        description={`No DIU SEC certificate matches “${rawId}”. Check the ID and try again.`}
      >
        <Link
          to="/verify"
          className="inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Try another ID
        </Link>
      </PageHero>
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        Issued certificates appear here as soon as an officer publishes them.
      </p>
    </div>
  );
}

export function VerifyView({ result, rawId = "" }: { result: dto.VerifyDto; rawId?: string }) {
  const certificate = result.certificate;

  if (!certificate) return <VerifyNotFoundView rawId={rawId} />;

  const valid = result.status === "VALID";
  const StatusIcon = valid ? CheckCircle2 : ShieldX;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHero
        eyebrow="Verification result"
        title={valid ? "This certificate is valid" : "This certificate is revoked"}
        description="Issued by the Software Engineering Club, Daffodil International University."
      />

      <section aria-labelledby="status-heading" className="space-y-5">
        <SectionTitle id="status-heading">Certificate details</SectionTitle>
        <div className={`rounded-2xl border p-6 ${valid ? "border-primary/40 bg-primary/5" : "border-destructive/40 bg-destructive/5"}`}>
          <div className="flex items-start gap-3">
            <StatusIcon aria-hidden="true" className={`mt-0.5 size-7 shrink-0 ${valid ? "text-primary" : "text-destructive"}`} />
            <div>
              <p className={`font-heading text-2xl tracking-wide ${valid ? "text-primary" : "text-destructive"}`}>
                {valid ? "VALID" : "REVOKED"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {valid
                  ? "The certificate has not been revoked."
                  : `Revoked${certificate.revokedAt ? ` on ${formatDate(certificate.revokedAt, "medium")}` : ""}${certificate.revokeReason ? ` — ${certificate.revokeReason}` : ""}.`}
              </p>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Recipient</dt>
              <dd className="mt-1 font-medium">{certificate.recipientName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Certificate ID</dt>
              <dd className="mt-1 font-mono text-sm">{certificate.certId}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Type</dt>
              <dd className="mt-1">{certificate.type.replace("_", " ")}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Issued</dt>
              <dd className="mt-1 tabular-nums">{formatDate(certificate.issuedAt, "long")}</dd>
            </div>
            {certificate.eventTitle ? (
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Event</dt>
                <dd className="mt-1">{certificate.eventTitle}</dd>
              </div>
            ) : null}
          </dl>

          {certificate.pdfUrl && valid ? (
            <a
              href={`/api/certificates/${encodeURIComponent(certificate.certId)}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-block rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Download PDF ↗
            </a>
          ) : null}
        </div>
        <Link
          to="/verify"
          className="inline-block rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Verify another certificate
        </Link>
      </section>
    </div>
  );
}

/** Module 09 detail: QR landing page with authoritative VALID/REVOKED/NOT_FOUND status. */
export function VerifyDetailPage() {
  const { certId = "" } = useParams();
  const [state, setState] = useState<DetailState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const parsed = certIdSchema.safeParse(certId);
    if (!parsed.success) {
      setState({ kind: "not-found" });
      return () => {
        active = false;
      };
    }
    setState({ kind: "loading" });
    apiGet<dto.VerifyDto>(`/api/verify?certId=${encodeURIComponent(parsed.data)}`)
      .then((result) => {
        if (active) setState({ kind: "ready", result });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: certificateMessageFor(error, "Could not verify the certificate") });
      });
    return () => {
      active = false;
    };
  }, [certId, attempt]);

  return (
    <section className="space-y-8">
      {state.kind === "loading" ? <VerifyLoadingView /> : null}
      {state.kind === "error" ? (
        <VerifyErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "not-found" ? <VerifyNotFoundView rawId={certId} /> : null}
      {state.kind === "ready" ? <VerifyView result={state.result} rawId={certId} /> : null}
    </section>
  );
}
