'use client';

import { Button } from '@smartapp/ui/components/button';
import { BrandIcon } from '@smartapp/ui/compositions/brand-icon';
import { BadgeCheckIcon, ExternalLinkIcon, MapPinIcon, Share2Icon } from 'lucide-react';
import { useState } from 'react';

import type { StartingPrice } from '../property-rules';
import { LazyShareSheet, LazyVerifiedOwnerSheet } from './LazySheets';

export interface PropertyNameBlockProps {
  readonly name: string;
  readonly tagline: string | null;
  readonly areaLabel: string;
  readonly isVerified: boolean;
  readonly startingPrice: StartingPrice | null;
  readonly googleReviewUrl: string | null;
}

/**
 * Property name block (D77, D79, D80):
 * - Tappable "Verified owner" badge opening the lazy-loaded `VerifiedOwnerSheet`.
 * - Town and province only (E7), plus "See reviews on Google" when set.
 * - Share button moved here from the phone top bar (D79).
 * - Starting price ("from ₱X a night" or "a month") sits under the name on every screen size (D80).
 */
export function PropertyNameBlock({
  name,
  tagline,
  areaLabel,
  isVerified,
  startingPrice,
  googleReviewUrl,
}: PropertyNameBlockProps) {
  const [verifiedOpen, setVerifiedOpen] = useState(false);
  const [verifiedMounted, setVerifiedMounted] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMounted, setShareMounted] = useState(false);

  return (
    <section data-slot="property-name-block" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {isVerified ? (
          <button
            type="button"
            onClick={() => {
              setVerifiedMounted(true);
              setVerifiedOpen(true);
            }}
            aria-haspopup="dialog"
            className="press inline-flex min-h-9 items-center gap-1.5 rounded-full border border-success/25 bg-success-tint px-3 py-1 text-xs font-medium text-foreground outline-none transition-colors duration-fast hover-hover:hover:border-success/50 focus-visible:ring-3 focus-visible:ring-ring"
          >
            <BadgeCheckIcon aria-hidden="true" className="size-3.5 text-success" />
            Verified owner
          </button>
        ) : null}

        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
          <span>{areaLabel}</span>
        </span>

        {googleReviewUrl ? (
          <a
            href={googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-[var(--page-link,var(--property-10-text))] underline underline-offset-4 outline-none hover:opacity-80 focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandIcon brand="google" tile={false} size="xs" />
            <span>See reviews on Google</span>
            <ExternalLinkIcon aria-hidden="true" className="size-3" />
          </a>
        ) : null}
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {name}
          </h1>
          {tagline ? (
            <p className="text-base text-muted-foreground text-pretty">{tagline}</p>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setShareMounted(true);
            setShareOpen(true);
          }}
          aria-label={`Share ${name}`}
          className="min-h-11 shrink-0 gap-1.5 rounded-full px-3.5"
        >
          <Share2Icon aria-hidden="true" className="size-4" />
          <span className="text-sm">Share</span>
        </Button>
      </div>

      {startingPrice ? (
        <p className="font-heading text-lg font-semibold text-[var(--page-link,var(--property-10-text))] tabular sm:text-xl">
          {startingPrice.formatted}
        </p>
      ) : null}

      {shareMounted ? (
        <LazyShareSheet
          open={shareOpen}
          onOpenChange={setShareOpen}
          url={
            typeof window === 'undefined'
              ? ''
              : `${window.location.origin}${window.location.pathname}`
          }
          title={`Share ${name}`}
          shareTitle={name}
          shareText={tagline ?? undefined}
          qrFileName={`${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr`}
        />
      ) : null}

      {verifiedMounted ? (
        <LazyVerifiedOwnerSheet
          open={verifiedOpen}
          onOpenChange={setVerifiedOpen}
          propertyName={name}
        />
      ) : null}
    </section>
  );
}
