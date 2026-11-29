import { SPONSOR_KINDS } from "@diu-sec/contracts";
import { Handshake } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { PartnersErrorView, PartnersLoadingView, partnersMessageFor } from "./PartnersPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; sponsors: dto.SponsorDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
    <form
      onSubmit={onSubmit}
      className={sponsor ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={`${sponsor ? "Edit" : "Add"} entry`}
    >
      <input type="hidden" name="id" value={sponsor?.id ?? ""} />
      {sponsor?.logoUrl ? <input type="hidden" name="logoUrl" value={sponsor.logoUrl} /> : null}
      <label className="text-xs font-medium">
        Kind
        <select
          name="kind"
          defaultValue={sponsor?.kind ?? "PARTNER"}
          disabled={busy}
          className={inputClass}
        >
          {SPONSOR_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium">
        Name
        <input
          name="name"
          required
          minLength={2}
          maxLength={150}
          defaultValue={sponsor?.name ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Logo (optional)
        <input
          name="logo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Website URL (optional)
        <input
          name="websiteUrl"
          type="url"
          placeholder="https://..."
          defaultValue={sponsor?.websiteUrl ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Tier (optional)
        <input
          name="tier"
          maxLength={50}
          defaultValue={sponsor?.tier ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Bio (optional)
        <textarea
          name="bio"
          rows={2}
          maxLength={500}
          defaultValue={sponsor?.bio ?? ""}
          disabled={busy}
          className={inputClass}
        />
      </label>
      <label className="text-xs font-medium">
        Order
        <input
          name="order"
          type="number"
          min={0}
          max={9999}
          defaultValue={sponsor?.order ?? 0}
          disabled={busy}
          className={inputClass}
        />
      </label>
      {sponsor ? (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          The current logo is kept unless you choose a new file.
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className={`${sponsor ? buttonClass : primaryButtonClass} sm:col-span-2`}
      >
        {busy ? "Saving…" : sponsor ? "Save entry" : "Add entry"}
      </button>
    </form>
  );
}

/** A-11: manage partners, sponsors and faculty advisors; the API enforces the role on every read and write. */
export function AdminSponsorsPage() {
  const { state: session } = useSession();
  const canWrite = canWriteSponsors(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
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
      reload();
    } catch (error) {
      setActionError(partnersMessageFor(error, "Could not save the sponsor"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-11</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Partners &amp; sponsors</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage industry partners, sponsors and faculty advisors from the Dept. of SWE.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">Add an entry</h2>
            <AdminSponsorForm canWrite={canWrite} busy={busy} onSubmit={(event) => void save(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Handshake aria-hidden className="h-5 w-5 text-primary" />
              Partners, sponsors &amp; advisors
            </h2>
            {state.sponsors.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No entries yet. Add the first one above.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-muted text-xs uppercase tracking-wide">
                    <tr>
                      <th scope="col" className="px-3 py-2">Name</th>
                      <th scope="col" className="px-3 py-2">Kind</th>
                      <th scope="col" className="px-3 py-2">Tier</th>
                      <th scope="col" className="px-3 py-2">Website</th>
                      <th scope="col" className="px-3 py-2">Order</th>
                      <th scope="col" className="px-3 py-2">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.sponsors.map((sponsor) => (
                      <tr key={sponsor.id} className="border-t border-border align-top">
                        <td className="max-w-[280px] px-3 py-2">
                          <p className="font-medium">{sponsor.name}</p>
                          {sponsor.logoUrl ? (
                            <a
                              href={sponsor.logoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-block text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Logo
                            </a>
                          ) : null}
                          {sponsor.bio ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{sponsor.bio}</p> : null}
                        </td>
                        <td className="px-3 py-2"><span className="pill">{sponsor.kind}</span></td>
                        <td className="px-3 py-2">{sponsor.tier ?? "—"}</td>
                        <td className="px-3 py-2">
                          {sponsor.websiteUrl ? (
                            <a
                              href={sponsor.websiteUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="break-all text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              Open link
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">{sponsor.order}</td>
                        <td className="min-w-[320px] px-3 py-2">
                          <details>
                            <summary className="cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              Edit entry
                            </summary>
                            <AdminSponsorForm
                              sponsor={sponsor}
                              canWrite={canWrite}
                              busy={busy}
                              onSubmit={(event) => void save(event)}
                            />
                          </details>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
