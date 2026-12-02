# P5-6a · Your Smart App: look parts

Built by Claude (D96). Plan §3 (P5-6a), §8b. Feature blueprint §7a sections 1 to 4 (every rule), "Readability is fixed for the owner, not blocked", E3, D31, D32.

## Do

1. **Install** `@material/material-color-utilities` 0.4.0 (Apache-2.0) in core. Port the food `style-designer.ts` and `palette.ts` rules into our `packages/core/src/theme/palette.ts`, keeping one source and every test (ours and the food app's).
2. **Style panel:**
   - Logo: upload, trim, square, at least 256 px, "Remove white background", circle or rounded (`FileUpload`, `PhotoCropSheet`, ported `logo-tools.ts`).
   - Tagline (80, `FieldCount`).
   - The 8 styles made from the logo with Best match, and "More like this".
   - Fine-tune the page (60), cards (30), buttons (10) and accent with `ColorPicker` (ReUI) and `ColorSwatch`.
   - "Tap your logo" magnifier (ported `logo-loupe.tsx`).
   - The 60 · 30 · 10 strip with five checks (ported `palette-check.tsx`).
   - The logo in the 4 places guests see it.
3. **Fonts:** the 10 pairs as `RadioCards` in their own letters.
4. **Install look:**
   - Home-screen name (12) with a live home-screen mock.
   - Splash colour (default the 60) with a contrast check.
   - Fade or still; show name or tagline.
   - The note "Phones that installed earlier may keep the old icon."
5. **Hero photos:** the cover and the first 5 from property and unit photos (`PhotoManager`).
6. Every change goes through the editor store, so it can be undone and saves itself.

## Checks

- Screenshots of each panel at 360 (sheet at 55 %) and 1280 px, light and dark.
- A bright yellow logo still gives readable buttons and text.
- Palette tests pass. A journey: change a colour and the font, then publish. `pnpm check` green.
