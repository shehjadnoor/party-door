<p align="center"><img src="assets/logo.svg" width="120" alt="PartyDoor logo"></p>

# PartyDoor

One code. Every party game.

Party games for friends, cousins and couples. Host makes a room, everyone
joins with a 6-digit code. No invite links, no signup, no install needed.
Bangla first, English one tap away.

## Play

Live: https://shehjadnoor.github.io/party-door/

Or open `index.html` from any static host.
Pick Friends & Cousins or Partner, then One Phone Together or
Separate Phones, then a game.

One Phone mode works fully offline after first load (PWA).
Separate Phones needs Firebase for real different-device play —
see `SETUP_FIREBASE.md`. Without it, separate mode runs in demo sync
across tabs on the same device, and the app says so on screen.

## Games

Friends: Who's Faking?, Secret Missions, Lie & Vote, Two Truths & a Lie,
Caption Clash, Most Likely To, Truth or Dare, Forehead Guess, Bomb Pass,
Emoji Decode, Just One Clue, Who Am I? Duel.

Partner: Know Me?, Would You Rather, Truth or Dare, Maybe Faking?,
Who Am I? Duel, Secret Missions, Deep Talk, Two Truths & a Lie, Emoji Decode.

Coming soon: Code Duo, Draw Chain, Werewolf Night.

## Dev

No build step. Vanilla HTML/CSS/JS modules.

- `js/app.js` — ui and screens
- `js/games.js` — game list and round engine
- `js/content.js` — all prompts, decks and packs (EN + চলিত বাংলা)
- `js/i18n.js` — ui strings
- `js/transport.js` — demo sync + Firestore REST adapter
- `js/firebase-config.js` — paste config here to go live

Tests: `node tests/run.mjs`
