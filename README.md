<p align="center"><img src="assets/logo.svg" width="120" alt="PartyDoor logo"></p>

# PartyDoor

One code. Every party game.

**Play live: https://shehjadnoor.github.io/party-door/**

18 party games for friends, cousins and couples, plus a solo shelf
for when you are alone. Host makes a room,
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
Emoji Decode, Just One Clue, Who Am I? Duel, Red or Green Flag?

Partner: Know Me?, Would You Rather, Truth or Dare, Maybe Faking?,
Who Am I? Duel, Secret Missions, Deep Talk, Two Truths & a Lie, Emoji Decode,
Red or Green Flag?, Mind Match.

Seasonal বছর শেষ / New Year pack toggles into Would You Rather,
Truth or Dare, Caption Clash and Most Likely To.

Solo (একা খেলো, no room needed): Daily Groups, Daily Riddle and
Daily Quiz 10 — same puzzle for everyone each day, streak with a
free weekly freeze, share card — plus Would You Rather, Higher-Lower,
Block Yard, Snake, Merge, Memory Match, Impostor vs Bots (you +
5 bots, one faking), Daily Word (Bangla letter tiles) and your
own custom riddles/quiz. Global + Bangladesh content,
EN + চলিত বাংলা.

## Room extras

- Room chat (separate phones) with quick phrases, host can switch it off.
  One phone gets reactions only — just talk.
- 6 quick reactions that float up on everyone's screen.
- Poster-face avatars, or your own photo (camera/gallery, cropped on
  your phone, tiny thumbnail, room-only, gone with the room).
- Host controls: kick, lock room, pause, skip round, transfer host.
- Timer controls per game (discuss / answer / forehead / bomb fuse).
- Results recap with a title for everyone, share text + PNG card,
  one-tap rematch, vote again or change game in the same room.
- No repeats: used prompts stay used across rematches and across
  sessions on the host phone, until a pool is fully played.
- A ? help button on every game (shelf, setup and in-game) with
  goal, steps, controls, points and an example, in Bangla + English.
  Opening it pauses the clock for the host / one phone.
- Make it yours: Quick / Classic / Chaos presets, difficulty,
  points on/off, pass limits, max players and your own prompts,
  saved per game. Solo games have their own tweaks too.
- Truth or Dare picks the player with a spinning bottle, synced
  on every phone. Skip is always free.
- Family / Friends / Partner decks are hard-separated by path.
- Daily Question for Two: pair up with a 6-digit code, answer
  whenever, answers stay private until both lock, then reveal
  together. Pair streak for back-to-back days, no same-time room.
- Custom pack codes: share your own prompts as a 6-digit pack
  code (30 days), friends load them straight into setup.
- Sound test button in setup (♪ Test) + one toggle for sound
  and vibration.
- Final-round comeback: announced before the last round, the
  player alone in last place gets double points in it. Host
  can turn it off in setup.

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

Tests: `node tests/run.mjs` and `node tests/solo.mjs`
