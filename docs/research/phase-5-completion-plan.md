# Phase 5 completion plan (Claude, 3 Dec 2026)

Lex asked Claude (3 Dec) to take over planning, research and coding for the rest of Phase 5. Antigravity is no longer used. This file is the proposal. **Nothing here is built until Lex approves it.** After approval, step 1 (the prompt refresh) copies it into the prompts and the guide.

## 1. What I checked

- **Repo:** the five prompts that are left (P5-3 to P5-7) and the P5 guide; the feature blueprint §7 and §7a; the roadmap; PROGRESS; the contract (`getPublicUnit`, `getUnitCalendar`, `quoteStay`, `getPageEditor`, `savePageDraft`, `publishPropertyPage`, `getPageChanges`); `propertyPageDraftSchema`; the demo world (4 brands and their packs).
- **Screens as they run today:** the storefront for Ulap Suites and Tita Lorna's Dorm at 390 px and 1280 px, the unit page, the install page, the dashboard Home and `/editor`.
- **The food app (read-only, latest main `740ff91`):**
  - The editor has moved to Zustand 5.1.0 and zundo 2.3.0 (`editor-store.ts`, 65 lines) and groups its parts (`PART_GROUPS`).
  - It uses Serwist 9.5.15 with `@serwist/turbopack` and `esbuild` 0.28.2, a cache-rules file and an offline page.
  - It has the preview app and inline text editing.
  - Tests use jsdom 29.1.1 on Node 24.14.
- **Outside research** (sources at the end):
  - Baymard's travel accommodation studies.
  - Airbnb's move to showing the total price by default, worldwide.
  - iOS 26 web apps.
  - Serwist on Turbopack.
  - Shopify's rebuilt mobile editor.
  - Toast and snackbar guidance.
  - m.me prefilled messages.
  - Google Maps URLs.
  - Current versions and licences of zustand, zundo, serwist, nuqs and jsdom.

## 2. What I found (as a guest and as an owner)

### Already good (keep)

- The property page structure (P5-2b): hero, units with photo carousels, rules, a trust panel, the iPhone install guide drawn like Safari.
- The contract and the demo data are ready for the unit page and the editor. `quoteStay`, the calendar, draft and publish all exist in the memory adapter.
- The in-app browser check (`packages/core/src/install/detect.ts`) and the install nudge rules are already built and tested.

### Problems a guest would hit

