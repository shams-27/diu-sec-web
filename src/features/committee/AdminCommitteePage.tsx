import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto } from "../../shared/contracts";
import { CommitteeErrorView, committeeMessageFor } from "./CommitteePage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.CommitteeDto }
  | { kind: "error"; message: string };

type SessionDecision = "ARCHIVE" | "UNARCHIVE" | "SET_CURRENT";

const inputClass =
  "rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** One editable object drives the add-member form; empty means "create". */
export interface AdminCommitteeFormValues {
  id: string;
  sessionId: string;
  name: string;
  title: string;
  batch: string;
  photoUrl: string;
  socialLinks: string;
  order: string;
  year: string;
  label: string;
}

export const emptyCommitteeForm: AdminCommitteeFormValues = {
  id: "",
  sessionId: "",
  name: "",
  title: "",
  batch: "",
  photoUrl: "",
  socialLinks: "",
  order: "",
  year: "",
  label: "",
};

/** A-03 add-member panel: native fields; the parent posts the validated contract to the API. */
export function AdminCommitteeForm({
  sessions,
  values,
  canWrite = true,
  onField,
  onSaveMember,
  onUpload,
}: {
  sessions: readonly dto.SessionDto[];
  values: AdminCommitteeFormValues;
  canWrite?: boolean;
  onField?: (field: keyof AdminCommitteeFormValues, value: string) => void;
  onSaveMember?: (event: FormEvent<HTMLFormElement>) => void;
  onUpload?: (file: File) => void;
}) {
  const selected = sessions.find((entry) => entry.id === values.sessionId);
  void onField;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-heading text-2xl tracking-wide">Add a member</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSaveMember?.(event);
        }}
        className="mt-4 grid gap-3 sm:grid-cols-2"
      >
        <input type="hidden" name="sessionId" value={values.sessionId} />
        <input type="hidden" name="year" value={values.year || selected?.year || ""} />
        <input type="hidden" name="label" value={values.label || selected?.label || ""} />
        <input type="hidden" name="photoUrl" value={values.photoUrl} />
        <label className="text-xs font-medium">
          Name <input name="name" required defaultValue={values.name} className={`mt-1 w-full ${inputClass}`} />
        </label>
        <label className="text-xs font-medium">
          Title <input name="title" required defaultValue={values.title} className={`mt-1 w-full ${inputClass}`} />
        </label>
        <label className="text-xs font-medium">
          Batch <input name="batch" defaultValue={values.batch} className={`mt-1 w-full ${inputClass}`} />
        </label>
        <label className="text-xs font-medium">
          Order <input name="order" type="number" min={0} defaultValue={values.order} className={`mt-1 w-full ${inputClass}`} />
        </label>
        <label className="text-xs font-medium sm:col-span-2">
          Portrait (jpg/png/webp, ≤ 5 MB)
          <input
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className={`mt-1 w-full ${inputClass}`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload?.(file);
            }}
          />
        </label>
        <label className="text-xs font-medium sm:col-span-2">
          Social links JSON
          <input
            name="socialLinks"
            placeholder='{"linkedin":"https://…"}'
            defaultValue={values.socialLinks}
            className={`mt-1 w-full ${inputClass}`}
          />
        </label>
        <button
          type="submit"
          disabled={!canWrite}
          className="w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-2 disabled:opacity-60"
        >
          Add member
        </button>
      </form>
    </section>
  );
}

