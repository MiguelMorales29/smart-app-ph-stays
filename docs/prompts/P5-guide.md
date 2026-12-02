# Phase 5 guide: public pages and Your Smart App

From P5-3 on, **Claude builds, checks and merges** each prompt (D96, Lex 3 Dec 2026). The plan behind every prompt is `docs/research/phase-5-completion-plan.md`. Section 8b is the reuse map, section 8c the mock data, section 6 the toast map. P5-0 to P5-2b were built by Antigravity and reviewed by Claude (D70).

## What Phase 5 delivers

- **Guests:**
  - the property page (`/<slug>`) with dates first (D97);
  - the unit page (`/<slug>/units/<unit>`) for nightly and monthly units;
  - in the owner's colours and fonts, on phone and desktop.
- **Installing and sharing:**
  - each property installs as its own app (name, icon, splash);
  - offline copy without prices;
  - share previews, a share sheet with QR, a map link for the area;
  - the owner's share kit with a printable poster.
- **Owners:** Your Smart App (`/editor`): live preview, autosave, Undo, publish, and the 14 wave 1 parts in 5 groups with a quick start (D100).

Holding dates, the booking form and payment stay in Phase 6. Buttons that lead there go to the existing placeholders and keep the dates in the address.

## The prompts

| #     | Prompt                                                       | Built by    | Size | Status |
| ----- | ------------------------------------------------------------ | ----------- | ---- | ------ |
| P5-0  | Dock with +, Edit unit rows, badges, Preview switch, spacing | Antigravity | M    | Done   |
| P5-0b | Units page, unit cards and dock polish                       | Antigravity | M    | Done   |
| P5-1  | Data contract for the pages and the editor                   | Antigravity | M    | Done   |
| P5-2  | Property page                                                | Antigravity | L    | Done   |
| P5-2b | Property page structure, round 2                             | Antigravity | M    | Done   |
| P5-3  | Unit page and dates first                                    | Claude      | L    |        |
| P5-4  | Install, share, offline, share kit, privacy                  | Claude      | M    |        |
| P5-5  | Your Smart App engine                                        | Claude      | L    |        |
| P5-6a | Look parts (style, fonts, install look, hero photos)         | Claude      | M    |        |
| P5-6b | Content parts (banners to share and search)                  | Claude      | M    |        |
| P5-7  | Tests and wrap-up                                            | Claude      | M    |        |

## Rules for every prompt

1. **Read first:**
   - AGENTS.md and `docs/pattern-guide.md`;
   - the plan (`docs/research/phase-5-completion-plan.md`) and `docs/decisions.md` (D60 to D100);
   - the files the prompt names;
   - the repo skills `smartapp-ui`, `smartapp-ui-writing`, `smartapp-ui-check`.
2. **Reuse map first.** Every block comes from plan §8b. A block not in the map is added to the map and to the kit before it is built. Nothing is hand-built inside a page, and nothing is copied into `apps/*` from `packages/ui`.
3. **Food app = reference, not a copy.** Read `/tmp/food-latest` (read-only, latest main). Port logic with its tests, then rename to this app's words, tokens and compositions.
4. **Mock data in core.** Each prompt adds the demo data in plan §8c to `packages/core/src/demo`, keeps `invariants.test.ts` green, and never fakes values inside a page.
5. **Storefront looks:** the property's own colours through `PropertyTheme` and the `--property-*` tokens; light only. The dashboard keeps the platform look in light and dark.
6. **Words:** sentence case, plain English for Filipino owners and guests, ₱1,500, "Fri, 12 Dec". Toasts follow plan §6.
7. **Every page has its states:** loading, empty, error with retry, offline, not found, paused owner, long text and big amounts (demo packs `?pack=empty|busy|error|slow|offline`).
8. **Never** weaken `eslint.config.js`, `tsconfig` or the bundle budget. Never hand-build installed components. Licences MIT, Apache-2.0, ISC or CC0 only; pnpm's 7-day minimum release age.

## The loop for each prompt (Claude)

1. Branch `claude/p5-<n>-<topic>` from main.
2. Build in small commits. Run `pnpm check` and Prettier.
3. **Screenshots of the prompt's own screens only** (to save tokens), at 360 and 1280 px; for dashboard screens also dark. Look at each one and fix what looks wrong.
4. Tests: rules and contract tests for new operations, one journey per new flow, the UI scan of the new routes.
5. Push once and open the PR. If the Screenshots check fails only on intended changes, run `update-screenshots.yml` on the branch, pull the bot commit, then push one small follow-up commit.
6. Merge (squash) when Check and Screenshots are green. Update PROGRESS, CHANGELOG and the plan's status, and the Claude project doc `claude/phase-5-pending-verdicts.md`.

## After Phase 5

The Phase 5 gate is Lex:

- installing a property on his iPhone;
- picking dates and seeing the total;
- editing and publishing the page from the phone;
- sharing the QR.

Then Phase 6.
