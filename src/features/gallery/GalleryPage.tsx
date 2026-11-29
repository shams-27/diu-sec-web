import { ALBUM_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { GalleryLightbox } from "./GalleryLightbox";

type GalleryState =
  | { kind: "loading" }
  | { kind: "ready"; albums: dto.GalleryAlbumDto[] }
  | { kind: "error"; message: string };

export function galleryMessageFor(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

/** One optional category is the whole public filter; the API matches exact values. */
export function galleryUrl(category: string): string {
  const trimmed = category.trim();
  return trimmed ? `/api/gallery?category=${encodeURIComponent(trimmed)}` : "/api/gallery";
}

export function AlbumCategoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (category: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter albums by category">
      {["", ...ALBUM_CATEGORIES].map((category) => (
        <button
          key={category || "all"}
          type="button"
          value={category}
          aria-pressed={value === category}
          onClick={() => onChange?.(category)}
          className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {category || "All"}
        </button>
      ))}
    </div>
  );
}

export function AlbumList({ albums }: { albums: readonly dto.GalleryAlbumDto[] }) {
  if (albums.length === 0) {
    return (
      <p className="border-2 border-border bg-muted p-6" role="status">
        No gallery albums have been published yet.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {albums.map((album) => {
        const cover = album.coverUrl ?? album.photos[0]?.url ?? null;
        return (
          <li key={album.id} className="card-lift overflow-hidden border-2 border-foreground bg-card">
            {cover ? (
              <img src={cover} alt="" className="aspect-video w-full border-b-2 border-foreground object-cover" />
            ) : (
              <div className="grid aspect-video place-items-center border-b-2 border-foreground bg-muted font-mono text-xs uppercase tracking-wide text-muted-foreground">
                No cover
              </div>
            )}
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill">{album.category}</span>
                <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                  {album.photos.length} {album.photos.length === 1 ? "photo" : "photos"}
                </span>
              </div>
              <h2 className="font-heading text-2xl tracking-wide">{album.title}</h2>
              {album.photos.length > 0 ? (
                <GalleryLightbox title={album.title} photos={album.photos} />
              ) : (
                <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">No photos yet</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function GalleryLoadingView() {
  return (
    <div className="space-y-3" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading gallery…</span>
      {[0, 1, 2].map((key) => (
        <div key={key} className="h-40 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export function GalleryErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="border-2 border-destructive bg-card p-6" role="alert">
      <p className="font-semibold text-destructive">Could not load the gallery: {message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 border-2 border-foreground bg-primary px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:bg-secondary"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

/** Module 13: categorized photo albums with a keyboard-accessible lightbox. */
export function GalleryPage() {
  const [state, setState] = useState<GalleryState>({ kind: "loading" });
  const [category, setCategory] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    apiGet<{ albums: dto.GalleryAlbumDto[] }>(galleryUrl(category))
      .then((data) => {
        if (active) setState({ kind: "ready", albums: data.albums });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: galleryMessageFor(error, "Could not load the gallery") });
      });
    return () => {
      active = false;
    };
  }, [category, attempt]);

  return (
    <section className="space-y-8">
      <header className="hero-surface border-2 border-foreground p-6 sm:p-10">
        <p className="eyebrow font-mono text-xs uppercase tracking-widest">13 · Gallery</p>
        <h1 className="page-title mt-2">Gallery</h1>
        <p className="lead-text mt-4">A look back at orientations, contests and tech fests.</p>
      </header>

      <AlbumCategoryFilter value={category} onChange={setCategory} />
      {state.kind === "loading" ? <GalleryLoadingView /> : null}
      {state.kind === "error" ? (
        <GalleryErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
      ) : null}
      {state.kind === "ready" ? <AlbumList albums={state.albums} /> : null}
    </section>
  );
}
