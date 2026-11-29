import { useState, type FormEvent } from "react";
import { apiPost } from "../../shared/api/client";
import { ContactForm, contactMessageFor, contactPayload } from "./ContactForm";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";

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
    <div className="space-y-10">
      <PageHero
        eyebrow="Say hello"
        title="Contact us"
        description="Curious about membership, events or a collaboration? Drop us a note and the club team will get back to you."
      />

      <section aria-labelledby="contact-heading" className="space-y-5">
        <SectionTitle id="contact-heading">Send a message</SectionTitle>
        {sent ? (
          <p role="status" className="rounded-xl border border-primary/40 bg-card p-6 text-sm font-medium text-primary">
            Thanks — your message is with the club team.
          </p>
        ) : (
          <ContactForm busy={busy} error={error} onSubmit={(event) => void submit(event)} />
        )}
      </section>
    </div>
  );
}
