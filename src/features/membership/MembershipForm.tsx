import { useState, type FormEvent } from "react";
import { apiPost } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { MemberIdCard, type MemberCardData } from "./MemberIdCard";

interface SubmitResult {
  memberId: string;
  cardToken: string;
  member: dto.MemberPublicDto;
}

const fieldClass =
  "w-full border-2 border-foreground bg-card px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const labelClass = "block font-mono text-xs font-bold uppercase tracking-widest";

export function MembershipForm({ wings }: { wings: dto.WingOptionDto[] }) {
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [batch, setBatch] = useState("");
  const [phone, setPhone] = useState("");
  const [wingPrefId, setWingPrefId] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [card, setCard] = useState<MemberCardData | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiPost<SubmitResult>("/api/members", {
        name,
        studentId,
        email,
        batch,
        phone,
        wingPrefId,
        website,
      });
      if (!result.memberId) {
        setError("We could not record that application. Please check your details and try again.");
        return;
      }
      const wingName = wings.find((wing) => wing.id === result.member.wingPrefId)?.name ?? "General";
      setCard({ ...result.member, memberId: result.memberId, cardToken: result.cardToken, batch, wingName });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to submit your application. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (card) return <MemberIdCard member={card} />;

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="member-name" className={labelClass}>Full name</label>
        <input id="member-name" name="name" className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="name" />
      </div>
      <div>
        <label htmlFor="member-student-id" className={labelClass}>Student ID</label>
        <input id="member-student-id" name="studentId" className={fieldClass} value={studentId} onChange={(event) => setStudentId(event.target.value)} required placeholder="221-35-123" />
      </div>
      <div>
        <label htmlFor="member-email" className={labelClass}>DIU email</label>
        <input id="member-email" name="email" type="email" className={fieldClass} value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
      </div>
      <div>
        <label htmlFor="member-batch" className={labelClass}>Batch (optional)</label>
        <input id="member-batch" name="batch" className={fieldClass} value={batch} onChange={(event) => setBatch(event.target.value)} maxLength={10} />
      </div>
      <div>
        <label htmlFor="member-phone" className={labelClass}>Phone (optional)</label>
        <input id="member-phone" name="phone" className={fieldClass} value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={20} autoComplete="tel" />
      </div>
      <div>
        <label htmlFor="member-wing" className={labelClass}>Preferred wing (optional)</label>
        <select id="member-wing" name="wingPrefId" className={fieldClass} value={wingPrefId} onChange={(event) => setWingPrefId(event.target.value)}>
          <option value="">No preference</option>
          {wings.map((wing) => (
            <option key={wing.id} value={wing.id}>{wing.name}</option>
          ))}
        </select>
      </div>
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="member-website">Website</label>
        <input id="member-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="border-2 border-foreground bg-primary px-6 py-3 font-mono text-sm font-bold uppercase tracking-widest text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {busy ? "Submitting…" : "Join DIU SEC"}
        </button>
        <p role="alert" aria-live="assertive" className="mt-3 text-sm text-destructive">{error}</p>
      </div>
    </form>
  );
}
