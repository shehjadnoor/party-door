# v30 audit slice B — UX visual (26 Dec 2026)

Demo copy (firebase null) in headless Chromium, geometry probe
(overflow / wide elements / tap size / truncation / interactive
overlap / contrast) + screenshots in `docs/v30-audit/` (97 png).
Widths 320/360/390/430/desktop, BN + EN. Live Firebase untouched.

## Home — verified, not touched
Stacked PARTY/DOOR hero, counters directly under hero, then
quick start, solo, who/how, join. Same at every width + desktop,
BN + EN. No h-overflow, no small taps. (Demo copy shows counter
skeleton + retry; live loads real numbers.)

## Covered
Shelf friends/partner, help modal, create, avatar modal, join
(+ keyboard-height viewport), one-phone setup, lobby (1 and 5
players, long BN names), config + customize open (truthdare,
wouldrather), truthdare play to results BN+EN, long chat
(42 msgs), solo shelf + all 12 solo games, footer/star.

## Clean
- No horizontal overflow anywhere; no truncated text except
  intentional ellipses (shelf blurb, chat preview, names).
- Tap targets ≥44px everywhere except Block Yard cells
  (30px at 320, 39px at 390 — 8x8 grid, see fix).
- Contrast: only the coral brand dot (2.40, decorative) and
  higher-lower hidden "?" (2.89, large) under threshold.
- Chat: restore and collapse→reopen both land on latest
  (gap 0). Idle poll 5.2s: zero DOM mutations, history scroll
  position held, typing in compose survives polls (focus+value).
- Keyboard-height (420px) join + chat compose stay visible.
- Quick-phrase row is a swipe row by design (partial chip shows).

## Fixed locally (CSS only, not pushed)
1. Sticky Start/CTA bar was a gradient: the option under it
   (e.g. Bold) peeked out as a broken outline, and the bar
   showed a lighter halo over cards. Now a solid bar.
   `css/styles.css` `.config-start`, `.btnrow.sticky-actions`.
2. Shelf blurb was one ellipsised line; at 320px BN it said
   almost nothing. Two-line clamp ≤520px.
3. Solo anytime grid: odd last card (Make Your Own) left a
   blank half-row. It now spans the row. `css/solo.css`.
4. Block Yard board tighter ≤380px: cells 30→32px at 320.

After-shots: `after-*.png` in the same folder.
Tests: 668 + 30 solo passed.

## Left / notes
- Sticky Start still covers the next option row until scroll
  (inherent to sticky CTA); it no longer looks broken.
- Block Yard cells still <40px on phones (grid limit).
- New-message-while-reading-history pill not re-verified here:
  host demo copy is source of truth, injection gets overwritten.
  Needs a guest tab / live check.
- Headless font load lags; hero type in shots may fall back.
