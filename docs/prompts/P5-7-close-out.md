# P5-7 · Tests and wrap-up

Built by Claude (D96, D99). Plan §3 (P5-7) and §7 (measures of done).

## Do

1. **Component tests:**
   - Install `@testing-library/react` 16.3.3, `@testing-library/user-event` 14.6.9, `@testing-library/jest-dom` 7.0.1 and `jsdom` 29.1.1 (the food app's versions; no Node change, D99).
   - Test: `AppSheet`, `SaveBar`, `InlineStepper`, `SegmentedControl`, `RowPicker`, `StayCalendar`, `StayPriceSummary`, `ShareSheet`, the editor parts list.
2. **Journeys at phone size:**
   - owner edits and publishes;
   - guest dates first → unit → Reserve with the dates;
   - check-out on a taken night;
   - in-app browser install message;
   - monthly move-in card;
   - share QR.
3. **Budgets:**
   - The storefront property page loads at most 170 KB of gzipped JavaScript, guarded in `pnpm budget`.
   - No carousel code under 2 banners.
   - The editor stays a lazy chunk.
   - The toast layer loads lazily.
4. **Lighthouse** on Ulap Suites (mobile): installable, accessibility 100, performance 90 or higher; record the scores in the PR.
5. **Full UI scan** of the dashboard and two storefront brands.
6. **Clean-up:** remove `apps/storefront/src/components/StorefrontPropertyClient.tsx` (unused); move the property switcher, saved replies and profile photo items to Phase 8 in PROGRESS.
7. **Docs:**
   - PROGRESS: tick P5-7 and Phase 5.
   - AGENTS "Where we are" → Phase 6.
   - Stack register: versions.
   - CHANGELOG.
   - The gate checklist for Lex in the PR body.
