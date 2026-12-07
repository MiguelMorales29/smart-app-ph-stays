import { describe, expect, it } from 'vitest';

import {
  bedsFollowingRoomPrice,
  isWholeRoomFree,
  photoStrength,
  roomBookingOf,
  unitPhotosFor,
} from './listing.js';

describe('listing rules (R-5b, D108)', () => {
  it('needs 1 photo and rates the rest instead of blocking', () => {
    expect(photoStrength(0)).toBe('none');
    expect(photoStrength(1)).toBe('few');
    expect(photoStrength(2)).toBe('few');
    expect(photoStrength(3)).toBe('good');
    expect(photoStrength(5)).toBe('great');
  });

  it("shows a bed's own photos first, then its room's", () => {
    const photos = [
      { id: 'r2', unit_id: null, room_id: 'room', sort_order: 1 },
      { id: 'b1', unit_id: 'bed', room_id: null, sort_order: 0 },
      { id: 'r1', unit_id: null, room_id: 'room', sort_order: 0 },
      { id: 'x', unit_id: 'other', room_id: null, sort_order: 0 },
      { id: 'p', unit_id: null, room_id: null, sort_order: 0 },
    ];
    expect(unitPhotosFor({ id: 'bed', room_id: 'room' }, photos).map((p) => p.id)).toEqual([
      'b1',
      'r1',
      'r2',
    ]);
    expect(unitPhotosFor({ id: 'other', room_id: null }, photos).map((p) => p.id)).toEqual(['x']);
  });

  it('offers the whole room only when a price is set and every bed is free', () => {
    expect(roomBookingOf({ whole_room_price_centavos: null })).toBe('by_bed');
    expect(roomBookingOf({ whole_room_price_centavos: 1_600_000 })).toBe('by_bed_or_room');
    expect(isWholeRoomFree([true, true, true])).toBe(true);
    expect(isWholeRoomFree([true, false, true])).toBe(false);
    expect(isWholeRoomFree([])).toBe(false);
  });

  it('moves only the beds that used the room price', () => {
    const beds = [
      { id: 1, price: 480_000 },
      { id: 2, price: 480_000 },
      { id: 3, price: 520_000 },
    ];
    expect(bedsFollowingRoomPrice(beds, 480_000).map((b) => b.id)).toEqual([1, 2]);
    expect(bedsFollowingRoomPrice(beds.slice(0, 2), null).map((b) => b.id)).toEqual([1, 2]);
    expect(bedsFollowingRoomPrice(beds, null).map((b) => b.id)).toEqual([]);
  });
});
