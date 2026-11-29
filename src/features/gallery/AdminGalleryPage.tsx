import { ALBUM_CATEGORIES } from "@diu-sec/contracts";
import { Images } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { apiGet, apiPost } from "../../shared/api/client";
import { useSession } from "../../shared/auth/use-session";
import type { dto, SessionUser } from "../../shared/contracts";
import { GalleryErrorView, GalleryLoadingView, galleryMessageFor } from "./GalleryPage";

type AdminState =
  | { kind: "loading" }
  | { kind: "ready"; albums: dto.GalleryAlbumDto[] }
  | { kind: "error"; message: string };

const inputClass =
  "mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const buttonClass =
  "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryButtonClass =
  "w-fit rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const summaryClass =
  "cursor-pointer text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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

/** A-11 album editor: an omitted cover keeps the stored URL. */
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
    <form
      onSubmit={onSubmit}
      className={album ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={album ? "Edit album" : "New album"}
    >
      {album ? <input type="hidden" name="id" value={album.id} /> : null}
      {album?.coverUrl ? <input type="hidden" name="coverUrl" value={album.coverUrl} /> : null}
      <label className="text-xs font-medium">
        Title
        <input name="title" required minLength={3} maxLength={150} defaultValue={album?.title ?? ""} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Category
        <select name="category" defaultValue={album?.category ?? "ORIENTATION"} disabled={busy} className={inputClass}>
          {ALBUM_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <label className="text-xs font-medium sm:col-span-2">
        Cover image (optional)
        <input name="cover" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className={inputClass} />
      </label>
      {album ? <p className="text-xs text-muted-foreground sm:col-span-2">The current cover is kept unless you choose a new file.</p> : null}
      <button type="submit" disabled={busy} className={`${album ? buttonClass : primaryButtonClass} sm:col-span-2`}>
        {busy ? "Saving…" : album ? "Save album" : "Create album"}
      </button>
    </form>
  );
}

/** A-11 photo editor: one form per album keeps the hidden album id unambiguous. */
export function PhotoForm({
  albums,
  album,
  canWrite = true,
  busy = false,
  onSubmit,
}: {
  albums: readonly dto.GalleryAlbumDto[];
  album?: dto.GalleryAlbumDto | null;
  canWrite?: boolean;
  busy?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!canWrite) return null;

  return (
    <form
      onSubmit={onSubmit}
      className={album ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}
      aria-label={album ? `Add photo to ${album.title}` : "Add photo"}
    >
      <input type="hidden" name="albumId" value={album?.id ?? albums[0]?.id ?? ""} />
      <label className="text-xs font-medium sm:col-span-2">
        Photo
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Caption (optional)
        <input name="caption" maxLength={200} disabled={busy} className={inputClass} />
      </label>
      <label className="text-xs font-medium">
        Order
        <input name="order" type="number" min={0} max={9999} defaultValue={album?.photos.length ?? 0} disabled={busy} className={inputClass} />
      </label>
      <button type="submit" disabled={busy || albums.length === 0} className={`${album ? buttonClass : primaryButtonClass} sm:col-span-2`}>
        Add photo
      </button>
    </form>
  );
}

/** A-11: manage gallery albums and photos; the API enforces the role on every read and write. */
export function AdminGalleryPage() {
  const { state: session } = useSession();
  const canWrite = canWriteGallery(session.kind === "ready" ? session.user : null);
  const [state, setState] = useState<AdminState>({ kind: "loading" });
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
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">A-11</p>
        <h1 className="mt-2 font-heading text-4xl tracking-wide">Gallery</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Create categorized albums and add photos from club events and tech fests.
        </p>
      </div>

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
          <section className="rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
            <h2 className="font-heading text-2xl tracking-wide">New album</h2>
            <AdminAlbumForm canWrite={canWrite} busy={busy} onSubmit={(event) => void saveAlbum(event)} />
          </section>

          <section className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-2xl tracking-wide">
              <Images aria-hidden className="h-5 w-5 text-primary" />
              Albums
            </h2>
            {state.albums.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No albums yet. Create the first one above.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {state.albums.map((album) => (
                  <article key={album.id} className="min-w-0 rounded-2xl border border-border bg-card p-4 card-lift sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="break-words font-heading text-2xl tracking-wide">{album.title}</h3>
                      <span className="pill">{album.category}</span>
                    </div>
                    {album.coverUrl ? (
                      <a href={album.coverUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        View cover image
                      </a>
                    ) : null}

                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Photos ({album.photos.length})
                      </p>
                      {album.photos.length === 0 ? (
                        <p className="mt-2 rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                          No photos in this album yet.
                        </p>
                      ) : (
                        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                          {album.photos.map((photo, index) => (
                            <li key={photo.id} className="min-w-0 rounded-lg border border-border p-2 text-xs">
                              <a href={photo.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                                Photo {index + 1}
                              </a>
                              <span className="pill ml-2">#{photo.order}</span>
                              {photo.caption ? <p className="mt-1 break-words text-muted-foreground">{photo.caption}</p> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                      <details className="mt-3">
                        <summary className={summaryClass}>Add a photo</summary>
                        <PhotoForm
                          albums={state.albums}
                          album={album}
                          canWrite={canWrite}
                          busy={busy}
                          onSubmit={(event) => void savePhoto(event)}
                        />
                      </details>
                    </div>

                    <details className="mt-4 border-t border-border pt-3">
                      <summary className={summaryClass}>Edit album</summary>
                      <AdminAlbumForm
                        album={album}
                        canWrite={canWrite}
                        busy={busy}
                        onSubmit={(event) => void saveAlbum(event)}
                      />
                    </details>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
