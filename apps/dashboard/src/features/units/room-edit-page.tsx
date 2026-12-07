import { useEffect, useState } from 'react';
import { Link, useBlocker, useParams } from '@tanstack/react-router';
import { BedSingleIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import {
  ROOM_BATHROOMS,
  ROOM_GUESTS,
  formatPesos,
  readErrorDetails,
  roomFormSchema,
  type OwnerUnitDetailView,
  type OwnerUnitListItemView,
  type RoomForm,
  type RoomsRow,
} from '@smartapp/core';
import { Alert, AlertDescription } from '@smartapp/ui/components/alert';
import { Button } from '@smartapp/ui/components/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@smartapp/ui/components/field';
import { Input } from '@smartapp/ui/components/input';
import { Skeleton } from '@smartapp/ui/components/skeleton';
import { Textarea } from '@smartapp/ui/components/textarea';
import { EmptyState } from '@smartapp/ui/compositions/empty-state';
import { ErrorState } from '@smartapp/ui/compositions/error-state';
import { PhotoCropSheet } from '@smartapp/ui/compositions/photo-crop-sheet';
import { PhotoManager } from '@smartapp/ui/compositions/photo-manager';
import { MoneyInput } from '@smartapp/ui/compositions/money-input';
import { RadioCards } from '@smartapp/ui/compositions/radio-cards';
import { LeaveGuardDialog, SaveBar } from '@smartapp/ui/compositions/save-bar';
import { SegmentedControl } from '@smartapp/ui/compositions/segmented-control';
import { notify } from '@smartapp/ui/lib/notify';
import { AmenitiesField, PROPERTY_AMENITIES_NOTE } from '@/app/amenities/amenities-field';
import { usePhotoPipeline } from '@/app/photos/use-photo-pipeline';
import { useOfflineSave, useSaveState } from '@/app/save-state';
import { useSetUnitPhotosMutation } from '@/data/photos/upload';
import { useOwnerPropertyQuery } from '@/data/property/reads';
import { extractAppError } from '@/data/shared';
import { bedPartOfName } from '@/data/units/bulk';
import { useAmenitiesQuery, useOwnerUnitQuery, useOwnerUnitsQuery } from '@/data/units/reads';
import {
  useSaveRoomMutation,
  useSetRoomAmenitiesMutation,
  useSetRoomPricingMutation,
} from '@/data/units/writes';
import { sameDraft } from './unit-pricing';
import {
  ROOM_BATHROOM_LABEL,
  ROOM_GUESTS_LABEL,
  UnitStatusBadge,
  roomFactsText,
  unitPriceText,
} from './unit-words';

const formFrom = (room: RoomsRow): RoomForm => ({
  name: room.name,
  guests: room.guests,
  bathroom: room.bathroom,
  description: room.description ?? '',
});

const sameForm = (a: RoomForm, b: RoomForm) =>
  a.name === b.name &&
  a.guests === b.guests &&
  a.bathroom === b.bathroom &&
  a.description === b.description;

/** "How guests book this room" (R-5b, D108). "Whole room only" is never saved: it is a private room. */
type RoomPricingDraft = {
  readonly booking: 'by_bed' | 'by_bed_or_room' | 'whole_room';
  readonly bedPrice: number | null;
  readonly wholeRoomPrice: number | null;
};

const bedPriceOf = (bed: OwnerUnitListItemView): number | null =>
  bed.unit.mode === 'long_term'
    ? (bed.lease_terms?.monthly_rent_centavos ?? null)
    : (bed.stay_terms?.base_nightly_centavos ?? null);

function pricingFrom(room: RoomsRow, beds: readonly OwnerUnitListItemView[]): RoomPricingDraft {
  // Rooms made before room prices use their beds' price when every bed has the same one.
  const prices = new Set(beds.map(bedPriceOf));
  const shared = prices.size === 1 ? [...prices][0] : null;
  return {
    booking: room.whole_room_price_centavos === null ? 'by_bed' : 'by_bed_or_room',
    bedPrice: room.bed_price_centavos ?? shared ?? null,
    wholeRoomPrice: room.whole_room_price_centavos,
  };
}

const samePricing = (a: RoomPricingDraft, b: RoomPricingDraft) =>
  a.booking === b.booking &&
  a.bedPrice === b.bedPrice &&
  (a.booking !== 'by_bed_or_room' || a.wholeRoomPrice === b.wholeRoomPrice);

/**
 * /units/rooms/$roomId (R-1b, D92): a shared room is edited once, for every bed in it: its name,
 * who may stay, the bathroom, the description, the photos and the amenities. Each bed keeps its
 * own price, rules and status on its own page.
 */
export function RoomEditPage() {
  const { roomId } = useParams({ from: '/app-frame/units/rooms/$roomId' });
  const units = useOwnerUnitsQuery(null, true);
  const beds = (units.data ?? []).filter((item) => item.unit.room_id === roomId);
  const firstBed = beds[0] ?? null;
  const detail = useOwnerUnitQuery(firstBed?.unit.id ?? null);

  if (units.isPending || (firstBed && detail.isPending)) {
    return (
      <section className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </section>
    );
  }
  if (units.isError || detail.isError) {
    return (
      <ErrorState
        title="We couldn't open this room"
        message={extractAppError(units.error ?? detail.error).message}
        onRetry={() => {
          void units.refetch();
          void detail.refetch();
        }}
      />
    );
  }
  if (!firstBed?.room || !detail.data) {
    return (
      <EmptyState
        title="This room isn't here anymore"
        description="Its beds may have been deleted. Your other units are on the Units page."
        action={
          <Button nativeButton={false} render={<Link to="/units" />}>
            Open units
          </Button>
        }
      />
    );
  }
  return (
    <RoomEditor key={firstBed.room.id} room={firstBed.room} beds={beds} shared={detail.data} />
  );
}

function RoomEditor({
  room,
  beds,
  shared,
}: {
  readonly room: RoomsRow;
  readonly beds: readonly OwnerUnitListItemView[];
  /** The first bed's detail: its room photos and amenities are the room's. */
  readonly shared: OwnerUnitDetailView;
}) {
  const saveRoom = useSaveRoomMutation();
  const savePhotos = useSetUnitPhotosMutation();
  const saveAmenities = useSetRoomAmenitiesMutation();
  const savePricing = useSetRoomPricingMutation();
  const amenities = useAmenitiesQuery();
  const propertyAmenityIds = useOwnerPropertyQuery().data?.amenity_ids ?? [];
  const [savedRoom, setSavedRoom] = useState(room);
  const [form, setForm] = useState<RoomForm>(() => formFrom(room));
  const [savedAmenities, setSavedAmenities] = useState<readonly string[]>(shared.amenity_ids);
  const [amenityIds, setAmenityIds] = useState<string[]>(() => [...shared.amenity_ids]);
  const [errors, setErrors] = useState<
    Partial<Record<keyof RoomForm | 'form' | 'bedPrice' | 'wholeRoomPrice', string>>
  >({});
  const [state, setState] = useSaveState();
  const { offline, message } = useOfflineSave();
  const photos = usePhotoPipeline({ saved: shared.room_photos, altPrefix: room.name });
  const isLong = beds[0]?.unit.mode === 'long_term';
  const per = isLong ? 'a month' : 'a night';
  const [pricing, setPricing] = useState<RoomPricingDraft>(() => pricingFrom(room, beds));

  const detailsDirty = !sameForm(form, formFrom(savedRoom));
  const amenitiesDirty = !sameDraft([...amenityIds].sort(), [...savedAmenities].sort());
  // "Whole room only" only points to a private room, so it has nothing to save.
  const pricingDirty =
    pricing.booking !== 'whole_room' && !samePricing(pricing, pricingFrom(savedRoom, beds));
  const dirty = detailsDirty || amenitiesDirty || photos.dirty || pricingDirty;
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: false,
    withResolver: true,
  });

  // Opening "Change room photos" from a bed jumps to that part of the page.
  useEffect(() => {
    const target = window.location.hash.slice(1);
    if (target) document.getElementById(`room-${target}`)?.scrollIntoView({ block: 'start' });
  }, []);

  const set = (change: Partial<RoomForm>) => {
    setForm((current) => ({ ...current, ...change }));
    setErrors({});
  };

  async function onSave() {
    const parsed = roomFormSchema.safeParse(form);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'name' || key === 'description') next[key] = issue.message;
      }
      setErrors(next);
      document.getElementById('room-name')?.focus();
      return;
    }
    if (photos.busy) {
      setErrors({ form: 'Wait for the photos to finish uploading, then save.' });
      return;
    }
    if (pricingDirty) {
      if (pricing.bedPrice === null) {
        setErrors({ bedPrice: `Enter the price for each bed, ${per}.` });
        document.getElementById('room-bed-price')?.focus();
        return;
      }
      if (pricing.booking === 'by_bed_or_room' && pricing.wholeRoomPrice === null) {
        setErrors({ wholeRoomPrice: `Enter the price for the whole room, ${per}.` });
        document.getElementById('room-whole-price')?.focus();
        return;
      }
    }
    setState('busy');
    const done: string[] = [];
    try {
      if (detailsDirty) {
        const result = await saveRoom.mutateAsync({
          roomId: savedRoom.id,
          expectedUpdatedAt: savedRoom.updated_at,
          name: parsed.data.name,
          guests: parsed.data.guests,
          bathroom: parsed.data.bathroom,
          description: parsed.data.description.trim() === '' ? null : parsed.data.description,
        });
        setSavedRoom(result.room);
        setForm(formFrom(result.room));
        done.push('details');
      }
      if (photos.dirty) {
        // Stored once on the room; every bed shows them (R-5b, D108).
        await savePhotos.mutateAsync({
          propertyId: savedRoom.property_id,
          units: [{ unitId: null, roomId: savedRoom.id, name: savedRoom.name }],
          photos: photos.photosToSave,
        });
        photos.markSaved();
        done.push('photos');
      }
      if (amenitiesDirty) {
        const saved = await saveAmenities.mutateAsync({ roomId: savedRoom.id, amenityIds });
        setSavedAmenities(saved);
        done.push('amenities');
      }
      if (pricingDirty && pricing.bedPrice !== null) {
        const result = await savePricing.mutateAsync({
          roomId: savedRoom.id,
          bedPriceCentavos: pricing.bedPrice,
          wholeRoomPriceCentavos:
            pricing.booking === 'by_bed_or_room' ? pricing.wholeRoomPrice : null,
        });
        setSavedRoom(result.room);
        setPricing(pricingFrom(result.room, beds));
        done.push('prices');
      }
      setState('done');
    } catch (caught) {
      setState('idle');
      const error = extractAppError(caught);
      const fields = readErrorDetails(error).fields;
      const kept = done.length > 0 ? ` Your ${done.join(' and ')} were saved.` : '';
      if (fields?.name) {
        setErrors({ name: fields.name });
      } else if (readErrorDetails(error).reason === 'changed_elsewhere') {
        setErrors({
          form: 'This room was changed in another tab. Reload the page to see the latest, then try again.',
        });
      } else {
        setErrors({ form: `${error.message}${kept}` });
      }
    }
  }

  const listedCount = beds.filter((bed) => bed.unit.status === 'listed').length;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 pb-24">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-balance">{savedRoom.name}</h1>
        <p className="text-sm text-muted-foreground tabular">
          {roomFactsText(savedRoom, beds.length)} · {listedCount} listed
        </p>
      </header>

      {errors.form ? (
        <Alert variant="destructive">
          <AlertDescription>{errors.form}</AlertDescription>
        </Alert>
      ) : null}

      <section aria-labelledby="room-details-title" className="flex flex-col gap-5">
        <h2 id="room-details-title" className="text-lg font-semibold">
          About the room
        </h2>
        <Field data-invalid={errors.name ? true : undefined}>
          <FieldLabel htmlFor="room-name">Room name</FieldLabel>
          <Input
            id="room-name"
            maxLength={40}
            autoComplete="off"
            value={form.name}
            aria-invalid={errors.name ? true : undefined}
            onChange={(event) => set({ name: event.target.value })}
          />
          <FieldDescription>
            Every bed is named after it, like &ldquo;{form.name.trim() || 'Room 2A'} · Bed 1&rdquo;.
          </FieldDescription>
          <FieldError>{errors.name}</FieldError>
        </Field>
        <Field>
          <FieldLabel id="room-guests-label">Who can stay</FieldLabel>
          <SegmentedControl
            aria-labelledby="room-guests-label"
            value={form.guests}
            onValueChange={(guests) => set({ guests })}
            options={ROOM_GUESTS.map((value) => ({ value, label: ROOM_GUESTS_LABEL[value] }))}
          />
          <FieldDescription>Guests see this on the room before they book.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel id="room-bathroom-label">Bathroom</FieldLabel>
          <SegmentedControl
            aria-labelledby="room-bathroom-label"
            value={form.bathroom}
            onValueChange={(bathroom) => set({ bathroom })}
            options={ROOM_BATHROOMS.map((value) => ({
              value,
              label: value === 'shared' ? 'Shared' : 'In the room',
            }))}
          />
          <FieldDescription>{ROOM_BATHROOM_LABEL[form.bathroom]}.</FieldDescription>
        </Field>
        <Field data-invalid={errors.description ? true : undefined}>
          <FieldLabel htmlFor="room-description">Description</FieldLabel>
          <Textarea
            id="room-description"
            rows={4}
            maxLength={2000}
            placeholder="Air-conditioned, curtains on every bed, lockers, study desks"
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
          />
          <FieldError>{errors.description}</FieldError>
        </Field>
      </section>

      <section
        id="room-photos"
        aria-labelledby="room-photos-title"
        className="flex scroll-mt-20 flex-col gap-3"
      >
        <div>
          <h2 id="room-photos-title" className="text-lg font-semibold">
            Photos
          </h2>
          <p className="text-sm text-muted-foreground">
            Stored once and shown for every bed. A bed can add its own photos too.
          </p>
        </div>
        <PhotoManager
          tiles={photos.tiles}
          max={20}
          onAdd={photos.add}
          onAdjust={photos.adjust}
          onReorder={photos.reorder}
          onAltChange={photos.setAlt}
          onRemove={photos.remove}
          onRetry={photos.retry}
        />
        <PhotoCropSheet {...photos.cropSheetProps} />
      </section>

      <section
        id="room-amenities"
        aria-labelledby="room-amenities-title"
        className="flex scroll-mt-20 flex-col gap-3"
      >
        <div>
          <h2 id="room-amenities-title" className="text-lg font-semibold">
            Amenities
          </h2>
          <p className="text-sm text-muted-foreground">Every bed in the room gets these.</p>
        </div>
        {amenities.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : amenities.isError ? (
          <ErrorState
            title="We couldn't load the amenities"
            message={extractAppError(amenities.error).message}
            onRetry={() => void amenities.refetch()}
          />
        ) : (
          <AmenitiesField
            catalogue={amenities.data}
            value={amenityIds}
            onChange={setAmenityIds}
            locked={propertyAmenityIds}
            lockedNote={PROPERTY_AMENITIES_NOTE}
          />
        )}
      </section>

      <section
        id="room-booking"
        aria-labelledby="room-booking-title"
        className="flex scroll-mt-20 flex-col gap-4"
      >
        <div>
          <h2 id="room-booking-title" className="text-lg font-semibold">
            How guests book this room
          </h2>
          <p className="text-sm text-muted-foreground">Pick one. You can change it any time.</p>
        </div>
        <RadioCards
          aria-labelledby="room-booking-title"
          columns={1}
          value={pricing.booking}
          onValueChange={(booking) => {
            setPricing((current) => ({ ...current, booking }));
            setErrors({});
          }}
          options={[
            {
              value: 'by_bed',
              label: 'By the bed',
              description: 'Each guest books one bed. One price for every bed.',
            },
            {
              value: 'by_bed_or_room',
              label: 'By the bed or the whole room',
              description: 'A group of friends can also book every bed at once, at a room price.',
            },
            {
              value: 'whole_room',
              label: 'Whole room only',
              description: 'Guests always book the whole room.',
            },
          ]}
        />
        {pricing.booking === 'whole_room' ? (
          <Alert data-slot="room-whole-only-note">
            <AlertDescription className="flex flex-col items-start gap-2">
              <span>
                A room that is only ever booked whole is a private room with {beds.length}{' '}
                {beds.length === 1 ? 'bed' : 'beds'}. Add it as a private room instead, then archive
                these beds.
              </span>
              <Button
                variant="outline"
                className="min-h-11 sm:min-h-9"
                nativeButton={false}
                render={<Link to="/units" search={{ add: 'unit' }} />}
              >
                <PlusIcon aria-hidden="true" />
                Add a private room
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-col gap-4">
            <Field data-invalid={errors.bedPrice ? true : undefined}>
              <FieldLabel htmlFor="room-bed-price">Price for each bed</FieldLabel>
              <MoneyInput
                id="room-bed-price"
                value={pricing.bedPrice}
                per={per}
                invalid={errors.bedPrice !== undefined}
                onValueChange={(bedPrice) => {
                  setPricing((current) => ({ ...current, bedPrice }));
                  setErrors({});
                }}
              />
              <FieldDescription>
                Every bed uses it. To price one bed differently (a lower bunk, by the window), open
                that bed.
              </FieldDescription>
              <FieldError>{errors.bedPrice}</FieldError>
            </Field>
            {pricing.booking === 'by_bed_or_room' ? (
              <Field data-invalid={errors.wholeRoomPrice ? true : undefined}>
                <FieldLabel htmlFor="room-whole-price">Price for the whole room</FieldLabel>
                <MoneyInput
                  id="room-whole-price"
                  value={pricing.wholeRoomPrice}
                  per={per}
                  invalid={errors.wholeRoomPrice !== undefined}
                  onValueChange={(wholeRoomPrice) => {
                    setPricing((current) => ({ ...current, wholeRoomPrice }));
                    setErrors({});
                  }}
                />
                <FieldDescription>
                  {pricing.bedPrice !== null
                    ? `${beds.length} beds at the bed price come to ${formatPesos(pricing.bedPrice * beds.length)} ${per}. `
                    : ''}
                  Booking the whole room blocks every bed for those dates, and one bed booked blocks
                  the whole room.
                </FieldDescription>
                <FieldError>{errors.wholeRoomPrice}</FieldError>
              </Field>
            ) : null}
          </div>
        )}
      </section>

      <section aria-labelledby="room-beds-title" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="room-beds-title" className="text-lg font-semibold">
              Beds
            </h2>
            <p className="text-sm text-muted-foreground">
              Each bed has its own rules and status, and uses the room price unless you give it its
              own.
            </p>
          </div>
          <Button
            variant="outline"
            className="min-h-11 shrink-0 sm:min-h-9"
            nativeButton={false}
            render={<Link to="/units" search={{ add: 'beds', room: savedRoom.id }} />}
          >
            <PlusIcon aria-hidden="true" />
            Add a bed
          </Button>
        </div>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {beds.map((bed) => {
            const price = unitPriceText(bed);
            const own =
              savedRoom.bed_price_centavos !== null &&
              bedPriceOf(bed) !== null &&
              bedPriceOf(bed) !== savedRoom.bed_price_centavos;
            return (
              <li key={bed.unit.id}>
                <Link
                  to="/units/$unitId"
                  params={{ unitId: bed.unit.id }}
                  className="press flex min-h-13 items-center gap-3 px-4 py-2.5 outline-none hover-hover:hover:bg-muted/60 focus-visible:bg-muted"
                >
                  <BedSingleIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {bedPartOfName(bed.unit.name, savedRoom.name)}
                    </span>
                    <span className="block text-sm text-muted-foreground tabular">
                      {price ?? 'No price yet'}
                      {own ? ' · Own price' : ''}
                    </span>
                  </span>
                  <UnitStatusBadge status={bed.unit.status} />
                  <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <SaveBar
        dirty={dirty}
        state={state}
        canSave={!offline}
        message={message}
        onSave={() => void onSave()}
        onDiscard={() => {
          setForm(formFrom(savedRoom));
          setAmenityIds([...savedAmenities]);
          photos.reset(shared.room_photos);
          setPricing(pricingFrom(savedRoom, beds));
          setErrors({});
          notify.info('Changes discarded');
        }}
      />
      <LeaveGuardDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
    </div>
  );
}
