import {
  MAX_UPLOAD_SIZE_BYTES,
  SETUP_STEP_KEYS,
  addDays,
  appError,
  bedsFollowingRoomPrice,
  centavos,
  checkSlugFormat,
  countPlanUnits,
  err,
  formatWallTime12h,
  getPageChangesList,
  hasListingPhotos,
  isValidBankAccount,
  isValidWalletMobile,
  manilaToday,
  nightsBetween,
  normalizeBankAccount,
  normalizePhMobile,
  ok,
  operations,
  reasonError,
  slugifyPropertyName,
  suggestAlternativeSlugs,
  unitPhotosFor,
  words,
  type AccountDeletionRequestView,
  type Clock,
  type DemoWorld,
  type FilesRow,
  type HouseRulesRow,
  type ListingPhotosRow,
  type OperationName,
  type OwnerPhotoView,
  type OwnerUnitDetailView,
  type OwnerUnitListItemView,
  type PaymentAccountsRow,
  type PlanCountableUnit,
  type PropertiesRow,
  type PropertyPageDraft,
  type RateOverridesRow,
  type Result,
  type RoomsRow,
  type SetupChecklistItemView,
  type UnitFeesRow,
  type UnitStayTermsRow,
  type UnitsRow,
  type WeekdayRatesRow,
  type WeeklyHours,
} from '@smartapp/core';
import type { z } from 'zod';

import { mediaUrl, type MediaConfig } from '../media.js';
import type { ParsedDataSourceHandlers, Session } from '../source.js';
import {
  addHoursIso,
  buildPropertyView,
  nowIsoFromClock,
  type DemoIdAllocator,
} from './helpers.js';

export const DEMO_OWNER_PASSWORD = 'demo-owner-pass';
export const DEMO_PASSWORD_CODE = '123456';

const ALLOWED_IMAGE_MIMES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

const MAX_PROPERTY_PHOTOS = 10;
const MAX_UNIT_PHOTOS = 20;
const MAX_BANK_ACCOUNTS = 3;
const MAX_SLUG_CHANGES_PER_YEAR = 3;
const MAX_SIGN_IN_FAILURES = 5;
const SIGN_IN_LOCK_MINUTES = 15;
const MAX_CODE_FAILURES = 5;
const CODE_TTL_MINUTES = 15;
const DELETION_WAIT_DAYS = 7;

export interface MemoryAuthState {
  readonly passwordsByEmail: Map<string, string>;
  readonly signInFailuresByEmail: Map<string, { count: number; lockedUntilMs: number | null }>;
  readonly passwordCodesByEmail: Map<
    string,
    { code: string; attempts: number; expiresAtMs: number }
  >;
  readonly signupCodesByEmail: Map<string, { code: string; attempts: number; expiresAtMs: number }>;
  readonly deletionByAccountId: Map<string, AccountDeletionRequestView>;
  readonly slugChangesByPropertyId: Map<string, number[]>;
}

export function createMemoryAuthState(world: DemoWorld, clock: Clock): MemoryAuthState {
  const passwordsByEmail = new Map<string, string>();
  for (const account of world.accounts) {
    passwordsByEmail.set(account.contact_email.toLowerCase(), DEMO_OWNER_PASSWORD);
  }
  const slugChangesByPropertyId = new Map<string, number[]>();
  const nowMs = clock.now().getTime();
  for (const prop of world.properties) {
    if (prop.old_slugs.length > 0) {
      slugChangesByPropertyId.set(
        prop.id,
        prop.old_slugs.map(() => nowMs),
      );
    }
  }
  return {
    passwordsByEmail,
    signInFailuresByEmail: new Map(),
    passwordCodesByEmail: new Map(),
    signupCodesByEmail: new Map(),
    deletionByAccountId: new Map(),
    slugChangesByPropertyId,
  };
}

export interface OwnerHandlerContext {
  readonly world: DemoWorld;
  readonly clock: Clock;
  readonly ids: DemoIdAllocator;
  readonly mediaConfig: MediaConfig;
  readonly auth: MemoryAuthState;
  readonly enforcePlanLimit?: boolean | undefined;
  readonly beforeCall: <K extends OperationName>(
    opName: K,
    session: Session,
  ) => Promise<Result<void>>;
  readonly requireOwnerAccountMatch: (session: Session, accountId: string) => Result<string>;
  readonly runIdempotent: <K extends OperationName, T>(
    scope: K,
    key: string,
    accountId: string | null,
    payload: unknown,
    outputSchema: z.ZodType<T>,
    action: () => Promise<Result<T>>,
  ) => Promise<Result<T>>;
}

function parseDemoGoogleCredential(
  credential: string,
): { readonly email: string; readonly fullName: string } | null {
  if (!credential.startsWith('demo-google:')) return null;
  const rest = credential.slice('demo-google:'.length);
  const sep = rest.indexOf(':');
  if (sep <= 0) return null;
  const email = rest.slice(0, sep).trim().toLowerCase();
  const fullName = rest.slice(sep + 1).trim();
  if (!email.includes('@') || fullName.length === 0 || fullName.length > 80) {
    return null;
  }
  return { email, fullName };
}

function checkNotStale(expectedUpdatedAt: string | null, actualUpdatedAt: string): Result<void> {
  // Imitates optimistic concurrency check `where updated_at = $expected_updated_at`.
  if (expectedUpdatedAt !== null && expectedUpdatedAt !== actualUpdatedAt) {
    return err(reasonError('not_allowed', 'changed_elsewhere'));
  }
  return ok(undefined);
}

function hasOverlappingWeeklyHours(hours: WeeklyHours | null): boolean {
  if (hours === null) return false;
  const days = [hours.mon, hours.tue, hours.wed, hours.thu, hours.fri, hours.sat, hours.sun];
  for (const dayRanges of days) {
    const sorted = [...dayRanges].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (prev && curr && curr.start < prev.end) {
        return true;
      }
    }
  }
  return false;
}

export function checkUnitLimitForAccount(
  world: DemoWorld,
  accountId: string,
  addingUnits: readonly PlanCountableUnit[],
  enforcePlanLimit = true,
): Result<void> {
  if (!enforcePlanLimit) {
    return ok(undefined);
  }
  // Imitates DB plan unit-limit trigger (O4): active plan units <= plan.included_units + subscription.extra_units.
  // Each room of bed spaces counts as Math.ceil(beds / 12) units; standalone units count as 1.
  // Pending accounts without an active subscription fall back to the standard plan's included_units (5).
  const activeAccountUnits = world.units.filter(
    (u) => u.account_id === accountId && u.archived_at === null,
  );
  const used = countPlanUnits(activeAccountUnits);
  const after = countPlanUnits([...activeAccountUnits, ...addingUnits]);
  const sub = world.subscriptions.find((s) => s.account_id === accountId);
  const plan =
    (sub ? world.plans.find((p) => p.id === sub.plan_id) : undefined) ??
    world.plans.find((p) => p.code === 'standard');
  const limit = (plan?.included_units ?? 5) + (sub?.extra_units ?? 0);

  if (after > limit) {
    return err(reasonError('not_allowed', 'unit_limit', { limit, used }));
  }
  return ok(undefined);
}

export function validateSlugChangeInMemory(params: {
  readonly world: DemoWorld;
  readonly auth: MemoryAuthState;
  readonly clock: Clock;
  readonly rawSlug: string;
  readonly fieldName: 'slug' | 'newSlug';
  readonly existingProperty: PropertiesRow | null;
}): Result<string> {
  const { world, auth, clock, rawSlug, fieldName, existingProperty } = params;
  const format = checkSlugFormat(rawSlug);
  if (format === 'invalid') {
    return err(
      reasonError('not_allowed', 'invalid_input', {
        fields: { [fieldName]: 'Use 3 to 40 lowercase letters, numbers or hyphens.' },
      }),
    );
  }
  if (format === 'reserved') {
    return err(
      reasonError('not_allowed', 'slug_reserved', {
        fields: { [fieldName]: words.errorReasons.slug_reserved },
      }),
    );
  }

  // Imitates unique constraint across properties.slug and properties.old_slugs.
  const isTakenByAnother = world.properties.some(
    (p) => p.id !== existingProperty?.id && (p.slug === rawSlug || p.old_slugs.includes(rawSlug)),
  );
  if (isTakenByAnother) {
    return err(
      reasonError('not_allowed', 'slug_taken', {
        fields: { [fieldName]: words.errorReasons.slug_taken },
      }),
    );
  }

  if (existingProperty !== null && existingProperty.slug !== rawSlug) {
    // Imitates DB slug change rate limit: at most 3 slug changes per 365 days.
    const nowMs = clock.now().getTime();
    const oneYearAgoMs = nowMs - 365 * 24 * 3_600_000;
    const recentChanges = (auth.slugChangesByPropertyId.get(existingProperty.id) ?? []).filter(
      (ts) => ts >= oneYearAgoMs,
    );
    if (recentChanges.length >= MAX_SLUG_CHANGES_PER_YEAR) {
      return err(
        reasonError('not_allowed', 'slug_change_limit', {
          fields: { [fieldName]: words.errorReasons.slug_change_limit },
        }),
      );
    }
  }

  return ok(rawSlug);
}

export function recordSlugChangeTimestamp(
  auth: MemoryAuthState,
  clock: Clock,
  propertyId: string,
): void {
  const nowMs = clock.now().getTime();
  const oneYearAgoMs = nowMs - 365 * 24 * 3_600_000;
  const recent = (auth.slugChangesByPropertyId.get(propertyId) ?? []).filter(
    (ts) => ts >= oneYearAgoMs,
  );
  recent.push(nowMs);
  auth.slugChangesByPropertyId.set(propertyId, recent);
}

function toOwnerPhotoView(
  photo: ListingPhotosRow,
  world: DemoWorld,
  mediaConfig: MediaConfig,
): OwnerPhotoView {
  const file = world.files.find((f) => f.id === photo.file_id);
  const url = file ? mediaUrl(file, mediaConfig) : '/missing.webp';
  return { ...photo, url };
}

function buildUnitDetailView(
  world: DemoWorld,
  mediaConfig: MediaConfig,
  unit: UnitsRow,
): OwnerUnitDetailView {
  const stayTerms = world.unit_stay_terms.find((t) => t.unit_id === unit.id) ?? null;
  const leaseTerms = world.unit_lease_terms.find((t) => t.unit_id === unit.id) ?? null;
  const weekdayRates = world.weekday_rates
    .filter((r) => r.unit_id === unit.id)
    .sort((a, b) => a.iso_weekday - b.iso_weekday);
  const rateOverrides = world.rate_overrides
    .filter((r) => r.unit_id === unit.id)
    .sort((a, b) => a.during.start.localeCompare(b.during.start));
  const fees = world.unit_fees
    .filter((f) => f.unit_id === unit.id)
    .sort((a, b) => a.sort_order - b.sort_order);
  const photos = world.listing_photos
    .filter((p) => p.unit_id === unit.id)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((p) => toOwnerPhotoView(p, world, mediaConfig));
  const roomPhotos =
    unit.room_id === null
      ? []
      : world.listing_photos
          .filter((p) => p.unit_id === null && p.room_id === unit.room_id)
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((p) => toOwnerPhotoView(p, world, mediaConfig));
  const amenityIds = world.unit_amenities
    .filter((ua) => ua.unit_id === unit.id)
    .map((ua) => ua.amenity_id);

  return {
    unit,
    room: roomFor(world, unit),
    stay_terms: stayTerms,
    lease_terms: leaseTerms,
    weekday_rates: weekdayRates,
    rate_overrides: rateOverrides,
    fees,
    photos,
    room_photos: roomPhotos,
    amenity_ids: amenityIds,
  };
}

const ROOM_NAME_TAKEN = reasonError('not_allowed', 'invalid_input', {
  fields: { name: 'You already have a room with this name.' },
});

function roomFor(world: DemoWorld, unit: UnitsRow): RoomsRow | null {
  return unit.room_id === null ? null : (world.rooms.find((r) => r.id === unit.room_id) ?? null);
}

/** Imitates the database rule (F24, AUDIT-1 A20): a unit with any booking, hold or lease is kept. */
function unitWasEverBooked(world: DemoWorld, unitId: string): boolean {
  return (
    world.bookings.some((b) => b.unit_id === unitId) ||
    world.unit_occupancy.some(
      (o) =>
        o.unit_id === unitId && (o.kind === 'booking' || o.kind === 'lease' || o.kind === 'hold'),
    )
  );
}