/** Drag rows or use the arrow buttons; the resulting ids are posted to the reorder API. */
export function CommitteeReorder({
  sessionId,
  items,
  onSave,
}: {
  sessionId: string;
  items: { id: string; name: string; title: string }[];
  onSave?: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState(items.map((item) => item.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const byId = new Map(items.map((item) => [item.id, item]));
  const itemIds = items.map((item) => item.id).join(",");

  useEffect(() => {
    setIds(itemIds ? itemIds.split(",") : []);
  }, [itemIds]);

  const move = (index: number, delta: number) => {
    const next = [...ids];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setIds(next);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave?.(ids);
      }}
      className="rounded-xl border border-border bg-card p-4"
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="ids" value={JSON.stringify(ids)} />
      <p className="text-sm font-semibold">Panel order</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Drag a row or use the arrow buttons (keyboard friendly), then save.
      </p>
      <ul className="mt-3 space-y-2">
        {ids.map((id, index) => (
          <li
            key={id}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData("text/plain", id);
              setDragging(id);
            }}
            onDragEnd={() => setDragging(null)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const source = event.dataTransfer.getData("text/plain") || dragging;
              setDragging(null);
              if (!source || source === id) return;
              const next = ids.filter((entry) => entry !== source);
              next.splice(next.indexOf(id), 0, source);
              setIds(next);
            }}
            className={`flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm ${
              dragging === id ? "opacity-60" : ""
            }`}
          >
            <GripVertical aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">
              <strong>{byId.get(id)?.name}</strong>
              <span className="ml-2 text-xs text-muted-foreground">{byId.get(id)?.title}</span>
            </span>
            <button
              type="button"
              onClick={() => move(index, -1)}
              aria-label={`Move ${byId.get(id)?.name} up`}
              className="rounded p-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowUp aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => move(index, 1)}
              aria-label={`Move ${byId.get(id)?.name} down`}
              className="rounded p-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowDown aria-hidden="true" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="submit"
        className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Save order
      </button>
    </form>
  );
}

/** A-03 panel table with inline edit, remove and a separate reorder control. */
export function AdminCommitteeRoster({
  members,
  session,
  onEdit,
  onDelete,
}: {
  members: readonly dto.CommitteeMemberDto[];
  session: dto.SessionDto;
  onEdit?: (form: FormData) => void;
  onDelete?: (id: string) => void;
}) {
  if (members.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No members in this panel yet — add the first one below.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-muted text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="px-3 py-2">Member</th>
            <th scope="col" className="px-3 py-2">Title</th>
            <th scope="col" className="px-3 py-2">Batch</th>
            <th scope="col" className="px-3 py-2">Edit</th>
            <th scope="col" className="px-3 py-2">Remove</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.id} className="border-t border-border align-top">
              <td className="px-3 py-2">
                {member.name}
                {member.photoUrl ? (
                  <span className="ml-2 text-xs text-primary">photo</span>
                ) : null}
              </td>
              <td className="px-3 py-2">{member.title}</td>
              <td className="px-3 py-2">{member.batch ?? "—"}</td>
              <td className="px-3 py-2">
                <details>
                  <summary className="cursor-pointer text-xs font-semibold text-primary">Edit</summary>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      onEdit?.(new FormData(event.currentTarget));
                    }}
                    className="mt-2 grid gap-2 sm:grid-cols-2"
                  >
                    <input type="hidden" name="id" value={member.id} />
                    <input type="hidden" name="sessionId" value={session.id} />
                    <input name="name" defaultValue={member.name} aria-label="Name" className={inputClass} />
                    <input name="title" defaultValue={member.title} aria-label="Title" className={inputClass} />
                    <input name="batch" defaultValue={member.batch ?? ""} aria-label="Batch" className={inputClass} />
                    <input name="order" type="number" min={0} defaultValue={member.order} aria-label="Order" className={inputClass} />
                    <input
                      name="photoUrl"
                      defaultValue={typeof member.photoUrl === "string" ? member.photoUrl : ""}
                      aria-label="Photo URL"
                      className={`${inputClass} sm:col-span-2`}
                    />
                    <input
                      name="socialLinks"
                      defaultValue={JSON.stringify(member.socialLinks ?? {})}
                      aria-label="Social links JSON"
                      className={`${inputClass} sm:col-span-2`}
                    />
                    <button type="submit" className={buttonClass}>Save</button>
                  </form>
                </details>
              </td>
              <td className="px-3 py-2">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    onDelete?.(member.id);
                  }}
                >
                  <input type="hidden" name="id" value={member.id} />
                  <button type="submit" className="text-xs font-semibold text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Remove
                  </button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A-03: session/member CRUD and ordering; API RBAC remains the authoritative guard. */
