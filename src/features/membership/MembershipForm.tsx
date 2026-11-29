import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { memberApplicationSchema } from "@diu-sec/contracts";
import { apiPost } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";

interface SubmitResult {
  memberId: string;
  member: dto.MemberPublicDto;
}

const fieldClass =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Module 04: the server validates again; this only gives immediate inline feedback. */
export function MembershipForm({ wings }: { wings: dto.WingOptionDto[] }) {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    studentId: "",
    email: "",
    batch: "",
    phone: "",
    wingPrefId: "",
    website: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const onChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!memberApplicationSchema.safeParse(values).success) {
      setError("Please check your details. Student IDs use format XXX-35-XXX and email must be institutional.");
      return;
    }
    setBusy(true);
    try {
      const result = await apiPost<SubmitResult>("/api/members", values);
      if (!result.memberId) {
        setError("We could not record that application. Please check your details and try again.");
        return;
      }
      navigate(`/join/${result.memberId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to submit your application. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5 rounded-xl border border-border bg-card p-5 sm:p-7 md:grid-cols-2">
      <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label htmlFor="join-website">Website</label>
        <input
          id="join-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={onChange}
        />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="name" className="text-sm font-medium">
          Full name
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          value={values.name}
          onChange={onChange}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor="studentId" className="text-sm font-medium">
          DIU SWE student ID
        </label>
        <input
          id="studentId"
          name="studentId"
          placeholder="221-35-123"
          required
          value={values.studentId}
          onChange={onChange}
          className={fieldClass}
        />
        <p className="mt-1 text-xs text-muted-foreground">Format XXX-35-XXX</p>
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Institutional email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@diu.edu.bd"
          required
          value={values.email}
          onChange={onChange}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor="batch" className="text-sm font-medium">
          Batch <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="batch"
          name="batch"
          maxLength={10}
          value={values.batch}
          onChange={onChange}
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor="phone" className="text-sm font-medium">
          Phone <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          maxLength={20}
          value={values.phone}
          onChange={onChange}
          className={fieldClass}
        />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="wingPrefId" className="text-sm font-medium">
          Preferred wing <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <select
          id="wingPrefId"
          name="wingPrefId"
          value={values.wingPrefId}
          onChange={onChange}
          className={fieldClass}
        >
          <option value="">No preference yet</option>
          {wings.map((wing) => (
            <option key={wing.id} value={wing.id}>
              {wing.name}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive md:col-span-2"
        >
          {error}
        </p>
      ) : null}
      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={busy}
          className="group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground hover:bg-primary/80 h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 w-full sm:w-auto"
        >
          {busy ? "Submitting…" : "Apply and get my ID card"}
        </button>
      </div>
    </form>
  );
}