/** Imitates the database rule (R-1b): a bed space sits in a room of the same property. */
function checkRoomForUnit(
  world: DemoWorld,
  accountId: string,
  propertyId: string,
  unitType: UnitsRow['unit_type'],
  roomId: string | null,
): Result<void> {
  if (unitType !== 'bed_space') {
    return roomId === null
      ? ok(undefined)
      : err(
          reasonError('not_allowed', 'invalid_input', {
            fields: { roomId: 'Only beds sit in a room.' },
          }),
        );
  }
  if (roomId === null) {
    return err(
      reasonError('not_allowed', 'invalid_input', {
        fields: { roomId: 'Pick the room for this bed.' },
      }),
    );
  }
  const room = world.rooms.find((r) => r.id === roomId && r.account_id === accountId);
  if (!room || room.property_id !== propertyId) return err(appError('not_found'));
  return ok(undefined);
}

function verifyOwnerPassword(
  world: DemoWorld,
  auth: MemoryAuthState,
  accountId: string,
  password: string,
): Result<void> {
  // Imitates re-authentication check against Auth password hash before editing payment accounts.
  const account = world.accounts.find((a) => a.id === accountId);
  if (!account) return err(appError('not_found'));
  const expected = auth.passwordsByEmail.get(account.contact_email.toLowerCase());
  if (expected === undefined || expected !== password) {
    return err(
      reasonError('not_allowed', 'wrong_password', {
        fields: { password: words.errorReasons.wrong_password },
      }),
    );
  }
  return ok(undefined);
}

function consumePasswordCode(
  auth: MemoryAuthState,
  clock: Clock,
  email: string,
  code: string,
): Result<void> {
  // Imitates DB password-code verification: 5 wrong attempts invalidate the active code.
  const normalized = email.toLowerCase();
  const entry = auth.passwordCodesByEmail.get(normalized);
  const nowMs = clock.now().getTime();
  if (!entry || entry.expiresAtMs <= nowMs) {
    if (entry) auth.passwordCodesByEmail.delete(normalized);
    return err(appError('not_allowed', 'That code is wrong or expired. Ask for a new code.'));
  }
  if (entry.code !== code) {
    entry.attempts += 1;
    if (entry.attempts >= MAX_CODE_FAILURES) {
      auth.passwordCodesByEmail.delete(normalized);
    }
    return err(appError('not_allowed', 'That code is wrong or expired. Ask for a new code.'));
  }
  auth.passwordCodesByEmail.delete(normalized);
  return ok(undefined);
}

type P4OwnerOperationName =
  | 'applyAsOwner'
  | 'signIn'
  | 'signInWithGoogle'
  | 'listPlans'
  | 'requestSignupCode'
  | 'verifySignupCode'
  | 'requestPasswordCode'
  | 'resetPassword'
  | 'getMyAccount'
  | 'getSetupChecklist'
  | 'getOwnerProperty'
  | 'saveProperty'
  | 'checkSlug'
  | 'listOwnerUnits'
  | 'getOwnerUnit'
  | 'saveUnit'
  | 'createBedSpaces'
  | 'setUnitStatus'
  | 'reorderUnits'
  | 'archiveUnit'
  | 'saveRoom'
  | 'setRoomAmenities'
  | 'setRoomPricing'
  | 'deleteUnit'
  | 'saveAmenity'
  | 'removeAmenity'
  | 'setPropertyAmenities'
  | 'setSpecialDays'
  | 'listAmenities'
  | 'saveUnitPrices'
  | 'requestUpload'
  | 'confirmUpload'
  | 'saveListingPhotos'
  | 'listPaymentAccounts'
  | 'savePaymentAccount'
  | 'setPaymentAccountActive'
  | 'reorderPaymentAccounts'
  | 'savePolicies'
  | 'saveHours'
  | 'updateProfile'
  | 'setProfilePicture'
  | 'changePassword'
  | 'signOutEverywhere'
  | 'requestAccountDeletion'
  | 'getPageEditor'
  | 'savePageDraft'
  | 'discardPageDraft'
  | 'getPageChanges';

function buildDefaultPropertyPageDraft(
  property: {
    readonly name: string;
    readonly tagline: string | null;
    readonly description: string | null;
    readonly logo_file_id: string | null;
  },
  hostDisplayName: string,
): PropertyPageDraft {
  return {
    logo: property.logo_file_id,
    tagline: property.tagline,
    about: property.description ? property.description.slice(0, 600) : null,
    look: {
      brandColor: '#2563EB',
      pageColor: '#F8FAFC',
      cardColor: '#FFFFFF',
      accentColor: '#10B981',
      logoShape: 'rounded',
      fontPair: 'malinaw',
      banners: [],
      bannerAutoplay: true,
      bannerSeconds: 5,
      unitCardAutoplay: false,
      unitCardSeconds: 7,
      announcement: null,
      sections: {},
    },
    install: {
      homeScreenName: property.name.slice(0, 12),
      splashColor: '#F8FAFC',
      splashAnimation: true,
      showName: true,
      showTagline: false,
    },
    hero: { cover: null, photos: [] },
    host: {
      displayName: hostDisplayName,
      photoFile: null,
      languages: ['English', 'Tagalog'],
    },
    units: [],
    highlights: [],
    faq: [],
    seo: {
      title: property.name.slice(0, 60),
      description: property.tagline ? property.tagline.slice(0, 155) : null,
      sharePictureFile: null,
      hideFromSearch: true,
    },
  };
}

export type P4OwnerHandlers = Pick<ParsedDataSourceHandlers, P4OwnerOperationName>;

