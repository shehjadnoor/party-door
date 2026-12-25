# PartyDoor UX improvement suggestions (v26, 25 Dec 2026)
Evidence: docs/v26-audit/ 53 screenshots (390/360/desktop BN+EN). Skills: mobile-game-ux, ui-ux-pro-max, unslop, web-quality (text).

## Ranked
1. Home first viewport has no primary action. 390px: PARTY DOOR + counters + quick start fill screen; Friends/Partner choice below fold. Fix: shrink hero on mobile (~35% height), move path choice (বন্ধু/কাজিন · পার্টনার) + Join with code into first viewport, counters below. Impact High / Effort S.
2. Join-with-code buried. Guest arriving with code must scroll/find join; host flow dominates. Fix: persistent "কোড দিয়ে ঢোকো" button in header/home hero, 6-digit keypad autofocus. High/S.
3. Shelf rows too tall: ~3.5 games/screen, giant ? buttons compete with row tap, Latin digits (8 মিনিট) in BN. Fix: compact rows (6-7/screen), smaller ? , player-count chip (৩-৮ জন) beside minutes, BN digits everywhere. High/M.
4. Lobby waiting state weak: disabled Start low contrast, chat FAB overlaps its edge, host alone sees no "share code" action beyond tap-copy. Fix: big Share code button (copy text for Messenger), waiting animation/player slots empty states, FAB above CTA safe zone. High/S.
5. Config screen long option walls before Start visible; presets exist but buried. Fix: sticky bottom Start bar on config, presets first (ঝটপট/ক্লাসিক/পাগলামি), advanced collapsed. Med-High/M.
6. Results: 5 equal buttons + daily upsell crowd; rematch should dominate. Fix: আবার খেলো full-width primary, share/download secondary row, daily upsell dismissible once/day. Med/S.
7. Create form: max-players native select, demo-sync pill confusing to real users. Fix: stepper chips ২-১২, hide demo pill in live mode. Med/S.
8. Solo shelf chips cryptic (ধারা ০ দিন / ফ্রিজ). Fix: plain sentence streak line, today's 3 progress dots on cards, done state check. Med/S.
9. Header crowding 360px: install pill + sound + EN squeeze wordmark. Fix: install pill only after first game/first return, or icon-only. Med/S.
10. Desktop home hero oversized, counters dash placeholders look broken when loading. Fix: max hero height, skeleton numbers, two-column path choice above fold. Med/S.
11. In-game: waiting-for-others state + whose-turn clarity vary by game; add consistent top strip (round · whose turn · timer) all games. Med/M.
12. Chat discoverability mobile: FAB label ok but below-fold card unknown to new users; first-room coach mark once. Low-Med/S.
13. Footer star competes on short screens (create/join). Hide footer in room/setup flows. Low/S.
14. Empty/loading states: counters "—", join error, offline: plain চলিত + retry button consistency pass. Low/S.

## Recommended bundle
A (quick wins S): 1+2+4+6+9 — first-visit conversion.
B: 3+5 — shelf/config density.
C: rest.
Nothing built — Troy picks.
