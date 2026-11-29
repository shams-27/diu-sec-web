import { ALBUM_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { GalleryErrorView, GalleryLoadingView, galleryMessageFor } from "./GalleryPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; albums: dto.GalleryAlbumDto[] }
  | { kind: "error"; message: string };

const fieldClass = "mt-2 w-full border-2 border-foreground bg-background px-3 py-2 text-sm disabled:opacity-60";
const labelClass = "block font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const buttonClass =
  "border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary disabled:opacity-50";

/** Presentation only: A-11 gallery permissions are re-checked by the API. */
export function canWriteGallery(user: SessionUser | null): boolean {
  if (!user) return false;
  return user.role === "SUPER_ADMIN" || user.role === "GENERAL_SECRETARY" || user.role === "PUBLICATION_EDITOR";
}

function field(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export function readFileDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file"));
    reader.readAsDataURL(file);
  });
}

export function AdminAlbumForm({
  album,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  album?: dto.GalleryAlbumDto | null;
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
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Album editor">
      <h2 className="font-heading text-2xl tracking-wide">{album ? "Edit album" : "New album"}</h2>
      <input type="hidden" name="id" value={album?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Title
          <input name="title" required minLength={3} maxLength={150} defaultValue={album?.title ?? ""} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Category
          <select name="category" defaultValue={album?.category ?? "ORIENTATION"} className={fieldClass}>
            {ALBUM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={labelClass}>
        Cover (optional)
        <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full text-sm" />
      </label>
      <button type="submit" disabled={busy} className={buttonClass}>
        {busy ? "Saving…" : album ? "Save album" : "Create album"}
      </button>
    </form>
  );
}

export function PhotoForm({
  albums,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  albums: readonly dto.GalleryAlbumDto[];
  canWrite?: boolean;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) return null;

  return (
    <form onSubmit={onSubmit} className="space-y-4 border-2 border-foreground bg-card p-5" aria-label="Photo form">
      <h2 className="font-heading text-2xl tracking-wide">Add photo</h2>
      <label className={labelClass}>
        Album
        <select name="albumId" required className={fieldClass} defaultValue={albums[0]?.id ?? ""}>
          {albums.map((album) => (
            <option key={album.id} value={album.id}>
              {album.title}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Photo
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 w-full text-sm" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Caption (optional)
          <input name="caption" maxLength={200} className={fieldClass} />
        </label>
        <label className={labelClass}>
          Order
          <input name="order" type="number" min={0} max={9999} defaultValue={0} className={fieldClass} />
        </label>
      </div>
      <button type="submit" disabled={busy || albums.length === 0} className={buttonClass}>
        {busy ? "Saving…" : "Add photo"}
      </button>
    </form>
  );
}

/** A-11: manage gallery albums and photos; the API enforces the role on every read and write. */
export function AdminGalleryPage() {
  const { state: session } = useSession();
  const canWrite = canWriteGallery(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
  const [selected, setSelected] = useState<dto.GalleryAlbumDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    setActionError(null);
    apiGet<{ albums: dto.GalleryAlbumDto[] }>("/api/admin/gallery")
      .then((data) => {
        if (active) setState({ kind: "ready", albums: data.albums });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: galleryMessageFor(error, "Could not load the gallery") });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  function reload() {
    setAttempt((value) => value + 1);
  }

  async function saveAlbum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const values = new FormData(event.currentTarget);
    const id = field(values, "id");
    const file = values.get("cover");
    setBusy(true);
    setActionError(null);
    try {
      const cover = file instanceof File && file.size > 0 ? await readFileDataUrl(file) : null;
      await apiPost("/api/admin/gallery", {
        ...(id ? { id } : {}),
        title: field(values, "title"),
        category: field(values, "category"),
        ...(cover ? { cover } : {}),
      });
      setSelected(null);
      reload();
    } catch (error) {
      setActionError(galleryMessageFor(error, "Could not save the album"));
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite || busy) return;
    const formEl = event.currentTarget;
    const values = new FormData(formEl);
    const file = values.get("photo");
    if (!(file instanceof File) || file.size === 0) {
      setActionError("Choose a photo to upload");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      const photo = await readFileDataUrl(file);
      await apiPost("/api/admin/gallery/photos", {
        albumId: field(values, "albumId"),
        photo,
        caption: field(values, "caption"),
        order: Number(field(values, "order") || "0"),
      });
      formEl.reset();
      reload();
    } catch (error) {
      setActionError(galleryMessageFor(error, "Could not save the photo"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-8">
      <header className="admin-banner border-2 border-foreground p-6 sm:p-8">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">A-11</p>
        <h1 className="section-title mt-2">Gallery</h1>
        <p className="lead-text mt-3">Manage gallery albums and photos.</p>
      </header>

      {busy ? (
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground" role="status">Saving…</p>
      ) : null}
      {actionError ? (
        <p className="border-2 border-destructive bg-card p-4 font-semibold text-destructive" role="alert">{actionError}</p>
      ) : null}
      {state.kind === "loading" ? <GalleryLoadingView /> : null}
      {state.kind === "error" ? <GalleryErrorView message={state.message} onRetry={reload} /> : null}

      {state.kind === "ready" ? (
        <>
          <AdminAlbumForm
            key={selected?.id ?? "new"}
            album={selected}
            canWrite={canWrite}
            busy={busy}
            onSubmit={(event) => void saveAlbum(event)}
          />
          {state.albums.length > 0 ? (
            <PhotoForm albums={state.albums} canWrite={canWrite} busy={busy} onSubmit={(event) => void savePhoto(event)} />
          ) : null}

          <section className="space-y-3" aria-labelledby="admin-gallery-title">
            <h2 id="admin-gallery-title" className="font-heading text-2xl tracking-wide">
              All albums
            </h2>
            {state.albums.length === 0 ? (
              <p className="border-2 border-border bg-muted p-6" role="status">No albums yet.</p>
            ) : (
              <ul className="stagger-in space-y-3">
                {state.albums.map((album) => (
                  <li key={album.id} className="space-y-2 border-2 border-foreground bg-card p-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{album.title}</p>
                        <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {album.category} · {album.photos.length} {album.photos.length === 1 ? "photo" : "photos"}
                        </p>
                      </div>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => setSelected(album)}
                          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide"
                        >
                          Edit
                        </button>
                      ) : null}
                    </div>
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
