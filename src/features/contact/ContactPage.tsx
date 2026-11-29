import { useState, type FormEvent } from "react";
import { apiPost } from "../../shared/api/client";
import { ContactForm, contactMessageFor, contactPayload } from "./ContactForm";

/** Module 14: public contact form; the API rate-limits, validates, stores and audits messages. */
export function ContactPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await apiPost("/api/contact", contactPayload(new FormData(form)));
      form.reset();
      setSent(true);
    } catch (caught) {
      setError(contactMessageFor(caught, "Could not send your message"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">14 · Contact</p>
        <h1 className="page-title mt-2">Contact us</h1>
        <p className="lead-text mt-4">Questions about membership, events or the club? Send us a message.</p>
      </header>

      <ContactForm busy={busy} error={error} onSubmit={(event) => void submit(event)} />
      {sent ? (
        <p className="border-2 border-foreground bg-card p-5 font-semibold" role="status">
          Thanks — your message has been sent.
        </p>
      ) : null}
    </section>
  );
}
