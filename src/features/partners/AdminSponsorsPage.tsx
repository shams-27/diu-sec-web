import { SPONSOR_KINDS } from "@diu-sec/contracts";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { PartnersErrorView, PartnersLoadingView, partnersMessageFor } from "./PartnersPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; sponsors: dto.SponsorDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-11 permissions are re-checked by the API on every read and write. */
export function canWriteSponsors(user: SessionUser | null): boolean {
  if (!user) return false;
  return user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY";
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

/** Data URLs are what the API's image upload accepts; no logo means keep the stored URL. */
export function readLogoDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the logo"));
    reader.readAsDataURL(file);
  });
}

/** A-11 editor: an omitted logo leaves the stored URL untouched; a hidden id selects an existing sponsor. */
export function AdminSponsorForm({
  sponsor,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  sponsor?: dto.SponsorDto | null;
  canWrite?: boolean;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) {
    return (
      <p className="border-2 border-border bg-muted p-4 font-mono text-xs uppercase tracking-wide" role="status">
        Read only
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Sponsor editor">
      <h2 className="font-heading text-2xl tracking-wide">{sponsor ? "Edit sponsor" : "Add sponsor"}</h2>
      <input type="hidden" name="id" value={sponsor?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Kind
          <select name="kind" defaultValue={sponsor?.kind ?? "PARTNER"} className={fieldClass}>
            {SPONSOR_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Name
          <input name="name" required minLength={2} maxLength={150} defaultValue={sponsor?.name ?? ""} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        Logo (optional)
        <input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full text-sm" />
      </label>
      <label className={labelClass}>
        Website URL (optional)
        <input name="websiteUrl" type="url" defaultValue={sponsor?.websiteUrl ?? ""} className={fieldClass} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Tier (optional)
          <input name="tier" maxLength={50} defaultValue={sponsor?.tier ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Order
          <input name="order" type="number" min={0} max={9999} defaultValue={sponsor?.order ?? 0} className={fieldClass} />
        </label>
      </div>
      <label className={labelClass}>
        Bio (optional)
        <textarea name="bio" rows={3} maxLength={500} defaultValue={sponsor?.bio ?? ""} className={fieldClass} />
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : sponsor ? "Save sponsor" : "Add sponsor"}
      </button>
    </form>
  );
}

/** A-11: manage partners, sponsors and faculty advisors; the API enforces the role on every read and write. */
export function AdminSponsorsPage() {
  const { state: session } = useSession();
  const canWrite = canWriteSponsors(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.SponsorDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<dto.SponsorPageDto>("/api/admin/sponsors")
      .then((data) => {
        if (active) setState({ kind: "ready", sponsors: data.sponsors });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: partnersMessageFor(error, "Could not load sponsors") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    const id = field(values, "id");
    const file = values.get("logo");
    setBusy(true);
    setActionError(null);
    try {
      const logo = file instanceof File && file.size > 0 ? await readLogoDataUrl(file) : null;
      await apiPost("/api/admin/sponsors", {
        ...(id ? { id } : {}),
        kind: field(values, "kind"),
        name: field(values, "name"),
        ...(logo ? { logo } : {}),
        websiteUrl: field(values, "websiteUrl"),
        tier: field(values, "tier"),
        bio: field(values, "bio"),
        order: Number(field(values, "order") || "0"),
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(partnersMessageFor(error, "Could not save the sponsor"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-11</p>
        <h1 className="section-title mt-2">Sponsors &amp; partners</h1>
        <p className="lead-text mt-3">Manage industry partners, sponsors and faculty advisors.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <PartnersLoadingView /> : null}
      {state.kind === "error" ? <PartnersErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminSponsorForm
            key={selected?.id ?? "new"}
            sponsor={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void save(event)}
          />

          <section className="space-y-3" aria-labelledby="admin-sponsors-title">
            <h2 id="admin-sponsors-title" className="font-heading text-2xl tracking-wide">
              All sponsors
            </h2>
            {state.sponsors.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No sponsors yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.sponsors.map((sponsor) => (
                  <li key={sponsor.id} className="space-y-2 border-2 border-foreground bg-card p-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{sponsor.name}</p>
                        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {sponsor.kind} · {sponsor.tier ?? "No tier"} · {sponsor.order}
                        </p>
                      </div>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => setSelected(sponsor)}
                          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
                        >
                          Edit
                        </button>
                      ) : null}
                    </div>
                    {sponsor.websiteUrl ? (
                      <a href={sponsor.websiteUrl} target="_blank" rel="noreferrer" className="link-underline text-primary">
                        Visit website
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}
