import { ALBUM_CATEGORIES } from "@diu-sec/contracts";
import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { apiGet, ApiError } from "../../shared/api/client";
import type { dto } from "../../shared/contracts";
import { PageHero } from "../../shared/ui/PageHero";
import { SectionTitle } from "../../shared/ui/SectionTitle";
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

const chipClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
  }`;

export function AlbumCategoryFilter({
  value,
  onChange,
}: {
  value: string;
  onChange?: (category: string) => void;
}) {
  return (
    <nav aria-label="Album categories" className="flex flex-wrap gap-2">
      <a
        href="/gallery"
        aria-current={value === "" ? "page" : undefined}
        className={chipClass(value === "")}
        onClick={onChange ? (event) => { event.preventDefault(); onChange(""); } : undefined}
      >
        All
      </a>
      {ALBUM_CATEGORIES.map((category) => (
        <a
          key={category}
          href={`/gallery?category=${category}`}
          aria-current={value === category ? "page" : undefined}
          className={chipClass(value === category)}
          onClick={onChange ? (event) => { event.preventDefault(); onChange(category); } : undefined}
        >
          {category}
        </a>
      ))}
    </nav>
  );
}

export function AlbumList({ albums }: { albums: readonly dto.GalleryAlbumDto[] }) {
  if (albums.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
        No albums have been added yet. Check back soon.
      </p>
    );
  }

  return (
    <ul className="stagger-in grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {albums.map((album) => {
        const cover = album.coverUrl ?? album.photos[0]?.url;
        return (
          <li key={album.id} className="card-lift overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {cover ? (
              <img src={cover} alt="" className="aspect-video w-full object-cover" />
            ) : (
              <div className="grid aspect-video place-items-center bg-muted">
                <Images aria-hidden="true" className="size-10 text-primary" />
              </div>
            )}
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pill">{album.category}</span>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {album.photos.length} {album.photos.length === 1 ? "photo" : "photos"}
                </span>
              </div>
              <h3 className="font-heading text-2xl leading-tight tracking-wide">{album.title}</h3>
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
        <div key={key} className="h-24 animate-pulse border-2 border-border bg-muted motion-reduce:animate-none" />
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
    <div className="space-y-10">
      <PageHero
        eyebrow="Moments"
        title="Gallery"
        description="A look back at our orientations, contests and tech fests — open an album to browse every photo."
      />

      <AlbumCategoryFilter value={category} onChange={setCategory} />

      <section aria-labelledby="albums-heading" className="space-y-5">
        <SectionTitle id="albums-heading">{category ? `${category} albums` : "All albums"}</SectionTitle>
        {state.kind === "loading" ? <GalleryLoadingView /> : null}
        {state.kind === "error" ? (
          <GalleryErrorView message={state.message} onRetry={() => setAttempt((value) => value + 1)} />
        ) : null}
        {state.kind === "ready" ? (
          state.albums.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground" role="status">
              {category
                ? `No ${category} albums have been added yet. Try another filter.`
                : "No albums have been added yet. Check back soon."}
            </p>
          ) : (
            <AlbumList albums={state.albums} />
          )
        ) : null}
      </section>
    </div>
  );
}
