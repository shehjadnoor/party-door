# PartyDoor v26 audit (24 Dec 2026)

Full audit: code/engines/scoring fuzz 240 runs, UX 320–1280 BN+EN 53 screenshots
(docs/v26-audit/), content/Bangla/sound/counters, live Firebase abuse checks.
Skills read as text: superpowers, unslop, web-quality, firebase auditor.

## Fixed locally (v26, not pushed)
- changeGame per-game state reset; crown-vote purge; deckInfo counts; comeback help redgreen
- Host Truth-or-Dare Done/Skip dead buttons; Most Likely self-vote disabled;
  help pauses bomb/bottle; bomb team esc; tilt off; lieIndex reset
- Brand collapse with install pill; chat FAB over disabled start/hint; modal focus;
  sound aria-pressed; code placeholder contrast; BN digits in party UI
- Shares counter only after success; NYE auto not persisted; duplicate reaction row cut;
  home streak freeze check
- Solo bots/HL guards; percentile retry; snake vibrate toggle; WYR seed;
  quiz cycle all reachable; win cue score>0; merge invalid silent
- Secret friends BN endings sweep; quiz ambiguous options + 25 tail duplicates removed
  (847→822); dedupe helpers per-side/per-language/BN marks (pools grew back);
  red/green family register
- Manifest wide screenshot 404 removed (2 live narrow screenshots); README alt Home

## Clean verified
Scoring rule, deck separation, XSS/CSP, handler wiring, chat scroll, tap targets,
contrast (except deliberate coral dot), og 1200x630 exact logo, load ~131K gzip initial,
live rules abuse 403s, counters 9 visited / 27 games, no ro-oj standalone, no tap sound.

## Residuals
- Action replay / host-transfer race / restore timers / host snapshot stale (candidates)
- English telegraphic cards in cousin/flirty/bold; caption BN ellipsis
- No maskable icon; desktop lobby blank gap; form labels association partial
- Higher/lower soft facts; pair question repeats possible; cross-deck overlaps small
- Phone check needed: install-pill header, lobby FAB, two-phone play

Tests: 633 + 29 solo.
