import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { certIdSchema } from "@diu-sec/contracts";
import { apiGet } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { certificateMessageFor, VerifyErrorView, VerifyLoadingView } from "./VerifyPage";

type DetailState =
  | { kind: "loading" }
  | { kind: "ready"; result: dto.VerifyDto }
  | { kind: "error"; message: string };

export function VerifyView({ result }: { result: dto.VerifyDto }) {
  const certificate = result.certificate;
  const labels: Record<dto.VerifyDto["status"], string> = {
    VALID: "VALID",
    REVOKED: "REVOKED",
    NOT_FOUND: "NOT FOUND",
  };

  return (
    <article className="space-y-6">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <a href="/verify" className="link-underline font-mono text-xs font-semibold uppercase tracking-wide text-primary">
          ← Another certificate
        </a>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="pill">{labels[result.status]}</span>
          {certificate ? <span className="pill">{certificate.type}</span> : null}
        </div>
        <h1 className="page-title mt-3">
          {certificate ? certificate.recipientName : "Certificate not found"}
        </h1>
        <p className="lead-text mt-3">
          {result.status === "VALID"
            ? "This certificate was issued by DIU SEC and is currently valid."
            : result.status === "REVOKED"
              ? "This certificate has been revoked and is no longer valid."
              : "No certificate matches this ID. Check the ID and try again."}
        </p>
      </header>

      {certificate ? (
        <section className="space-y-4 border-2 border-foreground bg-card p-5 sm:p-6" aria-label="Certificate details">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">Certificate ID</dt>
              <dd className="mt-1 font-mono">{certificate.certId}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">Issued</dt>
              <dd className="mt-1">{certificate.issuedAt.slice(0, 10)}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">Event</dt>
              <dd className="mt-1">{certificate.eventTitle ?? "General issuance"}</dd>
            </div>
          </dl>
          {certificate.pdfUrl ? (
            <a
              href={`/api/certificates/${encodeURIComponent(certificate.certId)}/pdf`}
              download={`${certificate.certId}.pdf`}
              className="inline-flex border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
            >
              Download PDF
            </a>
          ) : null}
        </section>
      ) : null}
    </article>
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
      setState({ kind: "error", message: "Invalid certificate ID" });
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
        <VerifyErrorView
          message={state.message}
          onRetry={state.message === "Invalid certificate ID" ? undefined : () => setAttempt((value) => value + 1)}
        />
      ) : null}
      {state.kind === "ready" ? <VerifyView result={state.result} /> : null}
    </section>
  );
}
