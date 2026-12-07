import type {
  CalendarDate,
  PropertyView,
  PublicUnitView,
  StayQuote,
  UnitCalendarView,
} from '@smartapp/core';
import { Badge } from '@smartapp/ui/components/badge';
import { InfoList } from '@smartapp/ui/compositions/info-list';
import { BrandIcon } from '@smartapp/ui/compositions/brand-icon';
import { ArrowLeftIcon, ExternalLinkIcon, ListChecksIcon } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { HeroGallery } from '../property/components/HeroGallery';
import { normalizeMediaSrc } from '../property/media-src';
import { stayPolicyRows } from '../property/policy-rows';
import {
  buildUnitDisplayCards,
  formatUnitCardPrice,
  formatUnitType,
  requiredFeeNote,
  unitFactsLine,
} from '../property/property-rules';
import { formatStayDate } from '../property/stay-words';
import { withStay, type StaySearch } from '../stay/stay-search';
import { UnitAmenities } from './UnitAmenities';
import { UnitBookingCard } from './UnitBookingCard';
import { UnitMonthlyCard } from './UnitMonthlyCard';
import { UnitShareButton } from './UnitShareButton';
import type { QuoteProblem } from './unit-rules';

export interface UnitPageViewProps {
  readonly propertyView: PropertyView;
  readonly unitView: PublicUnitView;
  readonly calendar: UnitCalendarView | null;
  readonly today: CalendarDate;
  readonly search: StaySearch;
  readonly quote: StayQuote | null;
  readonly problem: QuoteProblem | null;
  /** The phone bar goes into the frame's sticky action slot. */
  readonly slot: 'page' | 'bar';
}

/**
 * The unit page (P5-3): photos, facts, price for the guest's dates, what the place offers, the rules
 * for this stay and the other units. Nightly units get the dates card; monthly units the move-in card.
 */
