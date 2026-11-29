import { ALBUM_CATEGORIES } from "@diu-sec/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { apiGet } from "../src/shared/api/client";
import type { dto, SessionUser } from "../src/shared/contracts";
import {
  AlbumCategoryFilter,
  AlbumList,
  GalleryErrorView,
  GalleryLoadingView,
  galleryMessageFor,
  galleryUrl,
} from "../src/features/gallery/GalleryPage";
import { GalleryLightbox } from "../src/features/gallery/GalleryLightbox";
import { AdminAlbumForm, PhotoForm, canWriteGallery } from "../src/features/gallery/AdminGalleryPage";

const photo: dto.GalleryPhotoDto = {
  id: "photo-1",
  albumId: "album-1",
  url: "/uploads/orientation-1.jpg",
  caption: "Opening ceremony",
  order: 1,
};

const album: dto.GalleryAlbumDto = {
  id: "album-1",
  title: "Orientation 2026",
  category: "ORIENTATION",
  coverUrl: "/uploads/orientation-cover.jpg",
  photos: [photo],
  createdAt: "2026-11-20T10:00:00.000Z",
};

const emptyAlbum: dto.GalleryAlbumDto = {
  ...album,
  id: "album-2",
  title: "Empty album",
  coverUrl: null,
  photos: [],
};

const editor: SessionUser = {
  sub: "editor@diu.edu.bd",
  email: "editor@diu.edu.bd",
  name: "Publication Editor",
  id: "user-1",
  role: "PUBLICATION_EDITOR",
  wingId: null,
};

describe("gallery views", () => {
  it("builds the gallery category URL", () => {
    expect(galleryUrl("")).toBe("/api/gallery");
    expect(galleryUrl(" CONTEST ")).toBe("/api/gallery?category=CONTEST");
  });

  it("renders loading, empty and retryable error states", async () => {
    const loading = renderToStaticMarkup(createElement(GalleryLoadingView));
    const empty = renderToStaticMarkup(createElement(AlbumList, { albums: [] }));
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("Loading gallery…");
    expect(empty).toContain("No gallery albums have been published yet.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 500 })));
    let message = "";
    try {
      await apiGet("/api/gallery");
    } catch (error) {
      message = galleryMessageFor(error, "Could not load the gallery");
    } finally {
      vi.unstubAllGlobals();
    }
    const errorHtml = renderToStaticMarkup(createElement(GalleryErrorView, { message, onRetry: vi.fn() }));
    expect(message).toContain("API request failed: 500");
    expect(errorHtml).toContain("API request failed: 500");
    expect(errorHtml).toContain("Retry");
  });

  it("renders category chips with aria-pressed and album details", () => {
    const filter = renderToStaticMarkup(createElement(AlbumCategoryFilter, { value: "CONTEST" }));
    for (const category of ALBUM_CATEGORIES) {
      expect(filter).toContain(`value="${category}"`);
    }
    expect(filter).toContain('value="CONTEST" aria-pressed="true"');
    expect(filter).toContain('aria-pressed="false"');

    const html = renderToStaticMarkup(createElement(AlbumList, { albums: [album, emptyAlbum] }));
    expect(html).toContain(album.title);
    expect(html).toContain("ORIENTATION");
    expect(html).toContain(`src="${album.coverUrl}"`);
    expect(html).toContain("1 photo");
    expect(html).toContain("No photos yet");
  });

  it("renders the lightbox dialog with controls and photo alt text from captions", () => {
    const html = renderToStaticMarkup(
      createElement(GalleryLightbox, { title: album.title, photos: album.photos }),
    );
    expect(html).toContain("<dialog");
    expect(html).toContain(`aria-label="${album.title}"`);
    expect(html).toContain(">Close<");
    expect(html).toContain(">Previous<");
    expect(html).toContain(">Next<");
    expect(html).toContain(`alt="${photo.caption}"`);
  });

  it("exposes admin album and photo form fields and gates them by role", () => {
    const albumForm = renderToStaticMarkup(createElement(AdminAlbumForm, { album }));
    for (const name of ["id", "title", "category", "cover"]) {
      expect(albumForm).toContain(`name="${name}"`);
    }
    expect(albumForm).toContain('type="hidden" name="id"');
    expect(albumForm).toContain(`value="${album.id}"`);

    const photoForm = renderToStaticMarkup(createElement(PhotoForm, { albums: [album] }));
    for (const name of ["albumId", "photo", "caption", "order"]) {
      expect(photoForm).toContain(`name="${name}"`);
    }

    const readOnly = renderToStaticMarkup(createElement(AdminAlbumForm, { album, canWrite: false }));
    expect(readOnly).toContain("Read only");
    expect(readOnly).not.toContain('name="title"');

    expect(canWriteGallery(null)).toBe(false);
    expect(canWriteGallery(editor)).toBe(true);
    expect(canWriteGallery({ ...editor, role: "SUPER_ADMIN" })).toBe(true);
    expect(canWriteGallery({ ...editor, role: "GENERAL_SECRETARY" })).toBe(true);
    expect(canWriteGallery({ ...editor, role: "WING_LEAD" })).toBe(false);
  });
});
