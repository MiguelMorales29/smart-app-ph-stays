import { readErrorDetails, unitSlugSchema, type StayQuote } from '@smartapp/core';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PropertyFrame } from '@/components/frames/PropertyFrame';
import {
  PropertyErrorView,
  PropertyLoadingSkeleton,
} from '@/features/property/components/PropertyStateView';
import { normalizeMediaSrc } from '@/features/property/media-src';
import { unitFactsLine } from '@/features/property/property-rules';
import { hasStayDates, parseStaySearch } from '@/features/stay/stay-search';
import { UnitPageView } from '@/features/unit/UnitPageView';
import { quoteProblemText, type QuoteProblem } from '@/features/unit/unit-rules';
import {
  failedResult,
  getServerPropertyResult,
  getServerSource,
  type RawSearchParams,
} from '@/lib/property-server';

interface UnitPageProps {
  readonly params: Promise<{ readonly slug: string; readonly unit: string }>;
  readonly searchParams: Promise<RawSearchParams>;
}

async function loadUnit(slug: string, unitSlug: string, search: RawSearchParams) {
  if (!unitSlugSchema.safeParse(unitSlug).success) return { kind: 'not_found' as const };
  const propertyResult = await getServerPropertyResult(slug, search);
  if (propertyResult.kind !== 'ok') return propertyResult;
  const { source, errorPack } = await getServerSource(search);
  const unitRes = await source.getPublicUnit({ slug, unitSlug }, { role: 'guest' });
  if (!unitRes.ok) return failedResult(unitRes.error, errorPack);
  return { kind: 'ok' as const, propertyResult, unitView: unitRes.data, source };
}

export async function generateMetadata({ params, searchParams }: UnitPageProps): Promise<Metadata> {
  const [{ slug, unit }, search] = await Promise.all([params, searchParams]);
  const loaded = await loadUnit(slug, unit, search);
  if (loaded.kind !== 'ok') return {};
  const { unitView } = loaded;
  const cover = unitView.photos[0];
  return {
    title: `${unitView.unit.name} · ${unitView.property.name}`,
    description: `${unitFactsLine(unitView.unit)} in ${unitView.property.city}. Book direct with ${unitView.property.name}.`,
    ...(cover ? { openGraph: { images: [{ url: normalizeMediaSrc(cover.url) }] } } : {}),
  };
}

async function UnitInner({ params, searchParams }: UnitPageProps) {
  const [{ slug, unit }, search] = await Promise.all([params, searchParams]);
  const loaded = await loadUnit(slug, unit, search);
  if (loaded.kind === 'not_found') notFound();
  if (loaded.kind === 'offline')
    return <PropertyErrorView kind="offline" message={loaded.message} />;
  if (loaded.kind === 'error') {
    return <PropertyErrorView kind="error" message={loaded.message} code={loaded.code} />;
  }

  const { propertyResult, unitView, source } = loaded;
  const { propertyView, today } = propertyResult;
  if (!propertyView.page.published) notFound();

  const stay = parseStaySearch(search);
  const nightly = unitView.unit.mode === 'short_stay' && unitView.stay_terms !== null;
  const calendarRes = nightly
    ? await source.getUnitCalendar({ unitId: unitView.unit.id }, { role: 'guest' })
    : null;
  const calendar = calendarRes?.ok ? calendarRes.data : null;

  let quote: StayQuote | null = null;
  let problem: QuoteProblem | null = null;
  if (nightly && hasStayDates(stay) && unitView.stay_terms) {
    const res = await source.quoteStay(
      {
        unitId: unitView.unit.id,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        adults: stay.adults,
        children: stay.children,
      },
      { role: 'guest' },
    );
    if (res.ok) {
      quote = res.data;
    } else {
      problem = quoteProblemText(res.error.code, readErrorDetails(res.error).reason, {
        ...unitView.stay_terms,
        max_guests: unitView.unit.max_guests,
      });
    }
  }

  const view = (slot: 'page' | 'bar') => (
    <UnitPageView
      propertyView={propertyView}
      unitView={unitView}
      calendar={calendar}
      today={today}
      search={stay}
      quote={quote}
      problem={problem}
      slot={slot}
    />
  );

  return (
    <PropertyFrame
      propertyView={propertyView}
      actionBar={view('bar')}
      actionBarClassName="lg:hidden"
    >
      {view('page')}
    </PropertyFrame>
  );
}

export default function UnitDetailPage(props: UnitPageProps) {
  return (
    <Suspense fallback={<PropertyLoadingSkeleton />}>
      <UnitInner {...props} />
    </Suspense>
  );
}
