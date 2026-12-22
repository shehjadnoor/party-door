<p align="center"><img src="assets/logo.svg" width="120" alt="PartyDoor logo"></p>

# PartyDoor

One code. Every party game.

**Play live: https://shehjadnoor.github.io/party-door/**

16 party games for friends, cousins and couples. Host makes a room,
everyone joins with a 6-digit code. No invite links, no signup,
no install. Bangla first, English one tap away.

## Screenshots

| Home | Partner path | Game shelf |
|---|---|---|
| <img src="docs/screenshots/phone-01-home-bn.png" width="240" alt="Home, Bangla"> | <img src="docs/screenshots/phone-02-home-partner.png" width="240" alt="Partner path"> | <img src="docs/screenshots/phone-03-shelf-friends.png" width="240" alt="Game shelf"> |
| **Who's Faking?** | **Truth or Dare** | **Results** |
| <img src="docs/screenshots/phone-14-vote.png" width="240" alt="Who's Faking vote"> | <img src="docs/screenshots/phone-25-game-truthdare.png" width="240" alt="Truth or Dare spinner"> | <img src="docs/screenshots/phone-16-results.png" width="240" alt="Results podium"> |

## How to play

1. Pick **Friends & Cousins** or **Partner**.
2. Pick **One Phone Together** (pass-and-play, works offline after
   first load) or **Separate Phones** (everyone on their own phone,
   from anywhere).
3. Separate Phones: host creates a room and shares the 6-digit code,
   everyone else joins with code + name. No links.
4. Pick a game and play. Impostor clues can be spoken or typed.

## Games

Friends: Who's Faking?, Secret Missions, Lie & Vote, Two Truths & a Lie,
Caption Clash, Most Likely To, Truth or Dare, Forehead Guess, Bomb Pass,
Emoji Decode, Just One Clue, Who Am I? Duel.

Partner: Know Me?, Would You Rather, Truth or Dare, Maybe Faking?,
Who Am I? Duel, Secret Missions, Deep Talk, Two Truths & a Lie, Emoji Decode.

Coming soon: Code Duo, Draw Chain, Werewolf Night.

## Tech

No build step. Vanilla HTML/CSS/JS, installable PWA.
Separate-phones sync runs on Firebase Firestore (REST polling,
anonymous auth, secrets in per-player private docs only the owner
can read). Setup for your own copy: `SETUP_FIREBASE.md`.

- `js/app.js` — ui and screens
- `js/games.js` — game list and round engine
- `js/content.js` — all prompts, decks and packs (EN + চলিত বাংলা)
- `js/i18n.js` — ui strings
- `js/transport.js` — demo sync + Firestore REST adapter
- `js/firebase-config.js` — Firebase web config

Tests: `node tests/run.mjs`
