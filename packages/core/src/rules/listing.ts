import type { ListingPhotosRow, UnitsRow } from '../schemas/tables/index.js';

/**
 * Listing rules (R-5b, D108), the one place the server and every screen read them from.
 *
 * Photos are encouraged, not forced: a unit needs 1 photo (the cover every card and page shows)
 * and a price to be listed. More photos raise its "photo strength" instead of blocking it.
 */
export const LISTING_MIN_PHOTOS = 1;
/** From this many photos the strength reads "Good". */
export const LISTING_GOOD_PHOTOS = 3;
/** From this many photos the strength reads "Great". */
export const LISTING_GREAT_PHOTOS = 5;

export type PhotoStrength = 'none' | 'few' | 'good' | 'great';

export function photoStrength(count: number): PhotoStrength {
  if (count < LISTING_MIN_PHOTOS) return 'none';
  if (count < LISTING_GOOD_PHOTOS) return 'few';
  if (count < LISTING_GREAT_PHOTOS) return 'good';
  return 'great';
}

/** The words for each strength, the same on every screen. */
export const PHOTO_STRENGTH_TEXT: Record<PhotoStrength, string> = {
  none: 'Add a photo to list it. Guests book more when they see the room, bathroom and view.',
  few: 'Add a few more: guests book more when they see the room, bathroom and view.',
  good: 'Good photos. One or two more of the bathroom or view make it great.',
  great: 'Great photos.',
};

type PhotoOwner = Pick<UnitsRow, 'id' | 'room_id'>;
type PhotoRow = Pick<ListingPhotosRow, 'unit_id' | 'room_id' | 'sort_order'>;

/**
 * The photos guests see for a unit: its own photos first, then, for a bed, its room's photos
 * (stored once on the room). A bed with no photos of its own simply shows the room's.
 */
export function unitPhotosFor<T extends PhotoRow>(unit: PhotoOwner, photos: readonly T[]): T[] {
  const own = photos.filter((p) => p.unit_id === unit.id).sort(bySortOrder);
  const room =
    unit.room_id === null
      ? []
      : photos.filter((p) => p.unit_id === null && p.room_id === unit.room_id).sort(bySortOrder);
  return [...own, ...room];
}

function bySortOrder(a: PhotoRow, b: PhotoRow): number {
  return a.sort_order - b.sort_order;
}

/** Whether a unit has enough photos (its own plus its room's) to be listed. */
export function hasListingPhotos(count: number): boolean {
  return count >= LISTING_MIN_PHOTOS;
}

/** How guests may book a shared room (R-5b, D108). */
export type RoomBooking = 'by_bed' | 'by_bed_or_room';

export function roomBookingOf(room: {
  readonly whole_room_price_centavos: number | null;
}): RoomBooking {
  return room.whole_room_price_centavos === null ? 'by_bed' : 'by_bed_or_room';
}

/**
 * Whether the whole room is free for some dates: only when every bed is (one bed taken blocks the
 * whole room; a whole-room booking blocks every bed, which Phase 6 holds and bookings follow).
 */
export function isWholeRoomFree(bedsFree: readonly boolean[]): boolean {
  return bedsFree.length > 0 && bedsFree.every(Boolean);
}

/**
 * Which beds follow a new room price: those whose price equalled the old room price (or every bed,
 * when the room had no price yet and all beds share one price). Beds priced differently keep theirs.
 */
export function bedsFollowingRoomPrice<T extends { readonly price: number | null }>(
  beds: readonly T[],
  oldRoomPrice: number | null,
): T[] {
  if (oldRoomPrice !== null) return beds.filter((bed) => bed.price === oldRoomPrice);
  const prices = new Set(beds.map((bed) => bed.price));
  return prices.size <= 1 ? [...beds] : beds.filter((bed) => bed.price === null);
}
