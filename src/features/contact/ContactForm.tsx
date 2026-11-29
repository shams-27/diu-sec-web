import type { FormEvent } from "react";
import { ApiError } from "../../shared/api/client";

const fieldClass =
  "mt-2 w-full border-2 border-foreground bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";

/** Only the three schema fields leave the browser; the hidden honeypot is always empty. */
export function contactPayload(values: FormData) {
  function field(key: string): string {
    return String(values.get(key) ?? "").trim();
  }
  return {
    name: field("name"),
    email: field("email"),
    message: field("message"),
    website: "",
  };
}

export function contactMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** Presentational form: the page owns the request, pending flag and result message. */
export function ContactForm({
  busy = false,
  error = "",
  onSubmit,
}: {
  busy?: boolean;
  error?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5 sm:p-6" aria-label="Contact form">
      <label className={labelClass}>
        Name
        <input name="name" required minLength={2} maxLength={100} autoComplete="name" className={fieldClass} />
      </label>
      <label className={labelClass}>
        DIU email
        <input name="email" type="email" required autoComplete="email" className={fieldClass} />
      </label>
      <label className={labelClass}>
        Message
        <textarea name="message" required minLength={10} maxLength={2000} rows={5} className={fieldClass} />
      </label>
      <input type="hidden" name="website" value="" tabIndex={-1} aria-hidden="true" />
      <button
        type="submit"
        disabled={busy}
        className="border-2 border-foreground bg-primary px-6 py-3 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send message"}
      </button>
      <p role="alert" aria-live="assertive" className="text-sm text-destructive">{error}</p>
    </form>
  );
}
