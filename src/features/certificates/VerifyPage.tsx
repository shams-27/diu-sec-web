import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { certIdSchema } from "@diu-sec/contracts";
import { ApiError } from "../../shared/api/client";

export function certificateMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** The shared certId schema trims/capitalises, so links always use the canonical ID. */
export function lookupPath(raw: string): string | null {
  const parsed = certIdSchema.safeParse(raw);
  return parsed.success ? `/verify/${encodeURIComponent(parsed.data)}` : null;
}

export function submitLookup(raw: string, navigate: (path: string) => void): boolean {
  const path = lookupPath(raw);
  if (!path) return false;
  navigate(path);
  return true;
}

export function LookupForm({
  error,
  onSubmit,
}: {
  error?: string | null;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5 sm:p-6" aria-label="Certificate lookup">
      <h2 className="font-heading text-2xl tracking-wide">Find a certificate</h2>
      <label className="block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground" htmlFor="verify-cert-id">
        Certificate ID
        <input
          id="verify-cert-id"
          name="certId"
          required
          autoComplete="off"
          placeholder="DIU-SEC-CERT-XXXXXX"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "verify-lookup-error" : undefined}
          className="mt-2 w-full border-2 border-foreground bg-background px-3 py-2 font-mono text-sm uppercase"
        />
      </label>
      {error ? (
        <p id="verify-lookup-error" className="border-2 border-destructive p-3 font-semibold text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
      >
        Verify
      </button>
    </form>
  );
}

export function VerifyLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading certificate…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-20 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function VerifyErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not verify the certificate: {message}</p>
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

/** Module 09 lookup: validation happens here so malformed IDs never reach the API. */
export function VerifyPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const raw = String(new FormData(formEvent.currentTarget).get("certId") ?? "");
    setError(submitLookup(raw, navigate) ? null : "Invalid certificate ID");
  }

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">09</p>
        <h1 className="page-title mt-2">Certificate verification</h1>
        <p className="lead-text mt-4">
          Enter the ID printed on a DIU SEC certificate, or scan its QR code, to confirm it is genuine.
        </p>
      </header>
      <LookupForm error={error} onSubmit={submit} />
    </section>
  );
}
