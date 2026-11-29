import { useEffect, useRef, useState } from "react";
import type { dto } from "../../shared/contracts";

type GalleryLightboxProps = {
  title: string;
  photos: readonly dto.GalleryPhotoDto[];
};

/** Native dialog lightbox: Close on open, trigger on close, Arrow keys navigate. */
export function GalleryLightbox({ title, photos }: GalleryLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!dialogRef.current?.open) return;
    closeRef.current?.focus();
  }, [index]);

  if (photos.length === 0) return null;
  const photo = photos[index] ?? photos[0];

  function open(at: number) {
    setIndex(at);
    dialogRef.current?.showModal();
    requestAnimationFrame(() => closeRef.current?.focus());
  }

  function close() {
    dialogRef.current?.close();
  }

  function move(delta: number) {
    setIndex((current) => (current + delta + photos.length) % photos.length);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => open(0)}
        className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide hover:bg-muted"
      >
        View {photos.length} {photos.length === 1 ? "photo" : "photos"}
      </button>
      <dialog
        ref={dialogRef}
        aria-label={title}
        onClose={() => triggerRef.current?.focus()}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
        }}
        className="w-[calc(100%-2rem)] max-w-3xl border-2 border-foreground bg-card p-4 text-foreground backdrop:bg-foreground/60 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-heading text-2xl tracking-wide">{title}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            className="border-2 border-foreground bg-card px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wide hover:bg-muted"
          >
            Close
          </button>
        </div>
        <div className="mt-4">
          <img
            src={photo.url}
            alt={photo.caption ?? `${title} photo ${index + 1}`}
            className="mx-auto max-h-[65vh] w-auto max-w-full border-2 border-foreground object-contain"
          />
          <p className="mt-3 min-h-5 text-center text-sm text-muted-foreground">{photo.caption ?? ""}</p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => move(-1)}
            className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide hover:bg-muted"
          >
            Previous
          </button>
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            {index + 1} / {photos.length}
          </span>
          <button
            type="button"
            onClick={() => move(1)}
            className="border-2 border-foreground bg-card px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wide hover:bg-muted"
          >
            Next
          </button>
        </div>
      </dialog>
    </>
  );
}
