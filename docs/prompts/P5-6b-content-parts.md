# P5-6b · Your Smart App: content parts

Built by Claude (D96). Plan §3 (P5-6b), §6 (toasts), §8b. Feature blueprint §7a sections 5 to 13 and 15 (every rule), E5.

## Do

1. **Promo banners:**
   - Up to 3 photos, 16:9 crop (`PhotoCropSheet` with `aspectRatio` 16/9, 1600 × 900).
   - Title 40, line 90, photo description 120 (required).
   - One button: to a unit, a promo or Rewards.
   - Move up or down; remove with Undo.
   - Autoplay switch and seconds (`look.bannerAutoplay`, `bannerSeconds`).
   - Title and line can be typed on the preview (ported `banner-text.ts`).
2. **Announcement:** text 200, tone (info, warning, success), optional end date; writing a message turns the part on.
3. **About and host:** about 600; display name, photo (`YourPictureSheet`), languages (`TagsInput`). The worked-out facts are shown, not editable.
4. **Units:** up to 4 featured, sortable; unit photo autoplay and seconds; a "Change prices in Units" link.
5. **Highlights:** up to 6 from the amenities (`ChoiceChip`).
6. **Owned parts** (Rules and policies, Location and contact, Times): show or hide, an `InfoList` summary of what guests see, "Change in Settings".
7. **Questions and answers:**
   - Up to 10 (question 200, answer 300); add, edit, reorder, delete with Undo.
   - **6 suggested questions** with answers filled from Settings (check-in time, parking, pets, IDs, cancellation, Wi-Fi), ticked to add.
8. **Share and search:**
   - Title 60, description 155, with counters.
   - Share picture: made from the cover, name and logo, or uploaded at 1200 × 630.
   - "Hide from search while setting up".
9. **Mock data (plan §8c):** 3 banners on one brand and 1 on another; FAQ at 10 on one brand.

## Checks

- Screenshots of each panel at 360 (sheet at 55 %) and 1280 px, light and dark.
- A journey: add a banner, edit a question, publish, see it live. `pnpm check` green.