export function createOwnerHandlers(ctx: OwnerHandlerContext): P4OwnerHandlers {
  const {
    world,
    clock,
    ids,
    mediaConfig,
    auth,
    enforcePlanLimit = true,
    beforeCall,
    requireOwnerAccountMatch,
    runIdempotent,
  } = ctx;

  return {
    async applyAsOwner(input, session) {
      const guard = await beforeCall('applyAsOwner', session);
      if (!guard.ok) return guard;

      return runIdempotent(
        'applyAsOwner',
        input.idempotencyKey,
        null,
        input,
        operations.applyAsOwner.output,
        async () => {
          let email: string;
          let storedPassword = DEMO_OWNER_PASSWORD;
          if (input.method === 'google') {
            const parsedCred = parseDemoGoogleCredential(input.credential);
            if (!parsedCred) {
              return err(appError('not_allowed', 'Could not verify your Google account.'));
            }
            email = parsedCred.email;
          } else {
            email = input.email.trim().toLowerCase();
            storedPassword = input.password;
          }

          // Imitates unique index on auth user email / accounts.contact_email.
          const emailTaken = world.accounts.some((a) => a.contact_email.toLowerCase() === email);
          if (emailTaken) {
            return err(
              reasonError('not_allowed', 'email_taken', {
                fields: { email: words.errorReasons.email_taken },
              }),
            );
          }

          const normalizedMobile = normalizePhMobile(input.mobile);
          if (normalizedMobile === null) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { mobile: 'Enter a valid Philippine mobile number.' },
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);
          const profileId = ids.next('0002');
          const accountId = ids.next('0001');
          const memberId = ids.next('0003');
          const applicationId = ids.next('0036');

          const initials = input.fullName
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? '')
            .join('');

          const profile = {
            id: profileId,
            full_name: input.fullName.trim(),
            avatar: { kind: 'initials' as const, text: initials || 'OW', theme: 'sky' as const },
            photo_file_id: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.profiles.push(profile);

          const account = {
            id: accountId,
            name: (input.placeName ?? input.fullName).trim(),
            status: 'pending' as const,
            is_demo: true,
            contact_email: email,
            contact_mobile: normalizedMobile,
            notify_email: email,
            timezone: 'Asia/Manila',
            currency: 'PHP',
            approved_at: null,
            approved_by: null,
            verified_at: null,
            verified_by: null,
            verification_note: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.accounts.push(account);

          world.account_members.push({
            id: memberId,
            account_id: accountId,
            profile_id: profileId,
            role: 'owner',
            status: 'active',
            notify: {
              new_booking: true,
              payment_to_check: true,
              storage_80: true,
              storage_full: true,
              plan_due: true,
              send_to: null,
            },
            created_at: nowIso,
            updated_at: nowIso,
          });

          const application = {
            id: applicationId,
            account_id: accountId,
            rents: input.rents,
            unit_count_band: input.unitCountBand,
            property_count_band: input.propertyCountBand,
            city: input.city.trim(),
            facebook_page: input.facebookPage,
            sign_up_method: input.method,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.owner_applications.push(application);

          world.account_counters.push(
            { account_id: accountId, kind: 'booking', last_value: 0, updated_at: nowIso },
            { account_id: accountId, kind: 'receipt', last_value: 0, updated_at: nowIso },
          );

          auth.passwordsByEmail.set(email, storedPassword);

          return ok({
            account,
            profile,
            application,
            session: { role: 'owner' as const, accountId, profileId },
          });
        },
      );
    },

    async signIn(input, session) {
      const guard = await beforeCall('signIn', session);
      if (!guard.ok) return guard;

      const email = input.email.trim().toLowerCase();
      const nowMs = clock.now().getTime();
      const genericErr = appError('not_allowed', 'Check your email and password and try again.');

      // Imitates Auth rate-limiting rule: 5 failed sign-ins trigger a 15-minute lockout.
      const failState = auth.signInFailuresByEmail.get(email);
      if (failState?.lockedUntilMs !== null && failState !== undefined) {
        if (failState.lockedUntilMs > nowMs) {
          return err(genericErr);
        }
        auth.signInFailuresByEmail.delete(email);
      }

      const recordFailure = () => {
        const current = auth.signInFailuresByEmail.get(email) ?? { count: 0, lockedUntilMs: null };
        const nextCount = current.count + 1;
        auth.signInFailuresByEmail.set(email, {
          count: nextCount,
          lockedUntilMs:
            nextCount >= MAX_SIGN_IN_FAILURES ? nowMs + SIGN_IN_LOCK_MINUTES * 60_000 : null,
        });
      };

      // Imitates generic auth response: unknown email and wrong password return the same not_allowed error.
      const account = world.accounts.find((a) => a.contact_email.toLowerCase() === email);
      const storedPassword = auth.passwordsByEmail.get(email);
      if (!account || storedPassword === undefined || storedPassword !== input.password) {
        recordFailure();
        return err(genericErr);
      }

      const member = world.account_members.find(
        (m) => m.account_id === account.id && m.role === 'owner' && m.status === 'active',
      );
      const profile = member ? world.profiles.find((p) => p.id === member.profile_id) : undefined;
      if (!member || !profile) {
        recordFailure();
        return err(genericErr);
      }

      auth.signInFailuresByEmail.delete(email);
      return ok({
        account,
        profile,
        session: { role: 'owner' as const, accountId: account.id, profileId: profile.id },
      });
    },

    async signInWithGoogle(input, session) {
      const guard = await beforeCall('signInWithGoogle', session);
      if (!guard.ok) return guard;

      // Imitates Google ID token verification (real token verification arrives in Phase 11).
      const parsed = parseDemoGoogleCredential(input.credential);
      if (!parsed) {
        return err(appError('not_allowed', 'Could not verify your Google account.'));
      }

      const account = world.accounts.find((a) => a.contact_email.toLowerCase() === parsed.email);
      if (!account) {
        return ok({
          kind: 'needs_application' as const,
          email: parsed.email,
          fullName: parsed.fullName,
        });
      }

      const member = world.account_members.find(
        (m) => m.account_id === account.id && m.role === 'owner' && m.status === 'active',
      );
      const profile = member ? world.profiles.find((p) => p.id === member.profile_id) : undefined;
      if (!member || !profile) {
        return ok({
          kind: 'needs_application' as const,
          email: parsed.email,
          fullName: parsed.fullName,
        });
      }

      return ok({
        kind: 'signed_in' as const,
        account,
        profile,
        session: { role: 'owner' as const, accountId: account.id, profileId: profile.id },
      });
    },

    async listPlans(_input, session) {
      const guard = await beforeCall('listPlans', session);
      if (!guard.ok) return guard;
      return ok(
        world.plans
          .filter((plan) => plan.is_active)
          .map((plan) => ({
            code: plan.code,
            name: plan.name,
            price_centavos: plan.price_centavos,
            included_units: plan.included_units,
            extra_unit_centavos: plan.extra_unit_centavos,
            trial_days: plan.trial_days,
          })),
      );
    },

    async requestSignupCode(input, session) {
      const guard = await beforeCall('requestSignupCode', session);
      if (!guard.ok) return guard;

      return runIdempotent(
        'requestSignupCode',
        input.idempotencyKey,
        null,
        input,
        operations.requestSignupCode.output,
        async () => {
          const email = input.email.trim().toLowerCase();
          // Imitates the sign-up email check (Phase 11 sends the real email): every new
          // applicant gets the demo code 123456, valid for 15 minutes.
          auth.signupCodesByEmail.set(email, {
            code: DEMO_PASSWORD_CODE,
            attempts: 0,
            expiresAtMs: clock.now().getTime() + CODE_TTL_MINUTES * 60_000,
          });
          return ok({ queued: true });
        },
      );
    },

    async verifySignupCode(input, session) {
      const guard = await beforeCall('verifySignupCode', session);
      if (!guard.ok) return guard;

      const email = input.email.trim().toLowerCase();
      const wrong = appError('not_allowed', 'That code is wrong or expired. Ask for a new code.', {
        fields: { code: 'That code is wrong or expired. Ask for a new code.' },
      });
      // Imitates the DB code check: 5 wrong tries or 15 minutes end the code.
      const entry = auth.signupCodesByEmail.get(email);
      if (!entry || entry.expiresAtMs < clock.now().getTime()) {
        auth.signupCodesByEmail.delete(email);
        return err(wrong);
      }
      if (entry.code !== input.code) {
        entry.attempts += 1;
        if (entry.attempts >= MAX_CODE_FAILURES) auth.signupCodesByEmail.delete(email);
        return err(wrong);
      }
      auth.signupCodesByEmail.delete(email);
      return ok({ verified: true as const });
    },

    async requestPasswordCode(input, session) {
      const guard = await beforeCall('requestPasswordCode', session);
      if (!guard.ok) return guard;

      return runIdempotent(
        'requestPasswordCode',
        input.idempotencyKey,
        null,
        input,
        operations.requestPasswordCode.output,
        async () => {
          const email = input.email.trim().toLowerCase();
          const account = world.accounts.find((a) => a.contact_email.toLowerCase() === email);
          // Imitates non-enumerating password reset: always succeeds even for unknown emails.
          if (account) {
            const nowMs = clock.now().getTime();
            const nowIso = nowIsoFromClock(clock);
            auth.passwordCodesByEmail.set(email, {
              code: DEMO_PASSWORD_CODE,
              attempts: 0,
              expiresAtMs: nowMs + CODE_TTL_MINUTES * 60_000,
            });
            world.notifications_outbox.push({
              id: ids.next('001c'),
              account_id: account.id,
              channel: 'email',
              template: 'owner.password_code',
              customer_id: null,
              profile_id: null,
              to_email: email,
              payload: { kind: 'password_code' },
              dedupe_key: `owner.password_code:${input.idempotencyKey}`,
              status: 'pending',
              attempts: 0,
              next_attempt_at: nowIso,
              last_error: null,
              sent_at: null,
              created_at: nowIso,
              updated_at: nowIso,
            });
          }
          return ok({ queued: true });
        },
      );
    },

    async resetPassword(input, session) {
      const guard = await beforeCall('resetPassword', session);
      if (!guard.ok) return guard;

      return runIdempotent(
        'resetPassword',
        input.idempotencyKey,
        null,
        input,
        operations.resetPassword.output,
        async () => {
          const email = input.email.trim().toLowerCase();
          const check = consumePasswordCode(auth, clock, email, input.code);
          if (!check.ok) return check;

          const account = world.accounts.find((a) => a.contact_email.toLowerCase() === email);
          if (!account) {
            return err(
              appError('not_allowed', 'That code is wrong or expired. Ask for a new code.'),
            );
          }

          auth.passwordsByEmail.set(email, input.newPassword);
          auth.signInFailuresByEmail.delete(email);
          return ok({ reset: true });
        },
      );
    },

    async getMyAccount(input, session) {
      const guard = await beforeCall('getMyAccount', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;
      if (session.role !== 'owner') return err(appError('not_allowed'));

      const account = world.accounts.find((a) => a.id === acctCheck.data);
      const profile = world.profiles.find((p) => p.id === session.profileId);
      const member = world.account_members.find(
        (m) => m.account_id === acctCheck.data && m.profile_id === session.profileId,
      );
      if (!account || !profile || !member) return err(appError('not_found'));

      const application =
        world.owner_applications.find((app) => app.account_id === account.id) ?? null;
      const subscription = world.subscriptions.find((s) => s.account_id === account.id) ?? null;
      const plan = subscription
        ? (world.plans.find((p) => p.id === subscription.plan_id) ?? null)
        : (world.plans.find((p) => p.code === 'standard') ?? null);
      const properties = world.properties
        .filter((p) => p.account_id === account.id && p.archived_at === null)
        .map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          city: p.city,
          status: p.status,
          updated_at: p.updated_at,
        }));
      const deletionRequest: AccountDeletionRequestView = auth.deletionByAccountId.get(
        account.id,
      ) ?? {
        status: 'none',
        requested_at: null,
        scheduled_for: null,
      };

      const photoFile = profile.photo_file_id
        ? world.files.find((f) => f.id === profile.photo_file_id && f.deleted_at === null)
        : undefined;
      const profilePhotoUrl = photoFile ? mediaUrl(photoFile, mediaConfig) : null;

      return ok({
        account,
        profile,
        profile_photo_url: profilePhotoUrl,
        member,
        application,
        subscription,
        plan,
        properties,
        deletion_request: deletionRequest,
      });
    },

    async getSetupChecklist(input, session) {
      const guard = await beforeCall('getSetupChecklist', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const account = world.accounts.find((a) => a.id === acctCheck.data);
      if (!account) return err(appError('not_allowed'));

      const property =
        input.propertyId !== null
          ? world.properties.find(
              (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
            )
          : world.properties.find((p) => p.account_id === acctCheck.data && p.archived_at === null);

      const propUnits = property
        ? world.units.filter((u) => u.property_id === property.id && u.archived_at === null)
        : [];

      const hasProperty = property !== undefined;
      const hasUnit = propUnits.length > 0;
      const hasPhotos =
        property !== undefined &&
        propUnits.some((u) => hasListingPhotos(unitPhotosFor(u, world.listing_photos).length));
      const hasPrice = propUnits.some(
        (u) =>
          world.unit_stay_terms.some((t) => t.unit_id === u.id) ||
          world.unit_lease_terms.some((t) => t.unit_id === u.id),
      );
      const hasPaymentAccount = world.payment_accounts.some(
        (pa) => pa.account_id === acctCheck.data && pa.is_active,
      );
      const hasRules =
        property !== undefined &&
        (world.house_rules.some((r) => r.property_id === property.id) ||
          (property.arrival_info !== null && property.arrival_info.trim().length > 0));
      const isPublished = property !== undefined && property.status === 'published';
      const canPublish = account.status === 'active';

      const statusByStep: Record<(typeof SETUP_STEP_KEYS)[number], 'done' | 'todo' | 'waiting'> = {
        property: hasProperty ? 'done' : 'todo',
        unit: hasUnit ? 'done' : 'todo',
        photos: hasPhotos ? 'done' : 'todo',
        price: hasPrice ? 'done' : 'todo',
        payment_accounts: hasPaymentAccount ? 'done' : 'todo',
        rules: hasRules ? 'done' : 'todo',
        publish: isPublished ? 'done' : canPublish ? 'todo' : 'waiting',
      };

      const items: SetupChecklistItemView[] = SETUP_STEP_KEYS.map((key) => ({
        key,
        status: statusByStep[key],
      }));

      return ok({
        items,
        account_status: account.status,
        can_publish: canPublish,
      });
    },

    async getOwnerProperty(input, session) {
      const guard = await beforeCall('getOwnerProperty', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const property =
        input.propertyId !== null
          ? world.properties.find(
              (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
            )
          : world.properties.find((p) => p.account_id === acctCheck.data && p.archived_at === null);

      if (!property) {
        if (input.propertyId !== null) return err(appError('not_found'));
        return ok(null);
      }

      const page = world.property_pages.find((pg) => pg.property_id === property.id) ?? null;
      const photos = world.listing_photos
        .filter(
          (ph) => ph.property_id === property.id && ph.unit_id === null && ph.room_id === null,
        )
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((ph) => toOwnerPhotoView(ph, world, mediaConfig));
      const houseRules = world.house_rules
        .filter((r) => r.property_id === property.id)
        .sort((a, b) => a.sort_order - b.sort_order);

      return ok({
        property,
        page,
        photos,
        house_rules: houseRules,
        amenity_ids: world.property_amenities
          .filter((link) => link.property_id === property.id)
          .map((link) => link.amenity_id),
        special_days: world.special_days
          .filter((day) => day.property_id === property.id)
          .sort((a, b) => a.starts_on.localeCompare(b.starts_on)),
      });
    },

    async saveProperty(input, session) {
      const guard = await beforeCall('saveProperty', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveProperty',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveProperty.output,
        async () => {
          if ((input.latitude === null) !== (input.longitude === null)) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: {
                  latitude: 'Set both latitude and longitude, or leave both empty.',
                },
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);

          if (input.propertyId !== null) {
            const propIdx = world.properties.findIndex(
              (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
            );
            if (propIdx === -1) return err(appError('not_found'));
            const existing = world.properties[propIdx];
            if (!existing) return err(appError('not_found'));

            const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
            if (!stale.ok) return stale;

            const slugCheck = validateSlugChangeInMemory({
              world,
              auth,
              clock,
              rawSlug: input.slug,
              fieldName: 'slug',
              existingProperty: existing,
            });
            if (!slugCheck.ok) return slugCheck;

            const slugChanged = existing.slug !== slugCheck.data;
            const oldSlugs = slugChanged
              ? [...existing.old_slugs, existing.slug]
              : existing.old_slugs;
            if (slugChanged) {
              recordSlugChangeTimestamp(auth, clock, existing.id);
            }

            const updated: PropertiesRow = {
              ...existing,
              slug: slugCheck.data,
              old_slugs: oldSlugs,
              name: input.name,
              tagline: input.tagline,
              description: input.description,
              address_line: input.addressLine,
              barangay: input.barangay,
              city: input.city,
              province: input.province,
              region: input.region,
              latitude: input.latitude,
              longitude: input.longitude,
              map_url: input.mapUrl,
              show_exact_location: input.showExactLocation,
              contact: input.contact,
              privacy_contact: input.privacyContact,
              logo_file_id: input.logoFileId,
              updated_at: nowIso,
            };
            world.properties[propIdx] = updated;
            return ok(updated);
          }

          const slugCheck = validateSlugChangeInMemory({
            world,
            auth,
            clock,
            rawSlug: input.slug,
            fieldName: 'slug',
            existingProperty: null,
          });
          if (!slugCheck.ok) return slugCheck;

          const propertyId = ids.next('0004');
          const created: PropertiesRow = {
            id: propertyId,
            account_id: acctCheck.data,
            slug: slugCheck.data,
            old_slugs: [],
            name: input.name,
            tagline: input.tagline,
            description: input.description,
            address_line: input.addressLine,
            barangay: input.barangay,
            city: input.city,
            province: input.province,
            region: input.region,
            country: 'PH',
            latitude: input.latitude,
            longitude: input.longitude,
            map_url: input.mapUrl,
            checkin_time: '14:00',
            checkout_time: '12:00',
            arrival_info: null,
            cancellation_preset: 'moderate',
            cancellation_note: null,
            privacy_contact: input.privacyContact,
            logo_file_id: input.logoFileId,
            status: 'draft',
            published_at: null,
            archived_at: null,
            rebook_min_days: 7,
            rebook_within_months: 6,
            guest_ids_required: false,
            guest_list_due_hours: 48,
            contact: input.contact,
            show_exact_location: input.showExactLocation,
            reply_hours: null,
            viewing_hours: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.properties.push(created);

          const ownerProfile =
            session.role === 'owner'
              ? world.profiles.find((p) => p.id === session.profileId)
              : undefined;
          world.property_pages.push({
            property_id: propertyId,
            account_id: acctCheck.data,
            draft: {
              logo: input.logoFileId,
              tagline: input.tagline,
              about: input.description ? input.description.slice(0, 600) : null,
              look: {
                brandColor: '#2563EB',
                pageColor: '#F8FAFC',
                cardColor: '#FFFFFF',
                accentColor: '#10B981',
                logoShape: 'rounded',
                fontPair: 'malinaw',
                banners: [],
                bannerAutoplay: true,
                bannerSeconds: 5,
                unitCardAutoplay: false,
                unitCardSeconds: 7,
                announcement: null,
                sections: {},
              },
              install: {
                homeScreenName: input.name.slice(0, 12),
                splashColor: '#F8FAFC',
                splashAnimation: true,
                showName: true,
                showTagline: false,
              },
              hero: { cover: null, photos: [] },
              host: {
                displayName: ownerProfile?.full_name ?? input.name,
                photoFile: null,
                languages: ['English', 'Tagalog'],
              },
              units: [],
              highlights: [],
              faq: [],
              seo: {
                title: input.name.slice(0, 60),
                description: input.tagline ? input.tagline.slice(0, 155) : null,
                sharePictureFile: null,
                hideFromSearch: true,
              },
            },
            published: null,
            draft_rev: 1,
            version: 0,
            draft_updated_at: nowIso,
            published_at: null,
            published_by: null,
            created_at: nowIso,
            updated_at: nowIso,
          });

          return ok(created);
        },
      );
    },

    async checkSlug(input, session) {
      const guard = await beforeCall('checkSlug', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const trimmed = input.slug.trim();
      const normalized = slugifyPropertyName(trimmed);
      const isTaken = (candidate: string) =>
        world.properties.some(
          (p) =>
            p.id !== input.excludePropertyId &&
            (p.slug === candidate || p.old_slugs.includes(candidate)),
        );

      const rawFormat = checkSlugFormat(trimmed);
      if (rawFormat === 'invalid') {
        return ok({
          status: 'invalid' as const,
          normalized,
          suggestions: suggestAlternativeSlugs(normalized || trimmed, isTaken),
        });
      }
      if (rawFormat === 'reserved') {
        return ok({
          status: 'reserved' as const,
          normalized: trimmed,
          suggestions: suggestAlternativeSlugs(trimmed, isTaken),
        });
      }
      if (isTaken(trimmed)) {
        return ok({
          status: 'taken' as const,
          normalized: trimmed,
          suggestions: suggestAlternativeSlugs(trimmed, isTaken),
        });
      }
      return ok({
        status: 'available' as const,
        normalized: trimmed,
        suggestions: [],
      });
    },

    async listOwnerUnits(input, session) {
      const guard = await beforeCall('listOwnerUnits', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const units = world.units
        .filter(
          (u) =>
            u.account_id === acctCheck.data &&
            (input.propertyId === null || u.property_id === input.propertyId) &&
            (input.includeArchived || u.archived_at === null),
        )
        .sort((a, b) => a.sort_order - b.sort_order);

      const items: OwnerUnitListItemView[] = units.map((unit) => {
        // A bed's own photos, then its room's (R-5b, D108).
        const photos = unitPhotosFor(unit, world.listing_photos);
        const firstPhoto = photos[0];
        return {
          unit,
          room: roomFor(world, unit),
          can_delete: !unitWasEverBooked(world, unit.id),
          cover_photo: firstPhoto ? toOwnerPhotoView(firstPhoto, world, mediaConfig) : null,
          photo_count: photos.length,
          stay_terms: world.unit_stay_terms.find((t) => t.unit_id === unit.id) ?? null,
          lease_terms: world.unit_lease_terms.find((t) => t.unit_id === unit.id) ?? null,
        };
      });

      return ok(items);
    },

    async getOwnerUnit(input, session) {
      const guard = await beforeCall('getOwnerUnit', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const unit = world.units.find(
        (u) => u.id === input.unitId && u.account_id === acctCheck.data,
      );
      if (!unit) return err(appError('not_found'));

      return ok(buildUnitDetailView(world, mediaConfig, unit));
    },

    async saveUnit(input, session) {
      const guard = await beforeCall('saveUnit', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveUnit',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveUnit.output,
        async () => {
          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));

          const roomCheck = checkRoomForUnit(
            world,
            acctCheck.data,
            property.id,
            input.unitType,
            input.roomId,
          );
          if (!roomCheck.ok) return roomCheck;

          const unitSlugFormat = checkSlugFormat(input.slug);
          if (unitSlugFormat === 'invalid') {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { slug: 'Use 3 to 40 lowercase letters, numbers or hyphens.' },
              }),
            );
          }

          if (input.stayTerms !== null && input.stayTerms.max_nights < input.stayTerms.min_nights) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { max_nights: 'Maximum nights must be at least minimum nights.' },
              }),
            );
          }

          // Imitates unique (property_id, slug) constraint on units.
          const slugTaken = world.units.some(
            (u) => u.property_id === property.id && u.id !== input.unitId && u.slug === input.slug,
          );
          if (slugTaken) {
            return err(
              reasonError('not_allowed', 'slug_taken', {
                fields: { slug: 'Another unit in this property already uses that address.' },
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);
          let savedUnit: UnitsRow;

          if (input.unitId !== null) {
            const unitIdx = world.units.findIndex(
              (u) => u.id === input.unitId && u.account_id === acctCheck.data,
            );
            if (unitIdx === -1) return err(appError('not_found'));
            const existing = world.units[unitIdx];
            if (!existing) return err(appError('not_found'));

            const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
            if (!stale.ok) return stale;

            const modeChanged = existing.mode !== input.mode;
            if (modeChanged) {
              // Imitates DB rule: units.mode is locked once a unit has any booking or lease.
              const hasBookingOrLease =
                world.bookings.some((b) => b.unit_id === existing.id) ||
                world.unit_occupancy.some(
                  (o) =>
                    o.unit_id === existing.id &&
                    (o.kind === 'booking' || o.kind === 'lease' || o.kind === 'hold'),
                );
              if (hasBookingOrLease) {
                return err(reasonError('invalid_move', 'mode_locked'));
              }
            }

            savedUnit = {
              ...existing,
              slug: input.slug,
              name: input.name,
              mode: input.mode,
              unit_type: input.unitType,
              room_id: input.roomId,
              description: input.description,
              max_guests: input.maxGuests,
              bedrooms: input.bedrooms,
              beds: input.beds,
              bathrooms: input.bathrooms,
              floor_area_sqm: input.floorAreaSqm,
              arrival_info: input.arrivalInfo,
              updated_at: nowIso,
            };
            world.units[unitIdx] = savedUnit;

            if (modeChanged) {
              if (existing.mode === 'short_stay') {
                for (let i = world.unit_stay_terms.length - 1; i >= 0; i -= 1) {
                  if (world.unit_stay_terms[i]?.unit_id === existing.id) {
                    world.unit_stay_terms.splice(i, 1);
                  }
                }
                for (let i = world.weekday_rates.length - 1; i >= 0; i -= 1) {
                  if (world.weekday_rates[i]?.unit_id === existing.id) {
                    world.weekday_rates.splice(i, 1);
                  }
                }
                for (let i = world.rate_overrides.length - 1; i >= 0; i -= 1) {
                  if (world.rate_overrides[i]?.unit_id === existing.id) {
                    world.rate_overrides.splice(i, 1);
                  }
                }
                for (let i = world.unit_fees.length - 1; i >= 0; i -= 1) {
                  if (world.unit_fees[i]?.unit_id === existing.id) {
                    world.unit_fees.splice(i, 1);
                  }
                }
              } else {
                for (let i = world.unit_lease_terms.length - 1; i >= 0; i -= 1) {
                  if (world.unit_lease_terms[i]?.unit_id === existing.id) {
                    world.unit_lease_terms.splice(i, 1);
                  }
                }
              }
            }
          } else {
            const limitCheck = checkUnitLimitForAccount(
              world,
              acctCheck.data,
              [
                {
                  property_id: property.id,
                  unit_type: input.unitType,
                  room_id: input.roomId,
                  archived_at: null,
                },
              ],
              enforcePlanLimit,
            );
            if (!limitCheck.ok) return limitCheck;

            const existingPropUnits = world.units.filter((u) => u.property_id === property.id);
            savedUnit = {
              id: ids.next('0005'),
              account_id: acctCheck.data,
              property_id: property.id,
              slug: input.slug,
              name: input.name,
              mode: input.mode,
              unit_type: input.unitType,
              room_id: input.roomId,
              description: input.description,
              max_guests: input.maxGuests,
              bedrooms: input.bedrooms,
              beds: input.beds,
              bathrooms: input.bathrooms,
              floor_area_sqm: input.floorAreaSqm,
              arrival_info: input.arrivalInfo,
              sort_order: existingPropUnits.length,
              status: 'draft',
              archived_at: null,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.units.push(savedUnit);
          }

          // Sync amenities
          for (let i = world.unit_amenities.length - 1; i >= 0; i -= 1) {
            if (world.unit_amenities[i]?.unit_id === savedUnit.id) {
              world.unit_amenities.splice(i, 1);
            }
          }
          for (const amenityId of input.amenityIds) {
            world.unit_amenities.push({
              account_id: acctCheck.data,
              unit_id: savedUnit.id,
              amenity_id: amenityId,
              created_at: nowIso,
            });
          }

          // Sync stay terms
          if (input.stayTerms !== null) {
            const idx = world.unit_stay_terms.findIndex((t) => t.unit_id === savedUnit.id);
            const row: UnitStayTermsRow = {
              unit_id: savedUnit.id,
              account_id: acctCheck.data,
              ...input.stayTerms,
              created_at: idx !== -1 ? (world.unit_stay_terms[idx]?.created_at ?? nowIso) : nowIso,
              updated_at: nowIso,
            };
            if (idx !== -1) {
              world.unit_stay_terms[idx] = row;
            } else {
              world.unit_stay_terms.push(row);
            }
          }

          // Sync lease terms
          if (input.leaseTerms !== null) {
            const idx = world.unit_lease_terms.findIndex((t) => t.unit_id === savedUnit.id);
            const row = {
              unit_id: savedUnit.id,
              account_id: acctCheck.data,
              ...input.leaseTerms,
              created_at: idx !== -1 ? (world.unit_lease_terms[idx]?.created_at ?? nowIso) : nowIso,
              updated_at: nowIso,
            };
            if (idx !== -1) {
              world.unit_lease_terms[idx] = row;
            } else {
              world.unit_lease_terms.push(row);
            }
          }

          return ok(buildUnitDetailView(world, mediaConfig, savedUnit));
        },
      );
    },

    async createBedSpaces(input, session) {
      const guard = await beforeCall('createBedSpaces', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'createBedSpaces',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.createBedSpaces.output,
        async () => {
          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));

          const nowIso = nowIsoFromClock(clock);
          let room: RoomsRow | undefined;
          if (input.room.kind === 'existing') {
            const roomId = input.room.roomId;
            room = world.rooms.find(
              (r) =>
                r.id === roomId && r.account_id === acctCheck.data && r.property_id === property.id,
            );
            if (!room) return err(appError('not_found'));
            // One room, one way to rent it, so one room price fits every bed (R-5b, D108).
            const existingRoomId = room.id;
            const roomMode = world.units.find((u) => u.room_id === existingRoomId)?.mode;
            if (roomMode !== undefined && roomMode !== input.mode) {
              return err(
                reasonError('not_allowed', 'invalid_input', {
                  fields: {
                    mode:
                      roomMode === 'long_term'
                        ? 'Beds in this room are rented by the month.'
                        : 'Beds in this room are rented by the night.',
                  },
                }),
              );
            }
          } else {
            const wanted = input.room.name.trim().toLowerCase();
            // Imitates the unique (property_id, lower(name)) index on rooms.
            if (
              world.rooms.some(
                (r) => r.property_id === property.id && r.name.trim().toLowerCase() === wanted,
              )
            ) {
              return err(ROOM_NAME_TAKEN);
            }
          }
          const roomId = room?.id ?? ids.next('0040');

          // Imitates unit limit check across all beds being created in one bulk operation (O4/D24).
          const limitCheck = checkUnitLimitForAccount(
            world,
            acctCheck.data,
            Array.from({ length: input.count }, () => ({
              property_id: property.id,
              unit_type: 'bed_space' as const,
              room_id: roomId,
              archived_at: null,
            })),
            enforcePlanLimit,
          );
          if (!limitCheck.ok) return limitCheck;

          if (!room && input.room.kind === 'new') {
            room = {
              id: roomId,
              account_id: acctCheck.data,
              property_id: property.id,
              name: input.room.name.trim(),
              guests: input.room.guests,
              bathroom: input.room.bathroom,
              description: input.description,
              // The price typed for the beds becomes the room price every bed uses (R-5b).
              bed_price_centavos:
                input.mode === 'long_term' ? input.monthlyRentCentavos : input.baseNightlyCentavos,
              whole_room_price_centavos: null,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.rooms.push(room);
          }
          const roomName = room?.name ?? '';
          // New beds in an existing room get the room's amenities (R-1b). Photos stay on the room,
          // so new beds show them without copies (R-5b, D108).
          const sourceBed = world.units.find((u) => u.room_id === roomId);
          const roomAmenityIds =
            input.amenityIds.length > 0 || !sourceBed
              ? input.amenityIds
              : world.unit_amenities
                  .filter((a) => a.unit_id === sourceBed.id)
                  .map((a) => a.amenity_id);
          const today = manilaToday(clock);
          const baseOrder = world.units.filter((u) => u.property_id === property.id).length;
          const created: UnitsRow[] = [];

          for (let i = 0; i < input.count; i += 1) {
            const num = input.startNumber + i;
            const unitId = ids.next('0005');
            const name = `${roomName} · ${input.namePrefix} ${num}`.slice(0, 80);
            let slug = slugifyPropertyName(`${roomName}-${input.namePrefix}-${num}`);
            if (slug.length < 3) slug = `bed-${num}`;
            // Ensure unique slug inside property
            let suffix = 1;
            while (world.units.some((u) => u.property_id === property.id && u.slug === slug)) {
              suffix += 1;
              slug = `${slug.slice(0, 35)}-${suffix}`;
            }

            const unit: UnitsRow = {
              id: unitId,
              account_id: acctCheck.data,
              property_id: property.id,
              slug,
              name,
              mode: input.mode,
              unit_type: 'bed_space',
              room_id: roomId,
              description: input.description,
              max_guests: 1,
              bedrooms: 1,
              beds: 1,
              bathrooms: input.bathrooms,
              floor_area_sqm: null,
              arrival_info: null,
              sort_order: baseOrder + i,
              status: 'draft',
              archived_at: null,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.units.push(unit);
            created.push(unit);

            for (const amenityId of roomAmenityIds) {
              world.unit_amenities.push({
                account_id: acctCheck.data,
                unit_id: unitId,
                amenity_id: amenityId,
                created_at: nowIso,
              });
            }
            if (input.mode === 'long_term' && input.monthlyRentCentavos !== null) {
              world.unit_lease_terms.push({
                unit_id: unitId,
                account_id: acctCheck.data,
                monthly_rent_centavos: input.monthlyRentCentavos,
                min_lease_months: 6,
                advance_months: 1,
                deposit_months: 1,
                reservation_fee_centavos: centavos(0),
                available_from: addDays(today, 1),
                inclusions: null,
                created_at: nowIso,
                updated_at: nowIso,
              });
            } else if (input.mode === 'short_stay' && input.baseNightlyCentavos !== null) {
              world.unit_stay_terms.push({
                unit_id: unitId,
                account_id: acctCheck.data,
                base_nightly_centavos: input.baseNightlyCentavos,
                base_guests: 1,
                min_nights: 1,
                max_nights: 30,
                prep_nights: 0,
                weekly_discount_percent: 0,
                monthly_discount_percent: 0,
                down_payment_percent: 50,
                down_payment_kind: 'percent',
                down_payment_centavos: null,
                hold_minutes: 60,
                advance_notice_days: 0,
                booking_window_days: 365,
                created_at: nowIso,
                updated_at: nowIso,
              });
            }
          }

          return ok(created);
        },
      );
    },

    async setUnitStatus(input, session) {
      const guard = await beforeCall('setUnitStatus', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setUnitStatus',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setUnitStatus.output,
        async () => {
          const unitIdx = world.units.findIndex(
            (u) => u.id === input.unitId && u.account_id === acctCheck.data,
          );
          if (unitIdx === -1) return err(appError('not_found'));
          const unit = world.units[unitIdx];
          if (!unit) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, unit.updated_at);
          if (!stale.ok) return stale;

          if (unit.archived_at !== null) {
            return err(appError('invalid_move', 'Restore this unit before changing its status.'));
          }

          if (input.status === 'listed') {
            // Imitates DB readiness check (D49, R-5b D108): 1 photo (a bed's own or its room's)
            // and a price to list a unit. More photos are encouraged, not required.
            const missing: ('photos' | 'price')[] = [];
            const photoCount = unitPhotosFor(unit, world.listing_photos).length;
            if (!hasListingPhotos(photoCount)) {
              missing.push('photos');
            }
            const hasPrice =
              unit.mode === 'short_stay'
                ? world.unit_stay_terms.some(
                    (t) => t.unit_id === unit.id && t.base_nightly_centavos > 0,
                  )
                : world.unit_lease_terms.some(
                    (t) => t.unit_id === unit.id && t.monthly_rent_centavos > 0,
                  );
            if (!hasPrice) {
              missing.push('price');
            }
            if (missing.length > 0) {
              return err(reasonError('invalid_move', 'unit_not_ready', { missing }));
            }
          }

          const nowIso = nowIsoFromClock(clock);
          const updated: UnitsRow = {
            ...unit,
            status: input.status,
            updated_at: nowIso,
          };
          world.units[unitIdx] = updated;
          return ok(updated);
        },
      );
    },

    async reorderUnits(input, session) {
      const guard = await beforeCall('reorderUnits', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'reorderUnits',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.reorderUnits.output,
        async () => {
          const propUnits = world.units.filter(
            (u) => u.property_id === input.propertyId && u.account_id === acctCheck.data,
          );
          if (propUnits.length === 0) return err(appError('not_found'));

          const validIds = new Set(propUnits.map((u) => u.id));
          for (const id of input.unitIds) {
            if (!validIds.has(id)) return err(appError('not_found'));
          }

          const nowIso = nowIsoFromClock(clock);
          const orderMap = new Map<string, number>();
          input.unitIds.forEach((id, idx) => {
            orderMap.set(id, idx);
          });

          const updatedUnits: UnitsRow[] = [];
          for (let i = 0; i < world.units.length; i += 1) {
            const u = world.units[i];
            if (!u || u.property_id !== input.propertyId || u.account_id !== acctCheck.data) {
              continue;
            }
            const nextOrder = orderMap.get(u.id);
            if (nextOrder !== undefined) {
              const updated = { ...u, sort_order: nextOrder, updated_at: nowIso };
              world.units[i] = updated;
              updatedUnits.push(updated);
            } else {
              updatedUnits.push(u);
            }
          }

          updatedUnits.sort((a, b) => a.sort_order - b.sort_order);
          return ok(updatedUnits);
        },
      );
    },

    async archiveUnit(input, session) {
      const guard = await beforeCall('archiveUnit', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'archiveUnit',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.archiveUnit.output,
        async () => {
          const unitIdx = world.units.findIndex(
            (u) => u.id === input.unitId && u.account_id === acctCheck.data,
          );
          if (unitIdx === -1) return err(appError('not_found'));
          const unit = world.units[unitIdx];
          if (!unit) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, unit.updated_at);
          if (!stale.ok) return stale;

          if (!input.archived && unit.archived_at !== null) {
            // Imitates plan unit-limit check when restoring an archived unit.
            const limitCheck = checkUnitLimitForAccount(
              world,
              acctCheck.data,
              [{ ...unit, archived_at: null }],
              enforcePlanLimit,
            );
            if (!limitCheck.ok) return limitCheck;
          }

          const nowIso = nowIsoFromClock(clock);
          // F24: restored unit comes back unlisted (hidden).
          const updated: UnitsRow = {
            ...unit,
            status: 'unlisted',
            archived_at: input.archived ? nowIso : null,
            updated_at: nowIso,
          };
          world.units[unitIdx] = updated;
          return ok(updated);
        },
      );
    },

    async saveRoom(input, session) {
      const guard = await beforeCall('saveRoom', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveRoom',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveRoom.output,
        async () => {
          const roomIdx = world.rooms.findIndex(
            (r) => r.id === input.roomId && r.account_id === acctCheck.data,
          );
          const existing = world.rooms[roomIdx];
          if (!existing) return err(appError('not_found'));
          const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
          if (!stale.ok) return stale;

          const name = input.name.trim();
          // Imitates the unique (property_id, lower(name)) index on rooms.
          if (
            world.rooms.some(
              (r) =>
                r.id !== existing.id &&
                r.property_id === existing.property_id &&
                r.name.trim().toLowerCase() === name.toLowerCase(),
            )
          ) {
            return err(ROOM_NAME_TAKEN);
          }

          const nowIso = nowIsoFromClock(clock);
          const room: RoomsRow = {
            ...existing,
            name,
            guests: input.guests,
            bathroom: input.bathroom,
            description: input.description,
            updated_at: nowIso,
          };
          world.rooms[roomIdx] = room;

          // Beds keep their own number: "Room 2A · Bed 1" becomes "<new name> · Bed 1".
          const beds: UnitsRow[] = [];
          world.units.forEach((unit, index) => {
            if (unit.room_id !== room.id) return;
            const prefix = `${existing.name} · `;
            const bedPart = unit.name.startsWith(prefix)
              ? unit.name.slice(prefix.length)
              : unit.name;
            const renamed: UnitsRow =
              existing.name === name
                ? unit
                : { ...unit, name: `${name} · ${bedPart}`.slice(0, 80), updated_at: nowIso };
            world.units[index] = renamed;
            beds.push(renamed);
          });
          return ok({ room, beds });
        },
      );
    },

    async setRoomPricing(input, session) {
      const guard = await beforeCall('setRoomPricing', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setRoomPricing',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setRoomPricing.output,
        async () => {
          const roomIdx = world.rooms.findIndex(
            (r) => r.id === input.roomId && r.account_id === acctCheck.data,
          );
          const existing = world.rooms[roomIdx];
          if (!existing) return err(appError('not_found'));
          const nowIso = nowIsoFromClock(clock);

          // Beds that used the old room price move to the new one; beds priced differently keep theirs.
          const bedUnits = world.units.filter((u) => u.room_id === existing.id);
          const bedPrice = (unit: UnitsRow): number | null =>
            unit.mode === 'long_term'
              ? (world.unit_lease_terms.find((t) => t.unit_id === unit.id)?.monthly_rent_centavos ??
                null)
              : (world.unit_stay_terms.find((t) => t.unit_id === unit.id)?.base_nightly_centavos ??
                null);
          const following = bedsFollowingRoomPrice(
            bedUnits.map((unit) => ({ unit, price: bedPrice(unit) })),
            existing.bed_price_centavos,
          );
          for (const { unit } of following) {
            if (unit.mode === 'long_term') {
              const idx = world.unit_lease_terms.findIndex((t) => t.unit_id === unit.id);
              const terms = world.unit_lease_terms[idx];
              if (terms) {
                world.unit_lease_terms[idx] = {
                  ...terms,
                  monthly_rent_centavos: input.bedPriceCentavos,
                  updated_at: nowIso,
                };
              }
            } else {
              const idx = world.unit_stay_terms.findIndex((t) => t.unit_id === unit.id);
              const terms = world.unit_stay_terms[idx];
              if (terms) {
                world.unit_stay_terms[idx] = {
                  ...terms,
                  base_nightly_centavos: input.bedPriceCentavos,
                  updated_at: nowIso,
                };
              }
            }
          }

          const room: RoomsRow = {
            ...existing,
            bed_price_centavos: input.bedPriceCentavos,
            whole_room_price_centavos: input.wholeRoomPriceCentavos,
            updated_at: nowIso,
          };
          world.rooms[roomIdx] = room;
          return ok({ room, beds: world.units.filter((u) => u.room_id === room.id) });
        },
      );
    },

    async setRoomAmenities(input, session) {
      const guard = await beforeCall('setRoomAmenities', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setRoomAmenities',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setRoomAmenities.output,
        async () => {
          const room = world.rooms.find(
            (r) => r.id === input.roomId && r.account_id === acctCheck.data,
          );
          if (!room) return err(appError('not_found'));
          const allowed = new Set(
            world.amenities
              .filter((a) => a.account_id === null || a.account_id === acctCheck.data)
              .map((a) => a.id),
          );
          if (input.amenityIds.some((id) => !allowed.has(id))) return err(appError('not_found'));
          const nowIso = nowIsoFromClock(clock);
          const bedIds = new Set(world.units.filter((u) => u.room_id === room.id).map((u) => u.id));
          for (let i = world.unit_amenities.length - 1; i >= 0; i -= 1) {
            const link = world.unit_amenities[i];
            if (link && bedIds.has(link.unit_id)) world.unit_amenities.splice(i, 1);
          }
          const unique = [...new Set(input.amenityIds)];
          for (const unitId of bedIds) {
            for (const amenityId of unique) {
              world.unit_amenities.push({
                account_id: acctCheck.data,
                unit_id: unitId,
                amenity_id: amenityId,
                created_at: nowIso,
              });
            }
          }
          return ok(unique);
        },
      );
    },

    async deleteUnit(input, session) {
      const guard = await beforeCall('deleteUnit', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'deleteUnit',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.deleteUnit.output,
        async () => {
          const unit = world.units.find(
            (u) => u.id === input.unitId && u.account_id === acctCheck.data,
          );
          if (!unit) return err(appError('not_found'));
          if (unitWasEverBooked(world, unit.id)) return err(appError('invalid_move'));

          const removeWhere = <T>(rows: T[], match: (row: T) => boolean) => {
            for (let i = rows.length - 1; i >= 0; i -= 1) {
              const row = rows[i];
              if (row !== undefined && match(row)) rows.splice(i, 1);
            }
          };
          removeWhere(world.units, (u) => u.id === unit.id);
          removeWhere(world.unit_stay_terms, (t) => t.unit_id === unit.id);
          removeWhere(world.unit_lease_terms, (t) => t.unit_id === unit.id);
          removeWhere(world.weekday_rates, (r) => r.unit_id === unit.id);
          removeWhere(world.rate_overrides, (r) => r.unit_id === unit.id);
          removeWhere(world.unit_fees, (f) => f.unit_id === unit.id);
          removeWhere(world.unit_amenities, (a) => a.unit_id === unit.id);
          removeWhere(world.listing_photos, (p) => p.unit_id === unit.id);

          let roomDeleted = false;
          if (unit.room_id !== null && !world.units.some((u) => u.room_id === unit.room_id)) {
            removeWhere(world.rooms, (r) => r.id === unit.room_id);
            removeWhere(world.listing_photos, (p) => p.room_id === unit.room_id);
            roomDeleted = true;
          }
          return ok({ unitId: unit.id, roomDeleted });
        },
      );
    },

    async saveAmenity(input, session) {
      const guard = await beforeCall('saveAmenity', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveAmenity',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveAmenity.output,
        async () => {
          const label = input.label.trim();
          const visible = world.amenities.filter(
            (a) => a.is_active && (a.account_id === null || a.account_id === acctCheck.data),
          );
          // Imitates the unique (account, lower(label)) rule: one name, one amenity.
          if (
            visible.some(
              (a) =>
                a.id !== input.amenityId && a.label.trim().toLowerCase() === label.toLowerCase(),
            )
          ) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { label: 'This amenity is already on the list. Pick it there.' },
              }),
            );
          }
          const own = world.amenities.filter((a) => a.account_id === acctCheck.data && a.is_active);
          const nowIso = nowIsoFromClock(clock);
          if (input.amenityId === null) {
            // Imitates the database limit of 40 own amenities per account.
            if (own.length >= 40) return err(appError('invalid_move'));
            const row = {
              id: ids.next('0041'),
              account_id: acctCheck.data,
              code: `own-${slugifyPropertyName(label).slice(0, 50) || 'amenity'}-${own.length + 1}`,
              label,
              icon: input.icon,
              grp: input.grp,
              sort_order: 1000 + own.length,
              is_active: true,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.amenities.push(row);
            return ok(row);
          }
          const index = world.amenities.findIndex(
            (a) => a.id === input.amenityId && a.account_id === acctCheck.data,
          );
          const existing = world.amenities[index];
          if (!existing) return err(appError('not_found'));
          const updated = {
            ...existing,
            label,
            icon: input.icon,
            grp: input.grp,
            updated_at: nowIso,
          };
          world.amenities[index] = updated;
          return ok(updated);
        },
      );
    },

    async removeAmenity(input, session) {
      const guard = await beforeCall('removeAmenity', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'removeAmenity',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.removeAmenity.output,
        async () => {
          const index = world.amenities.findIndex(
            (a) => a.id === input.amenityId && a.account_id === acctCheck.data,
          );
          const existing = world.amenities[index];
          if (!existing) return err(appError('not_found'));
          world.amenities[index] = {
            ...existing,
            is_active: false,
            updated_at: nowIsoFromClock(clock),
          };
          for (let i = world.unit_amenities.length - 1; i >= 0; i -= 1) {
            if (world.unit_amenities[i]?.amenity_id === existing.id)
              world.unit_amenities.splice(i, 1);
          }
          for (let i = world.property_amenities.length - 1; i >= 0; i -= 1) {
            if (world.property_amenities[i]?.amenity_id === existing.id) {
              world.property_amenities.splice(i, 1);
            }
          }
          return ok({ amenityId: existing.id });
        },
      );
    },

    async setPropertyAmenities(input, session) {
      const guard = await beforeCall('setPropertyAmenities', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setPropertyAmenities',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setPropertyAmenities.output,
        async () => {
          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));
          const allowed = new Set(
            world.amenities
              .filter(
                (a) => a.is_active && (a.account_id === null || a.account_id === acctCheck.data),
              )
              .map((a) => a.id),
          );
          if (input.amenityIds.some((id) => !allowed.has(id))) return err(appError('not_found'));
          for (let i = world.property_amenities.length - 1; i >= 0; i -= 1) {
            if (world.property_amenities[i]?.property_id === property.id) {
              world.property_amenities.splice(i, 1);
            }
          }
          const unique = [...new Set(input.amenityIds)];
          const nowIso = nowIsoFromClock(clock);
          for (const amenityId of unique) {
            world.property_amenities.push({
              account_id: acctCheck.data,
              property_id: property.id,
              amenity_id: amenityId,
              created_at: nowIso,
            });
          }
          return ok(unique);
        },
      );
    },

    async setSpecialDays(input, session) {
      const guard = await beforeCall('setSpecialDays', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setSpecialDays',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setSpecialDays.output,
        async () => {
          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));
          const today = manilaToday(clock);
          const nowIso = nowIsoFromClock(clock);
          // Imitates the table rules: ends on or after it starts, at most 31 days, closed has no
          // times and different hours have 1 to 3; past days are dropped (D95).
          for (const day of input.days) {
            const span = nightsBetween(day.starts_on, day.ends_on) + 1;
            const timesOk = day.kind === 'closed' ? day.ranges.length === 0 : day.ranges.length > 0;
            if (day.ends_on < day.starts_on || span > 31 || !timesOk) {
              return err(
                reasonError('not_allowed', 'invalid_input', {
                  fields: {
                    days: 'Each special day needs a first and last day, at most 31 days apart.',
                  },
                }),
              );
            }
          }
          for (let i = world.special_days.length - 1; i >= 0; i -= 1) {
            if (world.special_days[i]?.property_id === property.id) world.special_days.splice(i, 1);
          }
          const rows = input.days
            .filter((day) => day.ends_on >= today)
            .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
            .map((day) => ({
              ...day,
              id: ids.next('0042'),
              account_id: acctCheck.data,
              property_id: property.id,
              created_at: nowIso,
              updated_at: nowIso,
            }));
          world.special_days.push(...rows);
          return ok(rows);
        },
      );
    },

    async listAmenities(input, session) {
      const guard = await beforeCall('listAmenities', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const rows = world.amenities
        .filter((a) => a.is_active && (a.account_id === null || a.account_id === acctCheck.data))
        .sort((a, b) => a.sort_order - b.sort_order);
      return ok(rows);
    },

    async saveUnitPrices(input, session) {
      const guard = await beforeCall('saveUnitPrices', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveUnitPrices',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveUnitPrices.output,
        async () => {
          // D93: a fixed down payment needs its amount.
          if (input.downPaymentKind === 'fixed' && input.downPaymentCentavos === null) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { downPaymentCentavos: 'Enter the down payment amount.' },
              }),
            );
          }
          const unit = world.units.find(
            (u) => u.id === input.unitId && u.account_id === acctCheck.data,
          );
          if (!unit) return err(appError('not_found'));

          if (input.maxNights < input.minNights) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { maxNights: 'Maximum nights must be at least minimum nights.' },
              }),
            );
          }

          const existingTermsIdx = world.unit_stay_terms.findIndex((t) => t.unit_id === unit.id);
          const existingTerms =
            existingTermsIdx !== -1 ? world.unit_stay_terms[existingTermsIdx] : undefined;
          if (existingTerms) {
            const stale = checkNotStale(input.expectedUpdatedAt, existingTerms.updated_at);
            if (!stale.ok) return stale;
          }

          const nowIso = nowIsoFromClock(clock);
          const stayTerms: UnitStayTermsRow = {
            unit_id: unit.id,
            account_id: acctCheck.data,
            base_nightly_centavos: input.baseNightlyCentavos,
            base_guests: input.baseGuests,
            min_nights: input.minNights,
            max_nights: input.maxNights,
            prep_nights: input.prepNights,
            weekly_discount_percent: input.weeklyDiscountPercent,
            monthly_discount_percent: input.monthlyDiscountPercent,
            down_payment_percent: input.downPaymentPercent,
            down_payment_kind: input.downPaymentKind,
            down_payment_centavos: input.downPaymentCentavos,
            hold_minutes: input.holdMinutes,
            advance_notice_days: input.advanceNoticeDays,
            booking_window_days: input.bookingWindowDays,
            created_at: existingTerms?.created_at ?? nowIso,
            updated_at: nowIso,
          };

          if (existingTermsIdx !== -1) {
            world.unit_stay_terms[existingTermsIdx] = stayTerms;
          } else {
            world.unit_stay_terms.push(stayTerms);
          }

          // Replace weekday rates
          for (let i = world.weekday_rates.length - 1; i >= 0; i -= 1) {
            if (world.weekday_rates[i]?.unit_id === unit.id) {
              world.weekday_rates.splice(i, 1);
            }
          }
          const weekdayRates: WeekdayRatesRow[] = input.weekdayRates.map((r) => {
            const row: WeekdayRatesRow = {
              id: ids.next('000a'),
              account_id: acctCheck.data,
              unit_id: unit.id,
              iso_weekday: r.iso_weekday,
              nightly_centavos: r.nightly_centavos,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.weekday_rates.push(row);
            return row;
          });

          // Replace rate overrides
          for (let i = world.rate_overrides.length - 1; i >= 0; i -= 1) {
            if (world.rate_overrides[i]?.unit_id === unit.id) {
              world.rate_overrides.splice(i, 1);
            }
          }
          const rateOverrides: RateOverridesRow[] = input.rateOverrides.map((r) => {
            const row: RateOverridesRow = {
              id: ids.next('000b'),
              account_id: acctCheck.data,
              unit_id: unit.id,
              during: r.during,
              nightly_centavos: r.nightly_centavos,
              label: r.label,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.rate_overrides.push(row);
            return row;
          });

          // Replace fees
          for (let i = world.unit_fees.length - 1; i >= 0; i -= 1) {
            if (world.unit_fees[i]?.unit_id === unit.id) {
              world.unit_fees.splice(i, 1);
            }
          }
          const fees: UnitFeesRow[] = input.fees.map((f, idx) => {
            const row: UnitFeesRow = {
              id: ids.next('000c'),
              account_id: acctCheck.data,
              unit_id: unit.id,
              code: f.code,
              label: f.label,
              amount_centavos: f.amount_centavos,
              basis: f.basis,
              is_active: f.is_active,
              sort_order: idx,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.unit_fees.push(row);
            return row;
          });

          return ok({ stayTerms, weekdayRates, rateOverrides, fees });
        },
      );
    },

    async requestUpload(input, session) {
      const guard = await beforeCall('requestUpload', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'requestUpload',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.requestUpload.output,
        async () => {
          // Imitates upload validation (D49): JPEG, PNG or WebP only, max 15 MB.
          if (!ALLOWED_IMAGE_MIMES.has(input.mime.toLowerCase())) {
            return err(
              reasonError('not_allowed', 'not_image', {
                fields: { file: words.errorReasons.not_image },
              }),
            );
          }

          if (input.sizeBytes > MAX_UPLOAD_SIZE_BYTES) {
            return err(
              reasonError('not_allowed', 'file_too_large', {
                fields: { file: words.errorReasons.file_too_large },
              }),
            );
          }

          // Imitates storage quota enforcement (product rule 6: payment proofs bypass storage block).
          if (input.purpose !== 'proof' && input.purpose !== 'subscription_proof') {
            const sub = world.subscriptions.find((s) => s.account_id === acctCheck.data);
            const plan =
              (sub ? world.plans.find((p) => p.id === sub.plan_id) : undefined) ??
              world.plans.find((p) => p.code === 'standard');
            const quotaBytes = plan?.storage_bytes ?? 2_147_483_648;
            const usedBytes = world.files
              .filter((f) => f.account_id === acctCheck.data && f.deleted_at === null)
              .reduce((sum, f) => sum + f.size_bytes, 0);
            if (usedBytes + input.sizeBytes > quotaBytes) {
              return err(reasonError('not_allowed', 'storage_full'));
            }
          }

          const nowIso = nowIsoFromClock(clock);
          const fileId = ids.next('0006');
          const safeExt =
            input.mime === 'image/png' ? 'png' : input.mime === 'image/webp' ? 'webp' : 'jpg';
          const bucket =
            input.purpose === 'proof' ||
            input.purpose === 'subscription_proof' ||
            input.purpose === 'guest_id' ||
            input.purpose === 'data_export'
              ? ('documents' as const)
              : ('listing-media' as const);

          const file: FilesRow = {
            id: fileId,
            account_id: acctCheck.data,
            bucket,
            path: `${acctCheck.data}/${input.purpose}/${fileId}.${safeExt}`,
            purpose: input.purpose,
            mime: input.mime.toLowerCase(),
            size_bytes: input.sizeBytes,
            width: input.width,
            height: input.height,
            uploaded_by_kind: 'owner',
            customer_id: null,
            uploaded_by_profile: session.role === 'owner' ? session.profileId : null,
            used_by_table: null,
            used_by_id: null,
            status: 'pending',
            confirmed_at: null,
            delete_after: null,
            deleted_at: null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.files.push(file);

          return ok({
            file,
            uploadUrl: `memory-upload://${fileId}`,
          });
        },
      );
    },

    async confirmUpload(input, session) {
      const guard = await beforeCall('confirmUpload', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'confirmUpload',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.confirmUpload.output,
        async () => {
          const idx = world.files.findIndex(
            (f) => f.id === input.fileId && f.account_id === acctCheck.data,
          );
          if (idx === -1) return err(appError('not_found'));
          const file = world.files[idx];
          if (!file) return err(appError('not_found'));
          if (file.status !== 'pending') {
            return err(appError('invalid_move', 'This upload has already been confirmed.'));
          }

          const nowIso = nowIsoFromClock(clock);
          const updated: FilesRow = {
            ...file,
            status: 'ready',
            confirmed_at: nowIso,
            width: input.width ?? file.width,
            height: input.height ?? file.height,
            used_by_table: input.usedByTable ?? file.used_by_table,
            used_by_id: input.usedById ?? file.used_by_id,
            updated_at: nowIso,
          };
          world.files[idx] = updated;
          return ok(updated);
        },
      );
    },

    async saveListingPhotos(input, session) {
      const guard = await beforeCall('saveListingPhotos', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveListingPhotos',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveListingPhotos.output,
        async () => {
          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));

          if (input.unitId !== null) {
            const unit = world.units.find(
              (u) => u.id === input.unitId && u.property_id === property.id,
            );
            if (!unit) return err(appError('not_found'));
          }
          // R-5b (D108): a room's photos are one set on the room, not a unit's.
          const roomId = input.roomId ?? null;
          if (roomId !== null) {
            if (input.unitId !== null) return err(appError('not_allowed'));
            const room = world.rooms.find((r) => r.id === roomId && r.property_id === property.id);
            if (!room) return err(appError('not_found'));
          }

          // Imitates DB photo limit (D49): max 10 property photos, max 20 unit or room photos.
          const maxAllowed =
            input.unitId === null && roomId === null ? MAX_PROPERTY_PHOTOS : MAX_UNIT_PHOTOS;
          if (input.photos.length > maxAllowed) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: {
                  photos:
                    input.unitId === null && roomId === null
                      ? 'You can keep up to 10 property photos.'
                      : 'You can keep up to 20 unit photos.',
                },
              }),
            );
          }

          for (const item of input.photos) {
            const file = world.files.find(
              (f) =>
                f.id === item.fileId &&
                f.account_id === acctCheck.data &&
                f.status === 'ready' &&
                f.deleted_at === null,
            );
            if (!file) return err(appError('not_found'));
          }

          // Replace listing_photos for this property/unit target
          for (let i = world.listing_photos.length - 1; i >= 0; i -= 1) {
            const existing = world.listing_photos[i];
            if (
              existing &&
              existing.property_id === property.id &&
              existing.unit_id === input.unitId &&
              existing.room_id === roomId
            ) {
              world.listing_photos.splice(i, 1);
            }
          }

          const nowIso = nowIsoFromClock(clock);
          const saved: OwnerPhotoView[] = input.photos.map((item, idx) => {
            const row: ListingPhotosRow = {
              id: ids.next('0007'),
              account_id: acctCheck.data,
              property_id: property.id,
              unit_id: input.unitId,
              room_id: roomId,
              file_id: item.fileId,
              alt_text: item.altText,
              sort_order: idx,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.listing_photos.push(row);
            return toOwnerPhotoView(row, world, mediaConfig);
          });

          return ok(saved);
        },
      );
    },

    async listPaymentAccounts(input, session) {
      const guard = await beforeCall('listPaymentAccounts', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const rows = world.payment_accounts
        .filter((pa) => pa.account_id === acctCheck.data)
        .sort((a, b) => a.sort_order - b.sort_order);
      return ok(rows);
    },

    async savePaymentAccount(input, session) {
      const guard = await beforeCall('savePaymentAccount', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'savePaymentAccount',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.savePaymentAccount.output,
        async () => {
          // Imitates re-authentication gate on payment accounts to prevent account takeover.
          const pwCheck = verifyOwnerPassword(world, auth, acctCheck.data, input.password);
          if (!pwCheck.ok) return pwCheck;

          if ((input.method === 'bank') !== (input.bank !== null)) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { bank: 'Choose a bank for bank transfer accounts.' },
              }),
            );
          }
          if (
            input.bank === 'other' &&
            (input.bankName === null || input.bankName.trim().length === 0)
          ) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { bankName: 'Enter the bank name.' },
              }),
            );
          }

          let normalizedAccountNumber = input.accountNumber.trim();
          if (input.method === 'gcash' || input.method === 'maya') {
            if (!isValidWalletMobile(input.accountNumber)) {
              return err(
                reasonError('not_allowed', 'invalid_input', {
                  fields: { accountNumber: 'Enter a valid 11-digit Philippine mobile number.' },
                }),
              );
            }
            normalizedAccountNumber =
              normalizePhMobile(input.accountNumber) ?? normalizedAccountNumber;
          } else if (input.method === 'bank') {
            if (!isValidBankAccount(input.accountNumber)) {
              return err(
                reasonError('not_allowed', 'invalid_input', {
                  fields: { accountNumber: 'Enter 8 to 20 digits for the bank account number.' },
                }),
              );
            }
            normalizedAccountNumber =
              normalizeBankAccount(input.accountNumber) ?? normalizedAccountNumber;
          }

          const accountMethods = world.payment_accounts.filter(
            (pa) => pa.account_id === acctCheck.data,
          );
          const nowIso = nowIsoFromClock(clock);

          if (input.paymentAccountId !== null) {
            const idx = world.payment_accounts.findIndex(
              (pa) => pa.id === input.paymentAccountId && pa.account_id === acctCheck.data,
            );
            if (idx === -1) return err(appError('not_found'));
            const existing = world.payment_accounts[idx];
            if (!existing) return err(appError('not_found'));

            const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
            if (!stale.ok) return stale;

            // Imitates DB rule: at most 3 bank accounts per account.
            if (input.method === 'bank' && existing.method !== 'bank') {
              const bankCount = accountMethods.filter((pa) => pa.method === 'bank').length;
              if (bankCount >= MAX_BANK_ACCOUNTS) {
                return err(
                  reasonError('not_allowed', 'bank_limit', {
                    fields: { method: words.errorReasons.bank_limit },
                  }),
                );
              }
            }

            // Imitates DB rule: the last active payment method cannot be turned off.
            if (existing.is_active && !input.isActive) {
              const otherActive = accountMethods.some(
                (pa) => pa.id !== existing.id && pa.is_active,
              );
              if (!otherActive) {
                return err(reasonError('not_allowed', 'last_payment_method'));
              }
            }

            const updated: PaymentAccountsRow = {
              ...existing,
              method: input.method,
              bank: input.bank,
              bank_name: input.bankName,
              account_name: input.accountName,
              account_number: normalizedAccountNumber,
              qr_file_id: input.qrFileId,
              instructions: input.instructions,
              is_active: input.isActive,
              is_sample: false,
              updated_at: nowIso,
            };
            world.payment_accounts[idx] = updated;
            return ok(updated);
          }

          // Imitates DB rule: at most 3 bank accounts per account.
          if (input.method === 'bank') {
            const bankCount = accountMethods.filter((pa) => pa.method === 'bank').length;
            if (bankCount >= MAX_BANK_ACCOUNTS) {
              return err(
                reasonError('not_allowed', 'bank_limit', {
                  fields: { method: words.errorReasons.bank_limit },
                }),
              );
            }
          }

          const created: PaymentAccountsRow = {
            id: ids.next('0009'),
            account_id: acctCheck.data,
            method: input.method,
            bank: input.bank,
            bank_name: input.bankName,
            account_name: input.accountName,
            account_number: normalizedAccountNumber,
            qr_file_id: input.qrFileId,
            instructions: input.instructions,
            is_active: input.isActive,
            is_sample: false,
            sort_order: accountMethods.length,
            created_at: nowIso,
            updated_at: nowIso,
          };
          world.payment_accounts.push(created);
          return ok(created);
        },
      );
    },

    async setPaymentAccountActive(input, session) {
      const guard = await beforeCall('setPaymentAccountActive', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'setPaymentAccountActive',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setPaymentAccountActive.output,
        async () => {
          const pwCheck = verifyOwnerPassword(world, auth, acctCheck.data, input.password);
          if (!pwCheck.ok) return pwCheck;

          const idx = world.payment_accounts.findIndex(
            (pa) => pa.id === input.paymentAccountId && pa.account_id === acctCheck.data,
          );
          if (idx === -1) return err(appError('not_found'));
          const existing = world.payment_accounts[idx];
          if (!existing) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
          if (!stale.ok) return stale;

          // Imitates DB rule: the last active payment method cannot be turned off.
          if (existing.is_active && !input.isActive) {
            const hasOtherActive = world.payment_accounts.some(
              (pa) => pa.account_id === acctCheck.data && pa.id !== existing.id && pa.is_active,
            );
            if (!hasOtherActive) {
              return err(reasonError('not_allowed', 'last_payment_method'));
            }
          }

          const nowIso = nowIsoFromClock(clock);
          const updated: PaymentAccountsRow = {
            ...existing,
            is_active: input.isActive,
            updated_at: nowIso,
          };
          world.payment_accounts[idx] = updated;
          return ok(updated);
        },
      );
    },

    async reorderPaymentAccounts(input, session) {
      const guard = await beforeCall('reorderPaymentAccounts', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'reorderPaymentAccounts',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.reorderPaymentAccounts.output,
        async () => {
          const existingRows = world.payment_accounts.filter(
            (pa) => pa.account_id === acctCheck.data,
          );
          const validIds = new Set(existingRows.map((pa) => pa.id));
          for (const id of input.paymentAccountIds) {
            if (!validIds.has(id)) return err(appError('not_found'));
          }

          const orderMap = new Map<string, number>();
          input.paymentAccountIds.forEach((id, idx) => {
            orderMap.set(id, idx);
          });

          const nowIso = nowIsoFromClock(clock);
          const updated: PaymentAccountsRow[] = [];
          for (let i = 0; i < world.payment_accounts.length; i += 1) {
            const pa = world.payment_accounts[i];
            if (!pa || pa.account_id !== acctCheck.data) continue;
            const nextOrder = orderMap.get(pa.id);
            if (nextOrder !== undefined) {
              const nextRow = { ...pa, sort_order: nextOrder, updated_at: nowIso };
              world.payment_accounts[i] = nextRow;
              updated.push(nextRow);
            } else {
              updated.push(pa);
            }
          }
          updated.sort((a, b) => a.sort_order - b.sort_order);
          return ok(updated);
        },
      );
    },

    async savePolicies(input, session) {
      const guard = await beforeCall('savePolicies', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'savePolicies',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.savePolicies.output,
        async () => {
          const propIdx = world.properties.findIndex(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (propIdx === -1) return err(appError('not_found'));
          const existing = world.properties[propIdx];
          if (!existing) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
          if (!stale.ok) return stale;

          if (
            input.cancellationPreset === 'custom' &&
            (input.cancellationNote === null || input.cancellationNote.trim().length === 0)
          ) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { cancellationNote: 'Describe your custom cancellation policy.' },
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);
          const updated: PropertiesRow = {
            ...existing,
            checkin_time: input.checkinTime,
            checkout_time: input.checkoutTime,
            cancellation_preset: input.cancellationPreset,
            cancellation_note: input.cancellationNote,
            rebook_min_days: input.rebookMinDays,
            rebook_within_months: input.rebookWithinMonths,
            guest_ids_required: input.guestIdsRequired,
            guest_list_due_hours: input.guestListDueHours,
            arrival_info: input.arrivalInfo,
            privacy_contact: input.privacyContact,
            updated_at: nowIso,
          };
          world.properties[propIdx] = updated;

          for (let i = world.house_rules.length - 1; i >= 0; i -= 1) {
            if (world.house_rules[i]?.property_id === existing.id) {
              world.house_rules.splice(i, 1);
            }
          }
          const houseRules: HouseRulesRow[] = input.houseRules.map((body, idx) => {
            const row: HouseRulesRow = {
              id: ids.next('0008'),
              account_id: acctCheck.data,
              property_id: existing.id,
              body,
              sort_order: idx,
              created_at: nowIso,
              updated_at: nowIso,
            };
            world.house_rules.push(row);
            return row;
          });

          return ok({ property: updated, houseRules });
        },
      );
    },

    async saveHours(input, session) {
      const guard = await beforeCall('saveHours', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'saveHours',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.saveHours.output,
        async () => {
          const propIdx = world.properties.findIndex(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (propIdx === -1) return err(appError('not_found'));
          const existing = world.properties[propIdx];
          if (!existing) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, existing.updated_at);
          if (!stale.ok) return stale;

          if (hasOverlappingWeeklyHours(input.replyHours)) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { replyHours: 'Reply time ranges on the same day cannot overlap.' },
              }),
            );
          }
          if (hasOverlappingWeeklyHours(input.viewingHours)) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { viewingHours: 'Viewing time ranges on the same day cannot overlap.' },
              }),
            );
          }

          // Sanity-check formatted times exist (keeps import used cleanly if needed)
          if (
            input.replyHours?.mon[0] &&
            formatWallTime12h(input.replyHours.mon[0].start) === null
          ) {
            return err(
              reasonError('not_allowed', 'invalid_input', {
                fields: { replyHours: 'Enter a valid time.' },
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);
          const updated: PropertiesRow = {
            ...existing,
            reply_hours: input.replyHours,
            viewing_hours: input.viewingHours,
            updated_at: nowIso,
          };
          world.properties[propIdx] = updated;
          return ok(updated);
        },
      );
    },

    async updateProfile(input, session) {
      const guard = await beforeCall('updateProfile', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;
      if (session.role !== 'owner') return err(appError('not_allowed'));

      return runIdempotent(
        'updateProfile',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.updateProfile.output,
        async () => {
          const profileIdx = world.profiles.findIndex((p) => p.id === session.profileId);
          const accountIdx = world.accounts.findIndex((a) => a.id === acctCheck.data);
          const memberIdx = world.account_members.findIndex(
            (m) => m.account_id === acctCheck.data && m.profile_id === session.profileId,
          );
          if (profileIdx === -1 || accountIdx === -1 || memberIdx === -1) {
            return err(appError('not_found'));
          }
          const existingProfile = world.profiles[profileIdx];
          const existingAccount = world.accounts[accountIdx];
          const existingMember = world.account_members[memberIdx];
          if (!existingProfile || !existingAccount || !existingMember) {
            return err(appError('not_found'));
          }

          const stale = checkNotStale(input.expectedUpdatedAt, existingProfile.updated_at);
          if (!stale.ok) return stale;

          const nowIso = nowIsoFromClock(clock);
          const profile = {
            ...existingProfile,
            full_name: input.fullName,
            avatar: input.avatar,
            updated_at: nowIso,
          };
          world.profiles[profileIdx] = profile;

          const account =
            input.notifyEmail !== null
              ? { ...existingAccount, notify_email: input.notifyEmail, updated_at: nowIso }
              : existingAccount;
          world.accounts[accountIdx] = account;

          const member =
            input.notify !== null
              ? { ...existingMember, notify: input.notify, updated_at: nowIso }
              : existingMember;
          world.account_members[memberIdx] = member;

          return ok({ profile, account, member });
        },
      );
    },

    async setProfilePicture(input, session) {
      const guard = await beforeCall('setProfilePicture', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;
      if (session.role !== 'owner') return err(appError('not_allowed'));

      return runIdempotent(
        'setProfilePicture',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.setProfilePicture.output,
        async () => {
          const profileIdx = world.profiles.findIndex((p) => p.id === session.profileId);
          if (profileIdx === -1) return err(appError('not_found'));
          const existingProfile = world.profiles[profileIdx];
          if (!existingProfile) return err(appError('not_found'));

          const stale = checkNotStale(input.expectedUpdatedAt, existingProfile.updated_at);
          if (!stale.ok) return stale;

          const resolvedPhotoFileId =
            input.avatar?.kind === 'photo' ? input.avatar.file_id : input.photoFileId;

          let photoUrl: string | null = null;
          if (resolvedPhotoFileId !== null) {
            const file = world.files.find(
              (f) =>
                f.id === resolvedPhotoFileId &&
                f.account_id === acctCheck.data &&
                f.deleted_at === null,
            );
            if (!file) return err(appError('not_found', 'Profile photo file not found.'));
            photoUrl = mediaUrl(file, mediaConfig);
          }

          const nowIso = nowIsoFromClock(clock);
          const profile = {
            ...existingProfile,
            avatar: input.avatar,
            photo_file_id: resolvedPhotoFileId,
            updated_at: nowIso,
          };
          world.profiles[profileIdx] = profile;

          return ok({ profile, photoUrl });
        },
      );
    },

    async changePassword(input, session) {
      const guard = await beforeCall('changePassword', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'changePassword',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.changePassword.output,
        async () => {
          const account = world.accounts.find((a) => a.id === acctCheck.data);
          if (!account) return err(appError('not_allowed'));

          const email = account.contact_email.toLowerCase();
          const check = consumePasswordCode(auth, clock, email, input.code);
          if (!check.ok) return check;

          auth.passwordsByEmail.set(email, input.newPassword);
          auth.signInFailuresByEmail.delete(email);
          return ok({ changed: true });
        },
      );
    },

    async signOutEverywhere(input, session) {
      const guard = await beforeCall('signOutEverywhere', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'signOutEverywhere',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.signOutEverywhere.output,
        async () => {
          const nowIso = nowIsoFromClock(clock);
          world.audit_logs.push({
            id: ids.next('0023'),
            account_id: acctCheck.data,
            actor_kind: 'owner',
            actor_profile_id: session.role === 'owner' ? session.profileId : null,
            action: 'owner.sign_out_everywhere',
            entity_table: 'accounts',
            entity_id: acctCheck.data,
            detail: {},
            created_at: nowIso,
          });
          return ok({ signedOutAt: nowIso });
        },
      );
    },

    async requestAccountDeletion(input, session) {
      const guard = await beforeCall('requestAccountDeletion', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'requestAccountDeletion',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.requestAccountDeletion.output,
        async () => {
          const existing = auth.deletionByAccountId.get(acctCheck.data);
          const nowIso = nowIsoFromClock(clock);

          if (input.action === 'request') {
            if (existing?.status === 'scheduled') {
              return err(appError('invalid_move', 'Account deletion is already scheduled.'));
            }
            // Imitates 7-day cancellable deletion window (OW-25).
            const scheduled: AccountDeletionRequestView = {
              status: 'scheduled',
              requested_at: nowIso,
              scheduled_for: addHoursIso(clock, DELETION_WAIT_DAYS * 24),
            };
            auth.deletionByAccountId.set(acctCheck.data, scheduled);
            return ok(scheduled);
          }

          if (!existing || existing.status !== 'scheduled') {
            return err(appError('invalid_move', 'No deletion request to cancel.'));
          }
          const cleared: AccountDeletionRequestView = {
            status: 'none',
            requested_at: null,
            scheduled_for: null,
          };
          auth.deletionByAccountId.set(acctCheck.data, cleared);
          return ok(cleared);
        },
      );
    },

    async getPageEditor(input, session) {
      const guard = await beforeCall('getPageEditor', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const property =
        input.propertyId !== undefined && input.propertyId !== null
          ? world.properties.find(
              (p) =>
                p.id === input.propertyId &&
                p.account_id === acctCheck.data &&
                p.archived_at === null,
            )
          : world.properties.find((p) => p.account_id === acctCheck.data && p.archived_at === null);
      if (!property) return err(appError('not_found'));

      const page = world.property_pages.find(
        (pg) => pg.property_id === property.id && pg.account_id === acctCheck.data,
      );
      if (!page) return err(appError('not_found'));

      const previewResult = buildPropertyView(world, property.slug, mediaConfig, {
        clock,
        useDraft: page.draft,
        propertyId: property.id,
      });
      if (!previewResult.ok) return previewResult;

      return ok({
        property_id: property.id,
        draft: page.draft,
        published: page.published,
        draft_rev: page.draft_rev,
        version: page.version,
        draft_updated_at: page.draft_updated_at,
        published_at: page.published_at,
        preview: previewResult.data,
      });
    },

    async savePageDraft(input, session) {
      const guard = await beforeCall('savePageDraft', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'savePageDraft',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.savePageDraft.output,
        async () => {
          const pageIdx = world.property_pages.findIndex(
            (pg) => pg.property_id === input.propertyId && pg.account_id === acctCheck.data,
          );
          if (pageIdx === -1) return err(appError('not_found'));
          const page = world.property_pages[pageIdx];
          if (!page) return err(appError('not_found'));

          // Imitates optimistic concurrency check `where draft_rev = $expected_draft_rev` (P5-1).
          if (page.draft_rev !== input.expectedDraftRev) {
            return err(
              reasonError('invalid_move', 'changed_elsewhere', {
                draft: page.draft,
                draft_rev: page.draft_rev,
                draft_updated_at: page.draft_updated_at,
              }),
            );
          }

          const nowIso = nowIsoFromClock(clock);
          const nextRev = page.draft_rev + 1;
          world.property_pages[pageIdx] = {
            ...page,
            draft: structuredClone(input.draft),
            draft_rev: nextRev,
            draft_updated_at: nowIso,
            updated_at: nowIso,
          };

          return ok({
            draft_rev: nextRev,
            draft_updated_at: nowIso,
          });
        },
      );
    },

    async discardPageDraft(input, session) {
      const guard = await beforeCall('discardPageDraft', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      return runIdempotent(
        'discardPageDraft',
        input.idempotencyKey,
        acctCheck.data,
        input,
        operations.discardPageDraft.output,
        async () => {
          const pageIdx = world.property_pages.findIndex(
            (pg) => pg.property_id === input.propertyId && pg.account_id === acctCheck.data,
          );
          if (pageIdx === -1) return err(appError('not_found'));
          const page = world.property_pages[pageIdx];
          if (!page) return err(appError('not_found'));

          const property = world.properties.find(
            (p) => p.id === input.propertyId && p.account_id === acctCheck.data,
          );
          if (!property) return err(appError('not_found'));

          const ownerProfile =
            session.role === 'owner'
              ? world.profiles.find((p) => p.id === session.profileId)
              : undefined;
          const nextDraft =
            page.published !== null
              ? structuredClone(page.published)
              : buildDefaultPropertyPageDraft(property, ownerProfile?.full_name ?? property.name);

          const nowIso = nowIsoFromClock(clock);
          const nextRev = page.draft_rev + 1;
          world.property_pages[pageIdx] = {
            ...page,
            draft: nextDraft,
            draft_rev: nextRev,
            draft_updated_at: nowIso,
            updated_at: nowIso,
          };

          return ok({
            draft: nextDraft,
            draft_rev: nextRev,
            draft_updated_at: nowIso,
          });
        },
      );
    },

    async getPageChanges(input, session) {
      const guard = await beforeCall('getPageChanges', session);
      if (!guard.ok) return guard;
      const acctCheck = requireOwnerAccountMatch(session, input.accountId);
      if (!acctCheck.ok) return acctCheck;

      const property =
        input.propertyId !== undefined && input.propertyId !== null
          ? world.properties.find(
              (p) =>
                p.id === input.propertyId &&
                p.account_id === acctCheck.data &&
                p.archived_at === null,
            )
          : world.properties.find((p) => p.account_id === acctCheck.data && p.archived_at === null);
      if (!property) return err(appError('not_found'));

      const page = world.property_pages.find(
        (pg) => pg.property_id === property.id && pg.account_id === acctCheck.data,
      );
      if (!page) return err(appError('not_found'));

      return ok(getPageChangesList(page.published, page.draft));
    },
  };
}
