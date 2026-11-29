import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto } from "../../shared/contracts";
import { CommitteeErrorView, CommitteeYearFilter, committeeMessageFor } from "./CommitteePage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; data: dto.CommitteeDto }
  | { kind: "error"; message: string };

type SessionDecision = "ARCHIVE" | "UNARCHIVE" | "SET_CURRENT";

const SESSION_ACTIONS: readonly { decision: SessionDecision; label: string }[] = [
  { decision: "ARCHIVE", label: "Archive" },
  { decision: "UNARCHIVE", label: "Unarchive" },
  { decision: "SET_CURRENT", label: "Set current" },
];

/** One editable object drives both native forms; empty means "create". */
export interface AdminCommitteeFormValues {
  id: string;
  sessionId: string;
  name: string;
  title: string;
  batch: string;
  photoUrl: string;
  githubUrl: string;
  linkedinUrl: string;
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
  githubUrl: "",
  linkedinUrl: "",
  order: "",
  year: "",
  label: "",
};

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** A-03 forms: session creation plus member add/edit with a portrait upload. */
export function AdminCommitteeForm({
  sessions,
  values,
  canWrite = true,
  onField,
  onCreateSession,
  onSaveMember,
  onUpload,
  onCancel,
}: {
  sessions: readonly dto.SessionDto[];
  values: AdminCommitteeFormValues;
  canWrite?: boolean;
  onField?: (field: keyof AdminCommitteeFormValues, value: string) => void;
  onCreateSession?: (event: FormEvent<HTMLFormElement>) => void;
  onSaveMember?: (event: FormEvent<HTMLFormElement>) => void;
  onUpload?: (file: File) => void;
  onCancel?: () => void;
}) {
  return (
    <section className="grid gap-6 lg:grid-cols-2" aria-label="Committee editor">
      <form onSubmit={onCreateSession} className="space-y-4 border-2 border-foreground bg-card p-5">
        <h2 className="font-heading text-2xl tracking-wide">Executive session</h2>
        <label className={labelClass}>
          Year
          <input
            name="year"
            type="number"
            min={2000}
            max={2100}
            required
            disabled={!canWrite}
            value={values.year}
            onChange={(event) => onField?.("year", event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Label
          <input
            name="label"
            required
            disabled={!canWrite}
            value={values.label}
            onChange={(event) => onField?.("label", event.target.value)}
            className={fieldClass}
          />
        </label>
        <button type="submit" disabled={!canWrite || !onCreateSession} className={buttonClass}>
          Add session
        </button>
      </form>

      <form onSubmit={onSaveMember} className="space-y-4 border-2 border-foreground bg-card p-5">
        <h2 className="font-heading text-2xl tracking-wide">{values.id ? "Edit member" : "Add member"}</h2>
        <label className={labelClass}>
          Session
          <select
            name="sessionId"
            required
            disabled={!canWrite}
            value={values.sessionId}
            onChange={(event) => onField?.("sessionId", event.target.value)}
            className={fieldClass}
          >
            <option value="">Choose a session</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.year} — {session.label}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Name
            <input
              name="name"
              required
              disabled={!canWrite}
              value={values.name}
              onChange={(event) => onField?.("name", event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Title
            <input
              name="title"
              required
              disabled={!canWrite}
              value={values.title}
              onChange={(event) => onField?.("title", event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Batch
            <input
              name="batch"
              disabled={!canWrite}
              value={values.batch}
              onChange={(event) => onField?.("batch", event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Order
            <input
              name="order"
              type="number"
              min={0}
              disabled={!canWrite}
              value={values.order}
              onChange={(event) => onField?.("order", event.target.value)}
              className={fieldClass}
            />
          </label>
        </div>
        <label className={labelClass}>
          Photo URL
          <input
            name="photoUrl"
            disabled={!canWrite}
            value={values.photoUrl}
            onChange={(event) => onField?.("photoUrl", event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          Portrait
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={!canWrite}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload?.(file);
            }}
            className="mt-2 w-full text-sm disabled:opacity-60"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            GitHub URL
            <input
              name="githubUrl"
              type="url"
              disabled={!canWrite}
              value={values.githubUrl}
              onChange={(event) => onField?.("githubUrl", event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            LinkedIn URL
            <input
              name="linkedinUrl"
              type="url"
              disabled={!canWrite}
              value={values.linkedinUrl}
              onChange={(event) => onField?.("linkedinUrl", event.target.value)}
              className={fieldClass}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={!canWrite || !onSaveMember} className={buttonClass}>
            {values.id ? "Save member" : "Add member"}
          </button>
          {values.id && onCancel ? (
            <button type="button" onClick={onCancel} className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide">
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}

/** A-03 roster: up/down buttons post the whole ordered id list for the active session. */
export function AdminCommitteeRoster({
  members,
  canWrite = true,
  onEdit,
  onDelete,
  onMove,
}: {
  members: readonly dto.CommitteeMemberDto[];
  canWrite?: boolean;
  onEdit?: (member: dto.CommitteeMemberDto) => void;
  onDelete?: (id: string) => void;
  onMove?: (id: string, offset: -1 | 1) => void;
}) {
  if (members.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No committee members in this session.
      </p>
    );
  }

  return (
    <ol className="stagger-in space-y-3" aria-label="Reorder committee members">
      {members.map((member, index) => (
        <li key={member.id} className="flex flex-wrap items-center gap-4 border-2 border-foreground bg-card p-4">
          <span className="font-mono text-sm text-muted-foreground">{index + 1}</span>
          <div className="min-w-48 flex-1">
            <p className="font-semibold">{member.name}</p>
            <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
              {member.title} · {member.batch ?? "No batch"}
            </p>
          </div>
          {canWrite ? (
            <div className="flex flex-wrap gap-2">
              {onMove ? (
                <>
                  <button
                    type="button"
                    aria-label={`Move ${member.name} up`}
                    disabled={index === 0}
                    onClick={() => onMove(member.id, -1)}
                    className="border-2 border-foreground bg-card px-3 py-1 font-mono text-sm disabled:opacity-50"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${member.name} down`}
                    disabled={index === members.length - 1}
                    onClick={() => onMove(member.id, 1)}
                    className="border-2 border-foreground bg-card px-3 py-1 font-mono text-sm disabled:opacity-50"
                  >
                    ↓
                  </button>
                </>
              ) : null}
              {onEdit ? (
                <button type="button" onClick={() => onEdit(member)} className={buttonClass}>
                  Edit
                </button>
              ) : null}
              {onDelete ? (
                <button
                  type="button"
                  aria-label={`Delete ${member.name}`}
                  onClick={() => onDelete(member.id)}
                  className="border-2 border-destructive bg-card px-3 py-1 font-mono text-sm font-semibold uppercase tracking-wide text-destructive"
                >
                  Delete
                </button>
              ) : null}
            </div>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">Read only</span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** A-03: session/member CRUD and ordering; API RBAC remains the authoritative guard. */
export function AdminCommitteePage() {
  const { state: session } = useSession();
  const canWrite =
    session.kind === "ready" &&
    (session.user?.role === "SUPER_ADMIN" || session.user?.role === "GENERAL_SECRETARY");

  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [year, setYear] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [form, setForm] = useState<AdminCommitteeFormValues>(emptyCommitteeForm);
  const [editing, setEditing] = useState<dto.CommitteeMemberDto | null>(null);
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
  const years = [...new Set(sessions.map((entry) => entry.year))].sort((a, b) => b - a);
  const visibleSessions = sessions.filter((entry) => !year || String(entry.year) === year);
  const activeSessionId =
    sessionId && visibleSessions.some((entry) => entry.id === sessionId)
      ? sessionId
      : (visibleSessions[0]?.id ?? "");
  const members =
    state.kind === "ready"
      ? state.data.members
          .filter((member) => member.sessionId === activeSessionId)
          .sort((a, b) => a.order - b.order)
      : [];

  function reload() {
    setAttempt((value) => value + 1);
  }

  function change(field: keyof AdminCommitteeFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function resetForm() {
    setForm(emptyCommitteeForm);
    setEditing(null);
  }

  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    setBusy(true);
    setActionError(null);
    try {
      const created = await apiPost<dto.SessionDto>("/api/admin/committee/sessions", {
        year: Number(form.year),
        label: form.label,
      });
      setForm(emptyCommitteeForm);
      setYear("");
      setSessionId(created.id);
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not create the session"));
    } finally {
      setBusy(false);
    }
  }

  async function saveMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    const targetSession = form.sessionId || activeSessionId;
    if (!targetSession) {
      setActionError("Create a session before adding a member.");
      return;
    }
    const socialLinks = { ...(editing?.socialLinks ?? {}) };
    if (form.githubUrl.trim()) socialLinks.GitHub = form.githubUrl.trim();
    else delete socialLinks.GitHub;
    if (form.linkedinUrl.trim()) socialLinks.LinkedIn = form.linkedinUrl.trim();
    else delete socialLinks.LinkedIn;

    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/committee", {
        ...(form.id ? { id: form.id } : {}),
        sessionId: targetSession,
        name: form.name,
        title: form.title,
        batch: form.batch,
        photoUrl: form.photoUrl,
        socialLinks: Object.keys(socialLinks).length ? socialLinks : null,
        order: form.order === "" ? 0 : Number(form.order),
      });
      resetForm();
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

  async function move(id: string, offset: -1 | 1) {
    if (!canWrite || !activeSessionId) return;
    const ids = members.map((member) => member.id);
    const from = ids.indexOf(id);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    setBusy(true);
    setActionError(null);
    try {
      await apiPost("/api/admin/committee/reorder", { sessionId: activeSessionId, ids });
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not reorder members"));
    } finally {
      setBusy(false);
    }
  }

  async function onSessionDecision(target: dto.SessionDto, decision: SessionDecision) {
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
    setBusy(true);
    setActionError(null);
    try {
      await apiPost(`/api/admin/committee/${encodeURIComponent(id)}/delete`, {});
      if (editing?.id === id) resetForm();
      reload();
    } catch (error) {
      setActionError(committeeMessageFor(error, "Could not delete the member"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-03</p>
        <h1 className="section-title mt-2">Committee &amp; sessions</h1>
        <p className="lead-text mt-3">Manage executive panels, portraits and roster order.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {state.kind === "loading" ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <span className="sr-only">Loading committee…</span>
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
          ))}
        </div>
      ) : null}

      {state.kind === "error" ? (
        <CommitteeErrorView message={state.message} onRetry={reload} />
      ) : null}

      {state.kind === "ready" ? (
        <>
          <div className="flex flex-wrap items-end gap-4 border-2 border-foreground bg-card p-4 sm:p-5">
            <CommitteeYearFilter
              years={years}
              value={year}
              onChange={(value) => {
                setYear(value);
                setSessionId("");
              }}
            />
            <div className="w-full max-w-xs">
              <label htmlFor="admin-committee-session" className={labelClass}>
                Roster session
              </label>
              <select
                id="admin-committee-session"
                value={sessionId}
                onChange={(event) => setSessionId(event.target.value)}
                className={fieldClass}
              >
                <option value="">Latest session</option>
                {visibleSessions.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.year} — {entry.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <AdminCommitteeForm
            sessions={sessions}
            values={{ ...form, sessionId: form.sessionId || activeSessionId }}
            canWrite={canWrite}
            onField={change}
            onCreateSession={createSession}
            onSaveMember={saveMember}
            onUpload={upload}
            onCancel={resetForm}
          />

          <section className="space-y-3" aria-labelledby="committee-sessions-title">
            <h2 id="committee-sessions-title" className="font-heading text-2xl tracking-wide">
              Sessions
            </h2>
            {visibleSessions.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No sessions yet.</p>
            ) : (
              <ul className="space-y-3">
                {visibleSessions.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center gap-3 border-2 border-foreground bg-card p-4">
                    <div className="min-w-48 flex-1">
                      <p className="font-semibold">
                        {entry.year} — {entry.label}
                      </p>
                      <span className="pill">{entry.isCurrent ? "Current" : entry.archived ? "Archived" : "Active"}</span>
                    </div>
                    {canWrite ? (
                      <div className="flex flex-wrap gap-2">
                        {SESSION_ACTIONS.map(({ decision, label }) => (
                          <button
                            key={decision}
                            type="button"
                            disabled={busy}
                            onClick={() => void onSessionDecision(entry, decision)}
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
          </section>

          <section className="space-y-3" aria-labelledby="committee-roster-title">
            <h2 id="committee-roster-title" className="font-heading text-2xl tracking-wide">
              Roster
            </h2>
            <AdminCommitteeRoster
              members={members}
              canWrite={canWrite}
              onMove={(id, offset) => void move(id, offset)}
              onEdit={(member) => {
                setEditing(member);
                setForm({
                  ...emptyCommitteeForm,
                  id: member.id,
                  sessionId: member.sessionId,
                  name: member.name,
                  title: member.title,
                  batch: member.batch ?? "",
                  photoUrl: member.photoUrl ?? "",
                  githubUrl: member.socialLinks.GitHub ?? "",
                  linkedinUrl: member.socialLinks.LinkedIn ?? "",
                  order: String(member.order),
                });
              }}
              onDelete={(id) => void onDelete(id)}
            />
          </section>
        </>
      ) : null}
    </section>
  );
}
