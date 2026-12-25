# PartyDoor v27 audit (25 Dec 2026)

Independent audit of the v27 UX bundle (all 14 items from
ux-improvement-suggestions-v26.md), before push. 30 screenshots
in docs/v27/ viewed; headless Chromium re-check at
320/360/390/430/desktop, BN + EN, home/shelf/join.

## Fixed in audit

- Config start silently reset room cap to 8 when the host never
  tapped the max-players seg, overwriting the create stepper
  choice (4 or 12 both became 8). cleanConfig absent cap now
  means keep the room cap; floor at game min.
- Header wordmark truncated (PARTYDOO...) at 360 with join +
  install pills, worse at 320. Pills 44px, brand shrinks;
  at <=340 join pill hides when install shows (home join card
  carries it). Verified whole wordmark at 320/360.
- Turn strip said "waiting" during discuss/spin/countdown/
  defend/reveal, and never named the host in hostPick/judge.
  No secret fields read (faker/mrWhite stay out).
- Advanced/pack-note state leaked across games: once opened,
  advanced stayed open and an old pack note showed in the next
  game. loadGameConfig resets both; active custom prompts
  open advanced so they are not hidden.
- Counters skeleton could spin forever with no retry on
  partial stats or demo mode. Retry shows whenever a cell is
  missing or the fetch failed.
- Retry buttons that did nothing visible: offline retry now
  toasts, one-setup retry focuses the first empty name,
  too-many-tries focuses the code, config error sits above
  the sticky Start and focuses the words field. pd_played
  only set after config validation passes.
- Stepper pick clamped to game bounds; share-code guarded to
  separate rooms; join autofocus cannot steal modal focus;
  lobby waiting line correct when room is full; solo streak
  sentence correct when today done with no streak record;
  daily dots clamped; footer also hidden in solo game;
  header join pill hidden on pair/solo-game screens;
  shelf/strip help buttons back to 44px tap targets.

## Clean verified

- All 14 items present in code + screenshots: home path/join
  first viewport (join card below fold only at 320, header
  join icon there), join keypad autofocus (real focus check),
  compact shelf + player chip + BN digits, lobby share-code
  text (no link, bump only after success), empty seats,
  readable disabled Start, presets first + folded advanced +
  sticky Start, rematch primary + daily dismiss per day,
  stepper chips, demo pill hidden live, solo plain streak +
  dots + done check, install gated on played/returning,
  desktop hero cap + two-column, turn strip, chat coach once
  (hidden when chat in view), footer hidden setup/room,
  loading/error/offline retry.
- Engines fuzz: 600 game starts (every game/path/count),
  18,000 hostile actions, no crash, scores finite, no-point
  games stay 0, public state hides secrets/words/missions,
  deck separation exhaustive for truthdare/redgreen.
- XSS: new share/coach/strip/empty-seat surfaces escaped or
  plain text; formatCode digits only.
- BN: no Latin digits in new strings (room code stays Latin
  for typing), no standalone রোজ, cholito register.
- Assets all ?v=27, sw cache partydoor-v27, no ?v=26 left.
- No horizontal overflow 320-1280 BN/EN home/shelf/join.

## Residuals

- Coach mark fixed above FAB; if FAB lifts over sticky
  actions the coach can sit over content (dismissible, once).
- Config sticky Start overlays the option row behind it
  mid-scroll (inherent to sticky CTA); bottom state clean.
- Desktop lobby blank middle column (pre-existing).
- Shelf descriptions ellipsis-truncate at 320; help has full.
- Phone check still needed: install pill real prompt,
  two-phone lobby/chat, share sheet on Android/iOS.

Tests: 657 + 30 solo, in tree and extracted zip.
Not pushed.
