import { InfoList } from '@smartapp/ui/compositions/info-list';
import { ArrowLeftIcon, MailIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PropertyFrame } from '@/components/frames/PropertyFrame';
import { PropertyLoadingSkeleton } from '@/features/property/components/PropertyStateView';
import { getServerPropertyResult } from '@/lib/property-server';

interface PrivacyPageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export const metadata: Metadata = { title: 'Privacy notice' };

const COLLECTED = [
  {
    id: 'contact',
    label: 'Your name, mobile number and email',
    description: 'To hold your dates, send your booking and reach you about your stay.',
  },
  {
    id: 'guests',
    label: 'Guest names and IDs, when the property asks for them',
    description:
      'Many buildings need the guest list before arrival. Only the host sees them, and ID pictures are deleted 7 days after check-out.',
  },
  {
    id: 'payments',
    label: 'Payment proofs and reference numbers',
    description:
      'So the host can check your payment. The pictures are deleted 30 days after approval.',
  },
  {
    id: 'messages',
    label: 'Messages in your booking conversation',
    description: 'Kept with the booking; the conversation closes 30 days after check-out.',
  },
];

/**
 * Privacy notice (PA-07, F17, RA 10173 Data Privacy Act): a short Tagalog summary first, then what is
 * collected and why, how long it is kept, and who to contact.
 */
async function PrivacyInner({ params }: PrivacyPageProps) {
  const { slug } = await params;
  const result = await getServerPropertyResult(slug);
  if (result.kind !== 'ok' || !result.propertyView.page.published) notFound();
  const { property } = result.propertyView;

  return (
    <PropertyFrame propertyView={result.propertyView}>
      <article className="mx-auto max-w-2xl space-y-6 pb-10">
        <Link
          href={`/${slug}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          Back to {property.name}
        </Link>
        <header className="space-y-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Privacy notice</h1>
          <p className="text-muted-foreground">
            How {property.name} handles your details when you book through this page.
          </p>
        </header>

        <section
          aria-labelledby="privacy-summary"
          className="space-y-2 rounded-2xl border border-border bg-card p-5 text-card-foreground"
        >
          <h2 id="privacy-summary" className="font-heading text-lg font-semibold">
            Sa madaling salita
          </h2>
          <p lang="tl">
            Kinukuha lang namin ang kailangan para sa booking mo: pangalan, numero, email, at
            patunay ng bayad. Hindi namin ito ibinebenta o ibinibigay sa iba. Binubura ang mga
            larawan ng bayad 30 araw matapos aprubahan. Para sa tanong o pagbura ng iyong datos,
            sumulat sa {property.privacy_contact}.
          </p>
        </section>

        <section aria-labelledby="privacy-collected" className="space-y-3">
          <h2 id="privacy-collected" className="font-heading text-xl font-semibold">
            What we collect and why
          </h2>
          <InfoList wrap rows={COLLECTED} className="rounded-2xl" />
        </section>

        <section aria-labelledby="privacy-rights" className="space-y-3">
          <h2 id="privacy-rights" className="font-heading text-xl font-semibold">
            Your rights
          </h2>
          <p>
            Under the Data Privacy Act of 2012 (RA 10173) you can ask to see, correct or delete your
            details, and to stop receiving messages. We never sell your details and never send them
            to advertisers.
          </p>
        </section>

        <section aria-labelledby="privacy-contact" className="space-y-3">
          <h2 id="privacy-contact" className="font-heading text-xl font-semibold">
            Contact
          </h2>
          <InfoList
            rows={[
              {
                id: 'email',
                icon: <MailIcon aria-hidden="true" className="size-4" />,
                label: property.privacy_contact,
                description: `Privacy contact for ${property.name}`,
                href: `mailto:${property.privacy_contact}`,
              },
            ]}
            wrap
            className="rounded-2xl"
          />
          <p className="text-sm text-muted-foreground">
            This page is run on Smart App PH. The host decides how your booking details are used.
          </p>
        </section>
      </article>
    </PropertyFrame>
  );
}

export default function PrivacyPage(props: PrivacyPageProps) {
  return (
    <Suspense fallback={<PropertyLoadingSkeleton />}>
      <PrivacyInner {...props} />
    </Suspense>
  );
}
