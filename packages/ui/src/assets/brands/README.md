# Brand logo files

The original files behind `BrandIcon` (packages/ui/src/compositions/brand-icon.tsx), kept here
unaltered so anyone can check that the inlined marks match them (D94, D107). They are shown only to
say which service a link or payment method is.

| File            | Source                                         |
| --------------- | ---------------------------------------------- |
| `gcash.svg`     | card-logo.com, downloaded by Lex on 8 Dec 2026 |
| `maya.svg`      | card-logo.com, downloaded by Lex on 8 Dec 2026 |
| `messenger.svg` | card-logo.com, downloaded by Lex on 8 Dec 2026 |
| `facebook.svg`  | card-logo.com, downloaded by Lex on 8 Dec 2026 |

To add one (card-logo.com blocks automated tools, so Lex downloads it):

1. Save the brand's SVG here, without editing it.
2. Copy its paths into a mark component in `brand-icon.tsx`, colours in the `COLOR` list with a
   `brand-guard-ignore` note, and add the brand to `Brand`, `BRAND_NAME` and `MULTI_COLOUR`.
3. Add a row to `TRADEMARKS.md` at the repo root.
