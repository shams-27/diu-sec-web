import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { certIdSchema } from "@diu-sec/contracts";
import { ApiError } from "../../shared/api/client";
import { PageHero } from "../../shared/ui/PageHero";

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

const inputClass =
  "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2.5 font-mono text-sm uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function LookupForm({
  error,
  value = "",
  onSubmit,
}: {
  error?: string | null;
  value?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <form action="/verify" method="get" onSubmit={onSubmit} className="space-y-4">
        <label className="block text-xs font-medium">
          Certificate ID
          <input
            name="certId"
            defaultValue={value}
            placeholder="DIU-SEC-CERT-A1B2C3"
            required
            className={inputClass}
          />
        </label>
        {error ? (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="w-full rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Verify certificate
        </button>
      </form>
      <p className="mt-4 text-xs text-muted-foreground">
        Format: <code className="font-mono">DIU-SEC-CERT-</code> followed by at least four letters or digits.
      </p>
    </section>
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
    setError(
      submitLookup(raw, navigate)
        ? null
        : "That ID does not match the DIU SEC certificate format.",
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <PageHero
        eyebrow="Trust, verified"
        title="Check a certificate"
        description="Every DIU SEC certificate carries a unique ID and a QR code. Enter the ID below to see its current status."
      />
      <LookupForm error={error} onSubmit={submit} />
    </div>
  );
}