export function UnitPageView({
  propertyView,
  unitView,
  calendar,
  today,
  search,
  quote,
  problem,
  slot,
}: UnitPageViewProps) {
  const { unit, property } = unitView;
  const slug = property.slug;
  const monthly = unit.mode !== 'short_stay';
  const bookable = !unitView.account.is_paused;
  const stayTerms = unitView.stay_terms;
  const contact = { contact: property.contact, replyHours: propertyView.property.reply_hours };

  const booking =
    monthly && unitView.lease_terms ? (
      <UnitMonthlyCard
        unitName={unit.name}
        propertyName={property.name}
        lease={unitView.lease_terms}
        contact={property.contact}
        replyHours={contact.replyHours}
        variant={slot === 'bar' ? 'bar' : 'card'}
      />
    ) : stayTerms ? (
      <UnitBookingCard
        slug={slug}
        unitSlug={unit.slug}
        unitName={unit.name}
        propertyName={property.name}
        fromText={formatUnitCardPrice(unit)}
        feeNote={requiredFeeNote(unit.required_fees)}
        baseNightlyCentavos={stayTerms.base_nightly_centavos}
        calendar={calendar}
        today={today}
        minNights={stayTerms.min_nights}
        maxNights={stayTerms.max_nights}
        maxGuests={unit.max_guests}
        quote={quote}
        problem={problem}
        contact={property.contact}
        replyHours={contact.replyHours}
        bookable={bookable}
        variant={slot === 'bar' ? 'bar' : 'card'}
      />
    ) : null;

  const offlineNote = (
    <p
      data-offline-only
      className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"
    >
      You&apos;re offline. Prices and dates show again when you&apos;re back.
    </p>
  );

  // PA-06: a saved copy never shows dates, prices or Reserve.
  if (slot === 'bar') {
    return (
      <>
        <div data-online-only>{booking}</div>
        {offlineNote}
      </>
    );
  }

  const photos = unitView.photos.map((photo) => ({
    fileId: photo.file_id,
    url: normalizeMediaSrc(photo.url),
    alt: photo.alt_text.trim() || unit.name,
    groupId: unit.id,
    groupLabel: unit.room?.name ?? unit.name,
  }));

  // Other units: beds of the same room first ("Other beds in this room"), then the rest.
  const cards = buildUnitDisplayCards(
    propertyView.units.filter((other) => other.id !== unit.id),
    propertyView.amenities,
  );
  const sameRoom = unit.room
    ? propertyView.units.filter((other) => other.room?.id === unit.room?.id && other.id !== unit.id)
    : [];
  const otherCards = cards.filter((card) => !card.unitIds.some((id) => id === unit.id)).slice(0, 3);
  const googleReviewUrl = property.contact.google_review_url?.trim() || null;

  return (
    <div className="space-y-6 pb-8" data-slot="unit-page">
      <Link
        href={withStay(`/${slug}`, search) + '#units'}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        All units at {property.name}
      </Link>

      {photos.length > 0 ? (
        <HeroGallery
          propertyName={unit.name}
          mosaicPhotos={photos.slice(0, 5)}
          allPhotos={photos}
        />
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <header className="space-y-2 lg:col-start-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="rounded-full">
              {unit.room?.guests === 'ladies'
                ? 'Ladies only'
                : unit.room?.guests === 'gents'
                  ? 'Gents only'
                  : formatUnitType(unit.unit_type)}
            </Badge>
            {monthly ? (
              <Badge variant="outline" className="rounded-full">
                Monthly
              </Badge>
            ) : null}
          </div>
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-heading text-3xl font-semibold tracking-tight">{unit.name}</h1>
            <UnitShareButton unitName={unit.name} propertyName={property.name} />
          </div>
          <p className="text-muted-foreground">{unitFactsLine(unit)}</p>
          {googleReviewUrl ? (
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--page-link,var(--primary))] underline underline-offset-4"
            >
              <BrandIcon brand="google" tile={false} size="sm" />
              See reviews on Google
              <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
            </a>
          ) : null}
        </header>

        <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-6 lg:row-start-1 lg:self-start">
          <div data-online-only>{booking}</div>
          {offlineNote}
        </aside>

        {unit.room?.description || unit.description ? (
          <section aria-labelledby="unit-about" className="space-y-3 lg:col-start-1">
            <h2 id="unit-about" className="font-heading text-xl font-semibold tracking-tight">
              About this {unit.unit_type === 'bed_space' ? 'room' : 'place'}
            </h2>
            <p className="whitespace-pre-line text-card-foreground">
              {unit.room?.description ?? unit.description}
            </p>
          </section>
        ) : null}

        {unitView.lease_terms?.inclusions ? (
          <section aria-labelledby="unit-inclusions" className="space-y-3 lg:col-start-1">
            <h2 id="unit-inclusions" className="font-heading text-xl font-semibold tracking-tight">
              Included in the rent
            </h2>
            <p className="whitespace-pre-line">{unitView.lease_terms.inclusions}</p>
          </section>
        ) : null}

        <div className="lg:col-start-1">
          <UnitAmenities amenities={unitView.amenities} />
        </div>

        <section aria-labelledby="unit-rules" className="space-y-4 lg:col-start-1">
          <h2 id="unit-rules" className="font-heading text-xl font-semibold tracking-tight">
            {monthly ? 'House rules' : 'Rules for this stay'}
          </h2>
          {monthly ? null : (
            <InfoList wrap rows={stayPolicyRows(property)} className="rounded-2xl" />
          )}
          {unitView.house_rules.length > 0 ? (
            <div className="space-y-3 rounded-2xl border border-border bg-card p-5 text-card-foreground">
              {monthly ? null : (
                <p className="flex items-center gap-2 font-medium">
                  <ListChecksIcon
                    aria-hidden="true"
                    className="size-4 text-[var(--card-link,var(--primary))]"
                  />
                  House rules
                </p>
              )}
              <ul className="space-y-2 text-sm text-muted-foreground">
                {unitView.house_rules.map((rule) => (
                  <li key={rule.id} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60"
                    />
                    <span>{rule.body}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {sameRoom.length > 0 || otherCards.length > 0 ? (
          <section aria-labelledby="unit-others" className="space-y-4 lg:col-start-1">
            <h2 id="unit-others" className="font-heading text-xl font-semibold tracking-tight">
              {sameRoom.length > 0
                ? `Other beds in ${unit.room?.name ?? 'this room'}`
                : `Other units at ${property.name}`}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {(sameRoom.length > 0
                ? sameRoom.map((bed) => ({
                    id: bed.id,
                    title: bed.name,
                    href: withStay(`/${slug}/units/${bed.slug}`, search),
                    line: bed.lease_terms
                      ? `Available from ${formatStayDate(bed.lease_terms.available_from)}`
                      : unitFactsLine(bed),
                    price: formatUnitCardPrice(bed),
                    cover: bed.photos[0] ? normalizeMediaSrc(bed.photos[0].url) : null,
                  }))
                : otherCards.map((card) => ({
                    id: card.id,
                    title: card.title,
                    href: withStay(`/${slug}/units/${card.targetUnitSlug}`, search),
                    line: card.factsLine,
                    price: card.priceText,
                    cover: card.coverUrl ? normalizeMediaSrc(card.coverUrl) : null,
                  }))
              ).map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="press flex items-center gap-3 rounded-2xl border border-border bg-card p-3 text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {item.cover ? (
                      <Image
                        src={item.cover}
                        alt=""
                        width={64}
                        height={64}
                        sizes="64px"
                        className="size-16 shrink-0 rounded-xl object-cover"
                        loading="lazy"
                      />
                    ) : null}
                    <span className="min-w-0">
                      <span className="block font-medium">{item.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">
                        {item.line}
                      </span>
                      {item.price ? (
                        <span className="block text-sm font-medium text-[var(--card-link,var(--primary))] tabular">
                          {item.price}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
