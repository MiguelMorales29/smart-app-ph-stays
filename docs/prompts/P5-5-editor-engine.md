# P5-5 · Your Smart App (editor engine)

Built by Claude (D96, D100). Plan §3 (P5-5), §5 (data and context), §6 (toasts), §8b. Contract from P5-1: `getPageEditor`, `savePageDraft`, `discardPageDraft`, `publishPropertyPage`, `getPageChanges`, `packages/core/src/editor/preview-messages.ts`.

## Goal

1. The owner opens Your Smart App and sees the real page live.
2. They pick a part. Every change saves itself and can be undone.
3. They publish with a plain-words list of changes.

The real panels come in P5-6a and P5-6b. Here each part opens a simple panel with its summary.

## Do

1. **Install** `zustand` 5.1.0 and `zundo` 2.3.0 in the dashboard; add them to the Stack register.
2. **Store:**
   - Port the food `editor-store.ts` whole: 50 steps, merge a run in one field within 1.5 s, reset on discard or "Load the newer one".
   - Also hold the selected part, the preview device and page, and the save status, outside the history.
   - Server data stays in TanStack Query. Tests: grouping, cap, reset.
3. **Autosave:**
   - 0.8 s after the last change via `savePageDraft` with `expectedDraftRev`; retry every 5 s; offline aware.
   - Status line: Live · Draft, N changes · Saving… · Offline · Didn't save · Conflict.
   - The conflict dialog: "Load the newer one" or "Keep mine".
   - `LeaveGuardDialog` when leaving with unsaved changes.
4. **Preview:**
   - `/<slug>/preview` in the storefront: noindex, `no-store`, `frame-ancestors` only the dashboard origin.
   - It renders the property page and the unit page from a draft received over `postMessage`, validated by origin, sender and Zod.
   - Tap a part to select it; a second tap follows a link. "Preview as a guest" hides the outlines.
   - Phone 390 / Laptop 1280, scaled. Pages: Home, a unit, Booking (placeholder), Info.
   - After 4 s, a slow preview explains why; "Try again" after 8 s.
5. **Layout:**
   - A new `EditorFrame` (full screen, no sidebar or dock).
   - Top bar: Back, status, Undo/Redo, ⋯ (View live, Copy link, Discard draft), Publish with the count.
   - Phones: `BottomDock` (Parts · Style · Pages · Publish) and `DockedSheet` between the preview and the dock at 35/55/85 %; swipe right goes back.
   - Tablets: list or panel on the left. 1280 px and up: list · preview · panel.
6. **Parts list:**
   - 5 groups (D100) of `RowGroup` + `RowButton` rows: icon, one-line value, done mark, show/hide switch where allowed.
   - A tip until it is closed.
   - The quick start card (logo, style, publish) until it is done.
7. **Publish sheet:**
   - The `getPageChanges` list in plain words.
   - Blockers (no cover photo, web address taken) with a link to fix them; warnings (no logo, empty About, no questions) don't block.
   - Publish → toast "Page published" with View live; `GoLiveCard` on the first publish.
   - Discard asks first.
8. **Rename** Editor → Your Smart App with the rocket icon (nav, page title, Publish). A border beam on the nav row while changes are unpublished, which stays an outline under reduced motion. Entry from the onboarding Review step and the Home "Your page" card.
9. **Keyboard:** Ctrl/⌘ Z and Shift+Ctrl/⌘ Z outside text boxes; Escape closes a panel.
10. **Mock data (plan §8c):** drafts with changes on 2 brands, a never-published page on the empty pack, a stale `draft_rev` case.

## Checks

- Screenshots at 360 (sheet at 55 %) and 1280 px, light and dark: the editor with a part selected, the publish sheet, the conflict dialog.
- Tests: the store, the autosave timer and retry, message validation (wrong origin ignored).
- A journey: change the tagline → Undo → Redo → publish → the live page shows it.
- The editor is its own lazy chunk (budget). `pnpm check` green. PROGRESS, CHANGELOG.
