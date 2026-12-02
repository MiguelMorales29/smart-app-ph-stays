# P5-3 · Unit page and dates first

Built by Claude (D96). Plan: `docs/research/phase-5-completion-plan.md` §3 (P5-3), §8b (reuse map), §8c (mock data), §6 (toasts). Decisions D74, D75, D97, D98.

## Goal

1. A guest picks dates once on the property page and sees which units are free, with the stay total for each.
2. Opening a unit shows the place, the price for those dates, and Reserve with the dates kept.
3. Monthly units show the move-in cost.

## Do, in this order

1. **Kit fixes first:**
   - K1: `PropertyTheme` always sets `--muted`, `--accent`, `--accent-foreground` and `--border` from the property palette, with a palette test for every brand and the yellow worst case.
   - K3: `InfoList` stacks the value under the label in narrow cards.
   - K2: Times, Rules, Location and contact, About and host, and Trust use `InfoList` instead of hand-built rows.
2. **Core:**
   - `unitFactsLine()`: one wording for cards and pages, including room facts for beds.
   - `moveInCost()`: advance + deposit total; the reservation fee kept separate (D98).
   - `checkPropertyDates` operation: per unit a quote, or a reason `taken`, `too_short`, `too_long`, `too_many_guests`, `not_bookable`.
   - `required_fees` on the public unit card and unit view (D74).
   - Contract and unit tests for all of these.
3. **Demo data (plan §8c):**
   - Ulap bookings in the next 60 days, including a check-out-only day, and a cleaning fee on one Ulap unit.
   - Ilaw inclusions and a later available date.
   - One taken bed in Room 2A.
4. **New shared pieces:** `StayCalendar` (prices + check-out-only + min/max nights, property tokens, K4/K5), `StayPriceSummary`, `GuestActionBar` (generalised `PropertyActionBar`). Each gets a storefront kit sample.
5. **Property page:**
   - "Check dates" opens the dates sheet (phone) or popover (desktop) with guests.
   - The Units section shows the results for the chosen dates, with a dates chip to change or clear them.
   - Dates live in the address (`in`, `out`, `adults`, `children`) through a small `useStaySearch()` hook (no new package).
   - Unit cards show the required fee note (G3) and, with dates, the stay total or the reason.
   - G4: one reply-time value. G5: the desktop promo banner is capped (21:9, max 360 px) and its subtitle ends with "…".
6. **Unit page (`/[slug]/units/[unit]`), nightly:**
   - gallery (beds use the room's photos);
   - title and facts line; Google reviews link;
   - price card (before dates: from-price + fee note; after: the stay total biggest, details sheet, down payment now and later);
   - `StayCalendar` and guests;
   - amenities (unit + "At the property", more than 10 in a sheet);
   - rules for this stay;
   - other units (free on the chosen dates first);
   - `GuestActionBar` with Reserve → `/<slug>/book?unit=…&in=…&out=…&adults=…` and "Ask a question" → the contact sheet with a prefilled message (`m.me/<page>?text=`, `sms:?body=`);
   - `generateMetadata` title, description and image.
7. **Unit page, monthly:**
   - rent first, then the move-in card (D98) and the Rent Control note when it applies;
   - available from, minimum months, inclusions;
   - "Ask about this unit" as the main button; for beds, "Other beds in this room".
8. **States:**
   - dates just taken: "Those dates were just booked. Pick other dates.", inline;
   - below minimum nights; too many guests; check-out-only picked as check-in;
   - plus the standard states and demo packs.

## Checks

- Screenshots at 360 and 1280 px:
  - Ulap property page with dates chosen;
  - Studio Fog unit page with the calendar and price details;
  - a Bahay Batis quote with fees;
  - an Ilaw monthly unit;
  - a Tita Lorna bed;
  - the install page (K1).
- A journey: dates first → unit → Reserve keeps the dates; check-out on a taken night (D75).
- A UI scan of `/ulap-suites` and the unit pages. `pnpm check` green. PROGRESS, CHANGELOG, decisions.
