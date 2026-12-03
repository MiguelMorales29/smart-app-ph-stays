import type { PropertyPageDraft, PropertyView, PublicPagePhoto } from '@smartapp/core';

/** A picture the owner added in this session (a new logo), shown in the preview before the server has it. */
export type SessionMedia = ReadonlyMap<string, PublicPagePhoto>;

/**
 * The page view with the draft's pictures (logo, cover, hero photos and banners) looked up again, so the
 * preview follows a new logo or hero pick at once (P5-6a). Everything else comes from the server.
 */
export function withDraftMedia(
  view: PropertyView,
  draft: PropertyPageDraft,
  session: SessionMedia,
): PropertyView {
  const known = new Map<string, PublicPagePhoto>();
  const media = view.page_media;
  for (const photo of [media.logo, media.hero_cover, ...media.hero_photos, ...media.banners]) {
    if (photo) known.set(photo.file_id, photo);
  }
  for (const photo of view.photos) {
    known.set(photo.file_id, { file_id: photo.file_id, url: photo.url, alt: photo.alt_text });
  }
  for (const [id, photo] of session) known.set(id, photo);
  const find = (id: string | null) => (id ? (known.get(id) ?? null) : null);
  return {
    ...view,
    page_media: {
      ...media,
      logo: find(draft.logo),
      hero_cover: find(draft.hero.cover),
      hero_photos: draft.hero.photos.flatMap((id) => {
        const photo = find(id);
        return photo ? [photo] : [];
      }),
      banners: draft.look.banners.flatMap((banner) => {
        const photo = find(banner.photo);
        return photo ? [photo] : [];
      }),
    },
  };
}
