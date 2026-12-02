# P5-4 · Install, share, offline and the share kit

Built by Claude (D96). Plan §3 (P5-4), §4 (installs), §8b, §8c. Already built in P5-2b, not rebuilt: the install page and its drawings, the in-app browser detector (`packages/core/src/install/detect.ts`), and the install nudge rules.

## Goal

1. Each property installs as its own app with its own name, icon and splash.
2. Shared links show a good preview.
3. Guests and owners can share by link or QR.
4. The page is honest when offline.

## Do

1. **Install:** `serwist` and `@serwist/turbopack` 9.5.15, `esbuild` 0.28.2 (dev), the same as the food app. Add them to the Stack register.
2. **Manifest** `/<slug>/manifest.webmanifest`:
   - `id` and `scope` `/<slug>/`; `start_url` `/<slug>/?source=app`;
   - `name` and `short_name` (12 characters);
   - `display: standalone`;
   - `background_color` and `theme_color` = splash colour;
   - icons 192, 512 and maskable 512. Linked from the `[slug]` layout.
3. **Icons and launch pictures:**
   - `/<slug>/icon/<size>`: the logo on the splash colour, never transparent; initials when there is no logo. Apple 180.
   - `/<slug>/splash/<w>x<h>` for current iPhone sizes, with `apple-touch-startup-image` links.
4. **Splash layer 2** (port `app-splash.tsx`): standalone only, cold start only, Fade or still (reduced motion), gone by 1.2 s.
5. **Offline** (port `cache-rules.ts` with its test):
   - The frame and photos are cached.
   - The book, account, find, join, preview and t routes are never cached, nor any link with a token.
   - Offline banner: "You're offline. Prices and dates show again when you're back." Dates, prices and Reserve hidden from a saved copy.
   - A `~offline` page for routes never visited.
   - "New version ready" bar with Refresh (not a toast).
6. **Share previews:**
   - `opengraph-image` per property (cover, name, area, logo) and per unit, 1200 × 630 (`next/og`).
   - `hideFromSearch` gives `noindex`.
7. **`ShareSheet` (ui):** Copy link (`CopyButton`), QR (`QRCode`, PNG download), the phone's share sheet (Web Share) when available. Used by the guest Share buttons (property and unit, dates kept).
8. **Map link (A22):** an "Open in Google Maps" row for the area only (`https://www.google.com/maps/search/?api=1&query=<area>`).
9. **Owner share kit (OW-20):**
   - "Share your page" on Home (a "Your page" card: live or not, Copy link, QR, Poster) and in More.
   - `QrPoster`: a printable A5 page with logo, name, QR and "Scan to book direct", plus a PNG download.
10. **Privacy page (PA-07):** the owner's privacy contact, what is collected and why, how long it is kept, in plain words (Data Privacy Act), inside `PropertyFrame` with `InfoList`.
11. **Mock data (plan §8c):** one brand without a logo, a long property name, privacy contacts.

## Checks

- Screenshots:
  - the manifest JSON, 3 icons, one launch picture;
  - the OG image of a property and a unit;
  - the ShareSheet at 360 and 1280 px;
  - the poster;
  - the Home card (light and dark);
  - the offline banner;
  - the privacy page.
- Unit tests for cache rules and short names. A journey: share sheet → copy link.
- `pnpm check` green. PROGRESS, CHANGELOG.