export function AdminCommitteePage() {
  const { state: sessionState } = useSession();
  const canWrite =
    sessionState.kind === "ready" &&
    (sessionState.user?.role === "SUPER_ADMIN" || sessionState.user?.role === "GENERAL_SECRETARY");

  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [searchParams, setSearchParams] = useSearchParams();
  const year = searchParams.get("year") ?? "";
  const [sessionId, setSessionId] = useState("");
  const [form, setForm] = useState<AdminCommitteeFormValues>(emptyCommitteeForm);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<dto.CommitteeDto>("/api/admin/committee")
      .then((data) => {
        if (active) setState({ kind: "ready", data });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: committeeMessageFor(error, "Could not load the committee") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const sessions = state.kind === "ready" ? state.data.sessions : [];
  const allMembers = state.kind === "ready" ? state.data.members : [];
  const selected =
    sessions.find((entry) => String(entry.year) === year) ??
    sessions.find((entry) => entry.id === sessionId) ??
    sessions.find((entry) => entry.isCurrent) ??
    sessions[0];
  const members = selected
    ? allMembers.filter((member) => member.sessionId === selected.id).sort((a, b) => a.order - b.order)
    : [];

  function reload() {
    setAttempt((value) => value + 1);
  }

  function change(field: keyof AdminCommitteeFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function socialLinksFrom(formData: FormData): Record<string, string> | null {
    const raw = String(formData.get("socialLinks") ?? "").trim();
    if (!raw) return {};
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not an object");
      return Object.fromEntries(
        Object.entries(parsed).map(([key, value]) => [key, String(value)]),
      );
    } catch {
      setActionError("Social links must be a JSON object.");
      return null;
    }
  }

  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setActionError(null);
    try {
      const created = await apiPost<dto.SessionDto>("/api/admin/committee/sessions", {
        year: Number(values.get("year")),
        label: String(values.get("label") ?? ""),
      });
      setSearchParams({});
      setSessionId(created.id);
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not create the session"));
    } finally {
      setBusy(false);
    }
  }

  async function saveMember(formData: FormData) {
    if (!canWrite || !selected) return;
    const socialLinks = socialLinksFrom(formData);
    if (!socialLinks) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/committee", {
        id: String(formData.get("id") ?? "") || undefined,
        sessionId: selected.id,
        name: String(formData.get("name") ?? ""),
        title: String(formData.get("title") ?? ""),
        batch: String(formData.get("batch") ?? ""),
        photoUrl: String(formData.get("photoUrl") ?? ""),
        socialLinks: Object.keys(socialLinks).length ? socialLinks : null,
        order: Number(formData.get("order") ?? 0),
      });
      setForm(emptyCommitteeForm);
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not save the member"));
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    setActionError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the image"));
        reader.readAsDataURL(file);
      });
      const uploaded = await apiPost<{ photoUrl: string }>("/api/admin/committee/photo", { dataUrl });
      change("photoUrl", uploaded.photoUrl);
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not upload the portrait"));
    } finally {
      setBusy(false);
    }
  }

  async function reorder(ids: string[]) {
    if (!canWrite || !selected) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/committee/reorder", { sessionId: selected.id, ids });
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not reorder members"));
    } finally {
      setBusy(false);
    }
  }

  async function onSessionDecision(target: dto.SessionDto, decision: SessionDecision) {
    if (!canWrite) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/committee/sessions/${encodeURIComponent(target.id)}`, { decision });
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not update the session"));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!canWrite) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/committee/${encodeURIComponent(id)}/delete`, {});
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not delete the member"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-03</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Committee &amp; sessions</h1>
        <p className="mt-2 text-sm text-muted-foreground">Manage panels, portraits, titles and display order.</p>
      </div>

      {actionError ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}

      {state.kind === "error" ? <CommitteeErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "loading" ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading committee…</span>
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-24 animate-pulse rounded-xl border border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "ready" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            <form
              onSubmit={(event) => void createSession(event)}
              className="space-y-3 rounded-xl border border-border bg-card p-4"
            >
              <p className="text-sm font-semibold">New session</p>
              <label className="block text-xs font-medium">
                Year
                <input name="year" type="number" min={2000} max={2100} required className={`mt-1 w-full ${inputClass}`} />
              </label>
              <label className="block text-xs font-medium">
                Label
                <input name="label" required maxLength={100} placeholder="2027 Executive Committee" className={`mt-1 w-full ${inputClass}`} />
              </label>
              <button
                type="submit"
                disabled={!canWrite}
                className="w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                Create session
              </button>
            </form>

            {sessions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No sessions yet. Create one to start building a panel.
              </p>
            ) : (
              <ul className="space-y-3">
                {sessions.map((entry) => (
                  <li key={entry.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-heading text-xl">{entry.year}</p>
                        <p className="text-xs text-muted-foreground">
                          {allMembers.filter((member) => member.sessionId === entry.id).length} members{" "}
                          {entry.isCurrent ? "· current" : ""} {entry.archived ? "· archived" : ""}
                        </p>
                      </div>
                      <a
                        href={`/admin/committee?year=${entry.year}`}
                        onClick={(event) => {
                          event.preventDefault();
                          setSearchParams({ year: String(entry.year) });
                          setSessionId(entry.id);
                        }}
                        className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        Select
                      </a>
                    </div>
                    {entry.id === selected?.id ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {[
                          ["SET_CURRENT", "Make current"],
                          [entry.archived ? "UNARCHIVE" : "ARCHIVE", entry.archived ? "Unarchive" : "Archive"],
                        ].map(([decision, label]) => (
                          <button
                            key={decision}
                            type="button"
                            disabled={!canWrite || busy}
                            onClick={() => void onSessionDecision(entry, decision as SessionDecision)}
                            className={buttonClass}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="min-w-0 space-y-6">
            {selected ? (
              <>
                <section className="space-y-4">
                  <h2 className="font-heading text-2xl tracking-wide">{selected.label}</h2>
                  <AdminCommitteeRoster
                    members={members}
                    session={selected}
                    onEdit={(values) => void saveMember(values)}
                    onDelete={(id) => void onDelete(id)}
                  />
                  <CommitteeReorder
                    key={selected.id}
                    sessionId={selected.id}
                    items={members.map((member) => ({ id: member.id, name: member.name, title: member.title }))}
                    onSave={(ids) => void reorder(ids)}
                  />
                </section>
                <AdminCommitteeForm
                  sessions={sessions}
                  values={{ ...form, sessionId: form.sessionId || selected.id, order: form.order || String(members.length) }}
                  canWrite={canWrite}
                  onField={change}
                  onSaveMember={(event) => void saveMember(new FormData(event.currentTarget))}
                  onUpload={(file) => void upload(file)}
                />
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Select or create a session to manage its members.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