| #   | Problem                                                                                                                                                                                                    | Where                       | Fix in             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------ |
| G1  | The unit page is a placeholder ("Coming in phase 4"). Every unit card leads to a dead end                                                                                                                  | `/[slug]/units/[unit]`      | P5-3               |
| G2  | **Dates come last.** With 6 units, a guest opens a unit, picks dates and finds them taken, then goes back and tries the next one. Baymard found the date search is the anchor of every accommodation visit | Property page "Check dates" | P5-3 (dates first) |
| G3  | Unit cards show only "from ₱2,600 a night". Required fees (cleaning) appear only later. Airbnb now shows the total with fees everywhere                                                                    | Unit cards                  | P5-3               |
| G4  | The host card says "Usually replies within a day" while Times says "Replies any time"                                                                                                                      | Property page               | P5-3               |
| G5  | On desktop the promo banner is about 470 px tall and sits between the title and the units. Units start below the first screen                                                                              | Property page               | P5-3               |
| G6  | Monthly units (Ilaw Residences, Tita Lorna's Dorm) have no page that shows the move-in cost: advance, deposit and reservation fee                                                                          | Unit page                   | P5-3               |
| G7  | No way to share a unit or the page with a QR, and no map link (A22)                                                                                                                                        | Property and unit pages     | P5-4               |
| G8  | Installing adds a Home Screen icon, but there is no manifest, icon, splash or offline copy yet, so the "app" is only a bookmark                                                                            | Storefront                  | P5-4               |

### Problems an owner would hit

| #   | Problem                                                                                         | Where          | Fix in     |
| --- | ----------------------------------------------------------------------------------------------- | -------------- | ---------- |
| O1  | `/editor` says "Coming soon". The owner can't change their page at all                          | Dashboard      | P5-5, P5-6 |
| O2  | Home shows only "Needs you". There is no "Your page" card with its status, Open, Share or Edit  | Dashboard Home | P5-5       |
| O3  | Planned as a flat list of 14 parts, which is a lot for a beginner. The food app now groups them | Editor plan    | P5-5       |
| O4  | No share kit (copy link, QR, printable poster; OW-20)                                           | Dashboard      | P5-4       |
| O5  | "Editor" is still the name; the decision is "Your Smart App" with a rocket                      | Nav            | P5-5       |

### Plan problems (in the old prompts)

- **P5-4** still asks to build the in-app browser detector and install guide, but both are already built. Only the manifest, icons, splash, offline, share previews, privacy and share tools are left.
- **P5-5** says "the food app doesn't use Zustand yet; port the logic". It does now, so we port its store as is.
- **P5-7** bumps Node to 24.15 only for jsdom 31. The food app runs the same tests on jsdom 29.1.1 with Node 24.14. Using 29.1.1 avoids changing Node on Lex's Mac, in CI and on Vercel.
- **P5-6** is about 4,500 lines in the food app. As one PR it is too big to review well, so it becomes P5-6a (look) and P5-6b (content).
- The prompts were written for Antigravity: "fast mode, don't watch CI, don't merge". Claude now builds, checks and merges, so each spec becomes a Claude build spec with screenshots and checks, like the R-1 to R-4 work.
- One dead file: `apps/storefront/src/components/StorefrontPropertyClient.tsx`. Nothing imports it, so it gets removed in P5-7.

## 3. The improved design

### P5-3 · Unit page, and dates first on the property page

**Dates first (new, the biggest change).**

- "Check dates" on the property page opens one sheet (phone) or popover (desktop) with the calendar and guests.
- After **Show units**, the Units section shows, for those dates:
  - free units first, each with its **stay total** ("₱5,800 for 2 nights");
  - taken units greyed out with "Taken on those dates";
  - units that are too short or too small with the reason ("At least 2 nights", "Up to 2 guests").
- The dates stay in the address (`?in=…&out=…&adults=…`), so a unit card opens the unit page with the same dates, and a shared link opens the same choice.
- A chip at the top ("12–14 Dec · 2 guests ✕") changes or clears them.
- New public operation `checkPropertyDates {slug, checkIn, checkOut, adults, children}`. It returns per unit either a quote or a reason. In the memory adapter it reuses `quoteStay`, so one rule decides both pages. Contract test added.

**Unit page, stays (nightly):**

1. **Photos:** the same gallery as the property page. Beds show their room's photos. Back to the property.
2. **Title block:** name and type, then the key facts in one line:
   - "4 guests · 2 bedrooms · 2 beds · 1 bath · 32 m²";
   - for beds, the room facts instead: "Bed 3 in Room 2A · Ladies · Shared bathroom".
   - Below that: "See reviews on Google".
3. **Price card** (sticky card on desktop, bar on phone):
   - Before dates: "from ₱2,600 a night", plus "+ ₱500 cleaning fee" when the unit has a required fee.
   - After dates: the **stay total** is the biggest number. "See price details" opens the breakdown: nights grouped by price, fees, discount and total.
   - The down payment line: "Pay ₱1,740 now to confirm, ₱4,060 on arrival".
4. **Calendar:**
   - Taken nights are struck through. A taken night can still be the check-out day ("Check-out only").
   - Minimum and maximum nights are enforced, with the reason ("Stays here are at least 2 nights").
   - Phone: months scroll in a full-height sheet. Desktop: two months side by side, with small prices under the days.
   - Guests: a stepper capped at the unit's maximum.
5. **What this place offers:**
   - the unit's amenities and "At the property" amenities in two short lists;
   - more than 10 open in a sheet.
6. **Rules for this stay:** nights, times, cancellation in plain words, "IDs are asked before arrival", house rules.
7. **Other units at this property:** up to 3 cards. If these dates are taken, it shows units that are free on them.
8. **Buttons:**
   - **Reserve** goes to the Phase 6 booking placeholder with the dates.
   - **Ask a question** opens the contact sheet with a **prefilled message** ("Hi! Is Studio Fog free on 12–14 Dec for 2 guests?"). Messenger `m.me/<page>?text=` and SMS `sms:?body=` take the text. Viber and Facebook open without it.
   - **Share** uses the phone's share sheet (Web Share), or Copy link on desktop.

**Unit page, monthly (Ilaw Residences, Tita Lorna's Dorm):**

- Rent first: "₱14,000 a month".
- A **move-in card** lists each item and the total to move in:
  - 1 month advance ₱14,000;
  - 2 months deposit ₱28,000;
  - "Total to move in ₱42,000";
  - the reservation fee ₱3,000 on its own line, "to hold the unit" (see question Q2).
- The Rent Control Act note when it applies.
- Facts: "Available from 1 Jan", "At least 6 months", inclusions as a list.
- No calendar. The main button is **Ask about this unit** (prefilled message). Viewings come in Phase 15.
- Beds show "Other beds in this room" with which are free.

**Leftovers fixed here:**

- One reply-time value (G4).
- A shorter promo banner on desktop, at most 21:9 and capped at 360 px (G5).
- The banner subtitle ends with "…" when cut.
- The required fee note on property unit cards (G3, D74).

### P5-4 · Install, share and offline

- **Already done (not rebuilt):** the install page and drawings, the in-app browser message and its detector.
- **Manifest per property:** `id` and `scope` `/<slug>/`, name, `short_name` (12), splash colour as `background_color` and `theme_color`, icons 192, 512 and maskable 512, Apple 180.
- **Icons:**
  - The logo on the splash colour (never transparent).
  - Initials when there is no logo.
  - iPhone launch pictures for current sizes.
- **Our splash (layer 2):** standalone only, cold start only, Fade or still, gone by 1.2 s.
- **Offline (Serwist):**
  - Saves the frame and photos.
  - Offline, the last copy shows with "You're offline. Prices and dates show again when you're back."
  - Dates, prices and Reserve never come from a saved copy.
  - Booking, account, preview and any link with a token are never cached (ported `cache-rules.ts`).
  - An offline page covers routes never visited.
  - "New version ready · Refresh" is a bar, not a toast; it waits for the tap.
- **Share previews:**
  - `opengraph-image` per property (cover, name, area, logo) and per unit, 1200 × 630, with `next/og` (built into Next, nothing to install).
  - `hideFromSearch` gives `noindex`.
- **Share sheet for guests (A22):** Copy link, QR, and the phone's share sheet.
- **Map link (A22):** "Open in Google Maps" for the area only (`https://www.google.com/maps/search/?api=1&query=<area>`). The exact pin stays after payment (E7, Phase 7).
- **Share kit for owners (OW-20):**
  - "Share your page" on Home and in More: copy link, QR (PNG download), and a printable A5 poster with the logo, name, QR and "Scan to book direct".
  - The poster uses the `QRCode` component we already have.
- **Privacy page (PA-07):** the owner's privacy contact, what is collected and why, and how long it is kept, in plain words (Data Privacy Act).

### P5-5 · "Your Smart App" (editor engine)

- **Rename:** Editor → **Your Smart App**, with the rocket icon everywhere. Page title "Your Smart App".
- **Port the food store whole:** `editor-store.ts` (Zustand 5.1.0 and zundo 2.3.0; 50 steps; typing in one box is one step). Server data stays in TanStack Query.
- **Preview:**
  - `/<slug>/preview`, framed only by the dashboard, checked by origin and Zod.
  - Tap a part to select it, tap again to follow a link. "Preview as a guest" hides outlines.
  - Phone 390 or laptop 1280. Pages: Home, a unit (the new P5-3 page), Booking placeholder, Info.
- **Parts list in 5 groups** (based on the food app's groups), each part with a done mark and a one-line value:
  1. **Look:** Style, Fonts, Install look
  2. **Top of page:** Hero photos, Promo banners, Announcement
  3. **Stays:** Units, Highlights
  4. **About and rules:** About and host, Rules and policies, Location and contact, Times, Questions and answers
  5. **Sharing:** Share and search
- **Quick start for new owners:** a 3-step card at the top until done: 1 Add your logo, 2 Pick a style made from it, 3 Publish. Beginners get a branded page in about a minute. The rest is optional.
- **Saving:**
  - It saves itself 0.8 s after the last change and retries every 5 s.
  - The status line reads Live · Draft, N changes · Saving… · Offline · Didn't save · Conflict.
  - Conflict asks "Load the newer one" or "Keep mine".
  - Leaving with unsaved changes asks first.
- **Publish:**
  - A sheet lists the changes in plain words.
  - Blockers link to their fix: no cover photo, web address taken.
  - Warnings don't block: no logo, empty About, no questions.
  - Then the toast "Page published · View live".
- **Layout:**
  - Phones: a dock that never hides (Parts · Style · Pages · Publish). A sheet between the preview and the dock at 35, 55 and 85 % (Base UI drawer snap points).
  - Tablets: list or panel beside the preview.
  - 1280 px and up: list · preview · panel.
- **Entry points:** nav, the onboarding Review step, the Home "Your page" card (O2: status, Edit, View live, Share).

### P5-6a · Look parts

- **Style:**
  - Logo clean-up (trim, square, remove white background, circle or rounded).
  - The 8 styles made from the logo with Best match, and "More like this".
  - Fine-tune 60 · 30 · 10 and accent with any colour, using our installed ReUI color picker.
  - "Tap your logo" magnifier for iPhone.
  - The five readability checks.
  - Port the food `style-designer.ts` with `@material/material-color-utilities` 0.4.0, merged into our `theme/palette.ts`, keeping one source and every test.
- **Fonts:** the 10 pairs as cards in their own letters.
- **Install look:**
  - Home-screen name with a live home-screen mock.
  - Splash colour with a contrast check, Fade or still, name or tagline.
  - The note "Phones that installed earlier may keep the old icon".
- **Hero photos:** the cover and the first 5, from property and unit photos.

### P5-6b · Content parts

- **Promo banners:** up to 3, cropped 16:9; title, line and description; a button to a unit; autoplay switch and seconds. Title and line can be typed on the preview.
- **Announcement:** text, tone, end date.
- **About and host:** about, host name, photo, languages; worked-out facts are shown, not typed.
- **Units:** up to 4 featured and their order; unit photo autoplay.
- **Highlights:** up to 6.
- **Owned parts** (Rules, Location, Times): show or hide, a summary, and "Change in Settings".
- **Questions and answers:**
  - up to 10;
  - **6 suggested questions with answers filled from Settings** (check-in time, parking, pets, IDs, cancellation, Wi-Fi), ticked to add. Saved replies come later (Phase 8).
- **Share and search:** title and description with counters, share picture made or uploaded, hide from search.

### P5-7 · Tests and wrap-up

- **Component tests** with Testing Library 16.3.3, user-event 14.6.9, jest-dom 7.0.1 and **jsdom 29.1.1 (no Node bump)**: AppSheet, SaveBar, InlineStepper, SegmentedControl, RowPicker, the dock and sheet, the parts list, the editor store.
- **Journeys at phone size:**
  - owner: change tagline and colour, publish, see it live;
  - guest: dates first, unit, price matches `quoteStay`, Reserve keeps the dates;
  - check-out on a taken night;
  - in-app browser;
  - monthly move-in card;
  - share QR.
- **Budgets:** the storefront property page loads at most 170 KB of gzipped JavaScript; the editor is its own lazy chunk; no carousel code under 2 banners; the toast layer loads lazily.
- **Lighthouse** on Ulap Suites: installable, accessibility 100, performance 90 or higher on mobile.
- **Full UI scan** of the dashboard and two storefront brands. Remove the dead file. Docs: PROGRESS, AGENTS "Where we are" → Phase 6, Stack register, CHANGELOG.
- **Gate checklist for Lex:**
  - install Ulap Suites on the iPhone and see the splash;
  - pick dates and see the total;
  - edit and publish from the phone;
  - share the QR.

## 4. What to install (and what not)

| Package                                            | Version                            | Licence    | Where               | Prompt | Why                                                 |
| -------------------------------------------------- | ---------------------------------- | ---------- | ------------------- | ------ | --------------------------------------------------- |
| `serwist`, `@serwist/turbopack`                    | 9.5.15 (same as the food app)      | MIT        | storefront          | P5-4   | Offline and service worker on Next 16 (Turbopack)   |
| `esbuild`                                          | 0.28.2 (dev, same as the food app) | MIT        | storefront          | P5-4   | Serwist's Turbopack route builds the worker with it |
| `zustand`                                          | 5.1.0                              | MIT        | dashboard           | P5-5   | Editor store (decided 16 Nov)                       |
| `zundo`                                            | 2.3.0                              | MIT        | dashboard           | P5-5   | Undo and Redo, 50 steps                             |
| `@material/material-color-utilities`               | 0.4.0                              | Apache-2.0 | core                | P5-6a  | The 8 styles from a logo (food `style-designer.ts`) |
| `@testing-library/react`, `user-event`, `jest-dom` | 16.3.3, 14.6.9, 7.0.1              | MIT        | ui, dashboard (dev) | P5-7   | Component tests                                     |
| `jsdom`                                            | 29.1.1                             | MIT        | ui, dashboard (dev) | P5-7   | Test browser, works on Node 24.14                   |

All of these pass the 7-day release age.

**Not needed in Phase 5:**

- `nuqs`: a small `useStaySearch()` hook on Next's search params is enough for 4 values, like the food app's `url-state.ts`.
- A map SDK: a link is enough while the address is hidden.
- `@serwist/vite` for the dashboard: offline in the dashboard and push are Phase 12.
- `web-push`: Phase 12.
- NestJS packages: the API is Phase 11. Phase 5 stays on the memory adapter.
- Node 24.15: not needed with jsdom 29.

**Already installed and reused:** react-day-picker 10 (calendar), embla 8.6 (galleries, banners), qrcode 1.5.4 (`QRCode`), the ReUI color picker, `PhotoManager`, `PhotoCropSheet`, `AppSheet`, `InlineStepper`, `SegmentedControl`, `RowPicker`, `SaveBar`, `StatusAvatar`, `AmenityGlyph`, `BrandIcon`, `notify`.

## 5. Data and context map

| Screen           | Data from                                                                                           | State lives in                                         |
| ---------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Property page    | `getProperty` (server)                                                                              | Dates and guests in the address                        |
| Dates first      | `checkPropertyDates` (new)                                                                          | Address                                                |
| Unit page        | `getPublicUnit`, `getUnitCalendar` (server), `quoteStay` (browser, cancelled when the dates change) | Address                                                |
| Install, offline | manifest and icon routes (server); Serwist                                                          | Worker cache (no prices)                               |
| Share kit        | `getProperty`, `QRCode`                                                                             | None                                                   |
| Your Smart App   | `getPageEditor`, `savePageDraft`, `getPageChanges`, `publishPropertyPage` (TanStack Query)          | Zustand store: draft, selected part, save status, Undo |
| Preview          | draft over `postMessage`, checked by origin and Zod                                                 | Preview page only                                      |

Rule: data from the API never goes in the store, and the store never goes in the address.

## 6. Toast and message map (Phase 5)

A toast appears only when the screen doesn't already show the result (smartapp-ui-writing).

| Where                                 | Message                                                         | Kind                                  |
| ------------------------------------- | --------------------------------------------------------------- | ------------------------------------- |
| Unit page, dates just taken           | "Those dates were just booked. Pick other dates."               | Inline in the price card, not a toast |
| Unit page, price changed after reload | "Price updated"                                                 | Small inline note                     |
| Share sheet, copy                     | "Link copied"                                                   | Toast                                 |
| Share kit, QR or poster saved         | "QR saved" · "Poster saved"                                     | Toast                                 |
| Offline                               | "You're offline. Prices and dates show again when you're back." | Banner                                |
| New version                           | "New version ready" + Refresh                                   | Bar that waits for a tap              |
| Editor, saving                        | Live · Draft, N changes · Saving… · Didn't save · Offline       | Status line, never a toast            |
| Editor, conflict                      | "Someone changed this page in another tab"                      | Dialog                                |
| Editor, publish                       | "Page published" + View live                                    | Toast                                 |
| Editor, discard                       | "Draft discarded"                                               | Toast (asked first, no Undo)          |
| Editor, remove a banner or question   | "Banner removed" + Undo                                         | Toast with Undo                       |
| Editor, leave with unsaved changes    | "Leave without saving?"                                         | Dialog                                |

## 7. Measures of done (instead of KPIs)

Guest funnel counts are wave 3 and reports are Phase 15 (blueprint §10), so Phase 5 tracks nothing. These are the checks that say Phase 5 worked:

- A guest sees a **stay total in 2 taps** from the property page: Check dates, then Show units.
- A new owner gets a **branded, published page** in the quick start: logo, style, publish.
- Every editor change can be undone, and nothing is lost on a refresh (autosave).
- Lighthouse on a phone: installable, accessibility 100, performance 90 or higher. The storefront loads at most 170 KB of JavaScript.
- axe finds no serious issues on the new pages. Screenshots at 360 and 1280 px, light and dark (dashboard), are checked for every prompt.

## 8. Order and size

| #   | Prompt                                                                      | Size | PRs      |
| --- | --------------------------------------------------------------------------- | ---- | -------- |
| 1   | Prompt refresh (this plan into P5-guide and the prompts, Claude as builder) | S    | 1 (docs) |
| 2   | P5-3 Unit page + dates first                                                | L    | 1        |
| 3   | P5-4 Install, share, offline, share kit                                     | M    | 1        |
| 4   | P5-5 Your Smart App engine                                                  | L    | 1        |
| 5   | P5-6a Look parts                                                            | M    | 1        |
| 6   | P5-6b Content parts                                                         | M    | 1        |
| 7   | P5-7 Tests and wrap-up                                                      | M    | 1        |

Each prompt follows the same loop as R-1 to R-4:

1. Build.
2. Screenshots at 360 and 1280 px (and dark for the dashboard).
3. Contract tests, journeys and UI scan.
4. One push and the PR; baselines in CI; merge when green.
5. Report to Lex with the screenshots.

## 8b. Reuse map (kit pass, 3 Dec)

**What I checked:**

- **Dashboard kit:** the Base, Forms, Patterns, Dashboard and Tokens tabs, plus Routes.
- **Storefront kit:** all 5 brands, including the worst-case yellow.
- At 390 px and 1280 px, and against `docs/ui-library.md` (about 60 compositions, 150 components, 6 variants).
- What the storefront already imports: it uses only about 15 of our compositions.

### Kit findings (fix in the prompt named)

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Fix in                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| K1  | **Theme leak.** `PropertyTheme` sets `--muted`, `--accent` and `--border` only when the owner picks just a page colour. All 4 demo brands set page and card colours, so these fall back to the dashboard's warm beige (`#EFEDE6`). That is why the install page's phone switch, the step drawings and the viewing-slot buttons look beige inside a blue property. Fix: always work them out from the property palette (light), with a palette test for every brand and the yellow worst case | P5-3, first commit                                                                                    |
| K2  | Five guest sections (Times, Rules, Location and contact, About and host, Trust) each hand-build the same "card with icon rows". The `InfoList` composition does this already and is unused on the storefront                                                                                                                                                                                                                                                                                 | P5-3: move them onto `InfoList`, which the unit page reuses too                                       |
| K3  | `InfoList` at narrow widths: "Check-in / Check-out" wraps word by word and the "Today" badge sits on the value                                                                                                                                                                                                                                                                                                                                                                               | P5-3: stack the value under the label when the card is narrow (container query); kit sample at 360 px |
| K4  | The calendars are three separate kit variants: prices (`CalendarPriceRange`), check-out only (`CalendarCheckoutOnly`) and two months (`CalendarTwoMonths`). The unit page needs all three at once, plus minimum and maximum nights                                                                                                                                                                                                                                                           | P5-3: one `StayCalendar` composition built from them; the variants stay as kit samples                |
| K5  | The price calendar colours cheaper nights green. Green is a status colour (D85), and on a guest page it ignores the owner's palette                                                                                                                                                                                                                                                                                                                                                          | P5-3: `StayCalendar` uses property tokens (muted for normal nights, the 10 colour for picked ones)    |
| K6  | The editor's phone sheet can use our installed Base UI drawer (`modal={false}`, `snapPoints` 0.35 / 0.55 / 0.85), not the food app's hand-made gestures. Only the swipe-right back gesture is ported                                                                                                                                                                                                                                                                                         | P5-5                                                                                                  |

### New shared pieces (only these 7; everything else is reused)

| Piece                         | Built from                                                                          | Used by                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `StayCalendar` (ui)           | `Calendar` + the 3 calendar variants                                                | Unit page, dates-first sheet; Phase 6 booking form                                            |
| `StayPriceSummary` (ui)       | `InfoList` rows, `CountUp`, `Separator`                                             | Unit price card, phone Reserve bar (compact), dates-first unit cards (one line); Phase 6 form |
| `GuestActionBar` (storefront) | Today's `PropertyActionBar`, made general: price slot + main button + second button | Property page, unit page; Phase 6                                                             |
| `ShareSheet` (ui)             | `AppSheet`, `CopyButton`, `QRCode`, Web Share                                       | Guest Share (property and unit), owner share kit                                              |
| `DockedSheet` (ui)            | `Drawer` with `modal={false}` and 3 snap points                                     | Editor on phones                                                                              |
| `FieldCount` (ui)             | Ported food `field-count.tsx`                                                       | Every editor text field with a limit                                                          |
| `QrPoster` (dashboard)        | `QRCode`, `BrandLockup`, print CSS                                                  | Owner share kit only                                                                          |

### Screen by screen: blocks and what builds them

**P5-3 · Unit page and dates first**

| Block                           | Built with                                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Frame, theme, top bar, back     | `PropertyFrame`, `PropertyTheme`, `PropertyTopActions`                                                                |
| Photos and viewer               | `HeroGallery`, `HeroPhoneCarousel`, `HeroPhotoViewerModal` (from P5-2)                                                |
| Title and facts line            | Text + a `unitFactsLine()` helper in core (one wording for cards and page)                                            |
| Room facts for beds             | Same helper + `Badge` (Ladies / Gents)                                                                                |
| Dates and guests                | `StayCalendar` in `AppSheet` (phone, full height) or `Popover` (desktop); guests with `InlineStepper` in a `RowGroup` |
| Price card                      | `StayPriceSummary`; "See price details" opens `AppSheet`                                                              |
| Reserve and Ask                 | `GuestActionBar`; "Ask" opens `PropertyContactSheet` with a new `message` prop                                        |
| Move-in card (monthly)          | `InfoList` with a highlighted total row; the Rent Control note in `Alert`                                             |
| Amenities                       | `AmenityGlyph` rows; more than 10 open in `AppSheet`                                                                  |
| Rules for this stay             | `InfoList` (after K2)                                                                                                 |
| Other units                     | The existing unit card from `UnitsSection`, same component                                                            |
| Share                           | `ShareSheet`                                                                                                          |
| Dates chip on the property page | `Badge` with a remove button, or `Button` variant outline                                                             |
| Unit cards with totals          | The existing card + one `StayPriceSummary` line + a "Taken on those dates" state (muted, not hidden)                  |
| States                          | `LoadingState`, `ErrorState`, `EmptyState`, `PropertyStateView`, `OfflineBanner`                                      |

**P5-4 · Install, share and offline**

| Block                           | Built with                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Install page and in-app message | Already built (`InstallGuideContent`, `SafariStepDrawings`, `detect.ts`); only the K1 colours change |
| Splash (layer 2)                | Small new client file, ported `app-splash.tsx`; CSS only                                             |
| Offline banner and page         | `OfflineBanner`, `EmptyState` + `MilestonePicture`                                                   |
| "New version ready"             | `Banner` (info) with a Refresh `Button`, not a toast                                                 |
| Guest share                     | `ShareSheet`                                                                                         |
| Map link                        | `InfoList` row with `href` (Location section)                                                        |
| Owner share kit                 | `ShareSheet` + `QrPoster`; entry from the Home "Your page" card and More                             |
| Privacy page                    | `PropertyFrame` + `InfoList` + text                                                                  |

**P5-5 · Your Smart App (engine)**

| Block                    | Built with                                                                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full-screen frame        | New `EditorFrame` beside the 4 existing frames (no sidebar or dock)                                                                                   |
| Top bar                  | `Button`, `ButtonGroup` (Undo/Redo), `DropdownMenu` (View live, Copy link, Discard), `AsyncButton` (Publish with count), status line text + `Spinner` |
| Phone dock               | `BottomDock` with 4 items (Parts · Style · Pages · Publish)                                                                                           |
| Phone sheet              | `DockedSheet`                                                                                                                                         |
| Parts list               | `RowGroup` per group, `RowButton` (icon, label, one-line value, done mark) + `Switch` for show/hide; tip in `Alert` with a close button               |
| Quick start card         | `Card` + `Stepper` (3 steps)                                                                                                                          |
| Preview switches         | `SegmentedControl` (Phone / Laptop), `RowPicker` (pages)                                                                                              |
| Publish sheet            | `AppSheet` + `InfoList` (changes), `Alert` (blockers, warnings), `GoLiveCard` on the first publish                                                    |
| Conflict, discard, leave | `AlertDialog`, `LeaveGuardDialog`                                                                                                                     |
| Home "Your page" card    | `Card`, `StatusAvatar`, `CopyButton`, `Button`, `BorderBeam` (unpublished changes)                                                                    |

**P5-6a · Look parts**

| Block                    | Built with                                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Logo upload and clean-up | `FileUpload`, `PhotoCropSheet` (1:1, circle), ported `logo-tools.ts`                                                              |
| 8 styles from the logo   | Ported `style-card.tsx` as `ChoiceChip`-style cards; colours from `material-color-utilities`                                      |
| Fine-tune colours        | `ColorPicker` (ReUI, installed), `ColorSwatch`, ported `logo-loupe.tsx` for iPhone                                                |
| Readability checks       | Ported `palette-check.tsx` using our `contrastRatio()`                                                                            |
| Fonts                    | `RadioCards` with each pair's own letters                                                                                         |
| Install look             | `Input` + `FieldCount`, `ColorSwatch`, `SegmentedControl` (Fade / Still), `RowSwitch`; home-screen mock drawn with `StatusAvatar` |
| Hero photos              | `PhotoManager` (pick and order)                                                                                                   |

**P5-6b · Content parts**

| Block                 | Built with                                                                                                                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Promo banners         | `PhotoCropSheet` (`aspectRatio` 16/9), `Input`/`Textarea` + `FieldCount`, `RowPicker` (button target), `RowSwitch` + `RowPicker` (autoplay, seconds), `Sortable` |
| Announcement          | `Textarea` + `FieldCount`, `SegmentedControl` (tone), `Calendar` in `Popover` (end date)                                                                         |
| About and host        | `Textarea` + `FieldCount`, `YourPictureSheet` (host photo), `TagsInput` (languages)                                                                              |
| Units and Highlights  | `Sortable` list with `Checkbox`; `AmenityChips` / `ChoiceChip` (max 6)                                                                                           |
| Owned parts           | `InfoList` summary + "Change in Settings" `Button` link                                                                                                          |
| Questions and answers | `Sortable` + `AppSheet` editor, `CheckboxGroup` for the 6 suggestions, `notify()` with Undo                                                                      |
| Share and search      | `Input`/`Textarea` + `FieldCount`, `PhotoCropSheet` (1200 × 630), `RowSwitch` (hide from search)                                                                 |

**Rule for every prompt:** a block that is not in this map must be added to the map (and the kit) before it is built. Nothing is hand-built inside a page.

## 8c. Mock data (added 3 Dec)

Every new screen has to look real and show its hard states on the demo data. Each prompt adds what it needs to `packages/core/src/demo` (and the invariants test), never fake values inside a page.

| Prompt  | Demo data to add or check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P5-3    | Bookings in the next 60 days on Ulap Suites, so the calendar shows taken nights, a check-out-only day, a fully booked weekend and units that are free and taken on the same dates. A cleaning fee on one Ulap unit (Bahay Batis already has cleaning and extra-guest fees). Ilaw Residences: an inclusions list and a unit available later. Tita Lorna's Dorm: one bed taken in Room 2A for "Other beds in this room". The `busy`, `empty`, `error`, `slow` and `offline` packs open the unit page and dates first without crashing |
| P5-4    | Logos on 3 brands and none on 1 (initials icon); a long property name for the 12-character home-screen name; a privacy contact per property; share pictures                                                                                                                                                                                                                                                                                                                                                                         |
| P5-5    | Page drafts with unpublished changes on 2 brands, none on 1 and a never-published page on the `empty` pack; a stale `draft_rev` case for the conflict dialog                                                                                                                                                                                                                                                                                                                                                                        |
| P5-6a/b | A bright yellow logo brand (the existing worst case) for the readability checks; 3 banners on one brand, 1 on another; FAQ at the 10 limit on one brand; settings answers for the 6 suggested questions                                                                                                                                                                                                                                                                                                                             |
| P5-7    | Journeys and component tests run on these same packs, with the golden clock (10 Dec 2026) so the dates never drift                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Testing in every prompt (not only P5-7):**

- unit tests for new rules in core (for example `checkPropertyDates`, the move-in total, `unitFactsLine`);
- a contract test for every new operation;
- one journey per new flow;
- the UI scan of the new routes at 360 and 1280 px;
- screenshot baselines.

## 9. Questions for Lex

- **Q1. Dates first** on the property page, with the new `checkPropertyDates` operation. Recommended yes: it is the biggest guest win and it stays inside Phase 5. Phase 6 then adds holding and the form.
- **Q2. Reservation fee for monthly units.** Is it part of the move-in payment (deducted) or separate? Until you say, the page shows it on its own line ("to hold the unit") and does not add it to the total.
- **Q3. jsdom 29.1.1 with no Node bump**, instead of jsdom 31 and Node 24.15. Recommended yes.
- **Q4. Split P5-6 into P5-6a (look) and P5-6b (content).** Recommended yes.
- **Optional:** to let Claude open Vercel previews and the food app's live demo, allow `vercel.app` in Claude's network settings (Settings → Capabilities). Until then, Claude checks pages by running them in the sandbox.

## Sources

- Baymard, travel accommodations research: https://baymard.com/research/travel-accommodations
- Baymard, date picker examples: https://baymard.com/ecommerce-design-examples/date-picker
- Airbnb, total price display standard worldwide: https://news.airbnb.com/total-price-display-is-now-standard-globally
- WebKit / MacRumors, iOS 26 "Open as Web App": https://www.macrumors.com/guide/ios-26-safari-features/
- Serwist on Turbopack: https://serwist.pages.dev/docs/next/turbo
- Shopify mobile editor keeps the canvas visible: https://changelog.shopify.com/posts/online-store-editor-with-sidekick-on-mobile
- Meta, m.me links with `text`: https://developers.facebook.com/documentation/business-messaging/messenger-platform/discovery/m-me-links
- Google Maps URLs: https://developers.google.com/maps/documentation/urls/get-started
- zundo 2.3.0 supports zustand 5: https://newreleases.io/project/npm/zundo/release/2.3.0
- jsdom engines (npm): 31.0.0 needs Node 24.15; 29.1.1 needs Node 24.0 or later
