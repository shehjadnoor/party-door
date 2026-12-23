# PartyDoor live setup

Right now separate-phones mode is demo sync (tabs on one device).
These steps make it real across different phones. About 10 minutes.
Free Spark plan is enough.

## 1. Create the Firebase project

1. Go to https://console.firebase.google.com and sign in.
2. Click **Add project**, name it `party-door`, continue.
3. Google Analytics: turn it **off**, then **Create project**.

## 2. Turn on Firestore

1. Left menu: **Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Start in production mode**, pick the location closest to
   Bangladesh (asia-south1 Mumbai is a good pick), click **Enable**.

## 3. Turn on anonymous sign-in

Players never see a login. The app signs each phone in anonymously
so the security rules can tell phones apart.

1. Left menu: **Build → Authentication**.
2. Click **Get started**.
3. Open the **Sign-in method** tab.
4. Click **Anonymous**, turn **Enable** on, click **Save**.

## 4. Paste the security rules

1. Go back to **Firestore Database → Rules** tab.
2. Delete everything there and paste the rules at the bottom of this file.
3. Click **Publish**.

What the rules enforce:

- Only signed-in phones (anonymous counts) can touch rooms.
- Only the host phone can write the public room state.
- Secret words/missions live in `rooms/{code}/private/{playerId}`.
  The host can create them, but **only the owner phone can read its own**.
  The faker's phone never receives the word. Locked answers and votes
  are also stripped from the public state until the reveal.
- Players can only drop action documents into the room; only the host
  reads and deletes them. The host also checks each action really
  came from the player it claims to be.
- If the host leaves, they hand the full room copy to the next host
  through `rooms/{code}/handover/{uid}`, readable only by that
  player, and the rules let that player take over as host.
- Rooms cannot be listed, so codes cannot be harvested.
- `stats/global` holds the funnel counters: visited, played
  (games started), rooms (created), shares (share tapped),
  daily (Daily 3 finished). Counts only, no room codes, no
  names. Anyone signed in can read it, but writes may only add
  exactly 1 to one counter — nobody can set it to a fake number.
  Until the v24 rules below are pasted, visited/played keep
  counting and the three new counters are refused quietly;
  play is never blocked either way.
- `wyr/{itemId}` holds the would-you-rather vote split
  (`a` / `b`). Anyone signed in can read one item, writes
  may only add exactly 1 to one side — nobody can set a
  fake percentage. Until these rules are pasted, the app
  shows this-phone-only votes and says so.
- `daily/{date}` holds the Daily 3 score buckets
  (`b0`..`b4`, score ranges only, no names). Anyone signed
  in can read one day, writes may only add exactly 1 to one
  bucket. The app shows a percentile only after 20 real
  finishes that day. Until the v25 rules below are pasted,
  no percentile is shown at all — never a fake one.
- `pairs/{code}` is the async couples daily question. The
  public doc only holds names, who has locked an answer,
  a hash of each locked answer, and — once both are done —
  each person's own published reveal. The answer itself
  lives in `pairs/{code}/private/{uid}`, readable and
  writable only by its owner, so a partner cannot read it
  before both lock. Rules let each phone touch only its
  own slots (join, lock, reveal), a locked answer cannot
  be re-locked, and a reveal is only accepted after both
  locked. The app checks the reveal against the hash, so
  changing an answer after seeing the partner's is caught.
- `packs/{code}` holds a shared custom-prompt pack
  (prompts only, no names). Anyone signed in who knows
  the code can read it until it expires after 30 days;
  packs cannot be listed, edited, or read after expiry,
  and only the creator can delete one early.
- `presence/{uid}` is the now-playing heartbeat: the host writes
  how many players are in the room, never the room code. Only
  the owner can write or delete their own doc; readers count
  docs fresher than about 100 seconds, stale ones are ignored.

## 5. Register the web app and copy the config

1. Click the gear icon → **Project settings**.
2. Under **Your apps**, click the web icon `</>`.
3. Nickname: `party-door`. Do **not** tick Firebase Hosting.
4. Click **Register app**.
5. Copy the `firebaseConfig` values (`apiKey`, `authDomain`,
   `projectId`, `appId`).

## 6. Put the config in the code

Open `js/firebase-config.js` and replace the `null` with your config:

```js
export const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "party-door.firebaseapp.com",
  projectId: "party-door",
  appId: "1:...:web:...",
};
```

The badge in the app switches from "Demo sync" to "Live sync".
The apiKey is a public web identifier, safe to commit — the rules
above are what protect the data. Never share service-account keys.

## 7. Publish

1. Create a GitHub repo named `party-door`, push this folder.
2. Repo **Settings → Pages**: deploy from `main`, root folder.
3. Open the Pages URL on two phones, create a room on one,
   join with the 6-digit code on the other.

## Known limits of this design

- Sync is REST polling about every 1.5 seconds, so moves land with a
  small delay. Fine for party games, not for reflex games.
- The host phone runs the game. If the host closes the tab mid-game,
  the room pauses until they reopen it (same phone rejoins as host,
  full round restored from the host phone's own copy). If the host
  taps Leave, host duty passes to the next player with the full
  room copy handed over privately.
- Secret words, missions, locked answers and votes are kept out of
  the public room state. What a technical player could still see is
  the public feed and who has locked an answer, not the answer.
- The 6-digit code is the ticket: anyone who knows or guesses a live
  code can try to join the lobby. The app slows down wrong-code
  guessing on each phone, but codes are for friends, not strangers.
  This cannot be fully fixed in rules alone: a signed-in phone can
  still probe codes one by one (no listing, but single gets work),
  and can drop action documents into a room it knows. The app
  limits the damage: actions must carry a uid matching the action
  document and a real player, non-player actions are ignored, only
  a small page of actions is handled per tick, and creating a room
  retries with a fresh code when the write is refused (for example
  an expired room document owned by someone else). Treat codes as
  short-lived party tickets, not passwords.
- Host takeover writes the room document first, while the handover
  document still exists, and only then deletes the handover and
  rewrites the private secrets. Deleting the handover first would
  brick the room (the update rule needs it), which is what happened
  to room 493954 before this was fixed; that room cannot be
  recovered, make a new one.
- Rooms expire 2 hours after creation; the app checks expiry on join.
  Old room documents stay in Firestore until you delete them in the
  console (harmless, tiny).
- Pair and pack codes are tickets like room codes: anyone who
  knows or guesses a live 6-digit code can read that pair's
  names and revealed answers, or that pack's prompts. They
  cannot read a locked-but-unrevealed answer (private doc),
  cannot list codes, and cannot write into a pair they are
  not part of. Only share codes with the person they are for.
  A partner can inflate the pair streak or unpair at any
  time — the streak is between two people, not a leaderboard.
  Reveals are cleared when the next day's question opens.
  Pairs expire 90 days after the last activity, packs after
  30 days; expired docs stay in Firestore until deleted in
  the console, but the rules refuse to serve them.
- Reveal needs each phone to open the app once after both
  locked, because each phone publishes its own answer.
  That is the honest trade-off of keeping answers private:
  nobody else, not even the partner's phone, can publish
  your answer for you.
- Anonymous sign-in means anyone can create rooms, pairs
  and packs; rules cap sizes and expiry but cannot rate
  limit. If spam ever matters, that needs App Check or a
  backend, which this design deliberately avoids.

## v24 note (funnel counters + tighter room docs)

Paste the full rules below once. Changes from v23: `stats/global`
grows rooms/shares/daily funnel counters (still exactly +1 per
write, old doc migrates on first bump), and room/private/
handover/action docs now reject extra fields and wrong types
(`hasOnly` + int checks), so a tampered client cannot stash
unbounded extra data in a room doc. Before that paste the app
still plays fine: visited/played keep counting in the old shape,
the three new counters are refused quietly, and room writes
already match the tighter shape. Known limits that rules alone
cannot fix, unchanged: a signed-in phone can bump a counter
repeatedly (no rate limit without a backend), can probe 6-digit
codes one by one, can drop action docs into a room it knows
(host ignores non-players), and `presence` listing exposes
anonymous uids with a player count (needed for now-playing).

## v25 note (daily score buckets)

Paste the full rules below once. The only rules change from
v24 is the new `daily/{date}` block for Daily 3 score
buckets (exactly +1 on one bucket per write, same trust
model as `stats/global` and `wyr/{itemId}`). Before that
paste everything still plays: the daily end screen simply
shows no percentile. Red/Green Flag, Mind Match and the
New Year pack need no rules change; they travel in the
existing room state.

## Rules to paste

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null;
    }
    function roomData(code) {
      return get(/databases/$(database)/documents/rooms/$(code)).data;
    }

    match /rooms/{code} {
      // knowing the 6-digit code is the ticket; no listing
      allow get: if signedIn();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['stateJson', 'hostUid', 'expiresAt', 'updatedAt'])
        && request.resource.data.hostUid == request.auth.uid
        && request.resource.data.stateJson is string
        && request.resource.data.stateJson.size() < 200000
        && request.resource.data.expiresAt is int
        && request.resource.data.updatedAt is int;
      allow update: if signedIn()
        && request.resource.data.keys().hasOnly(['stateJson', 'hostUid', 'expiresAt', 'updatedAt'])
        && request.resource.data.stateJson is string
        && request.resource.data.stateJson.size() < 200000
        && request.resource.data.expiresAt is int
        && request.resource.data.updatedAt is int
        && (
          (resource.data.hostUid == request.auth.uid
            && request.resource.data.hostUid == resource.data.hostUid)
          // takeover: the old host left this phone a handover doc
          || (request.resource.data.hostUid == request.auth.uid
            && exists(/databases/$(database)/documents/rooms/$(code)/handover/$(request.auth.uid)))
        );
      allow delete: if signedIn() && resource.data.hostUid == request.auth.uid;

      match /private/{playerId} {
        // host deals the secret, only the owner can read it back
        allow get: if signedIn() && resource.data.ownerUid == request.auth.uid;
        allow list: if false;
        allow create, update: if signedIn()
          && roomData(code).hostUid == request.auth.uid
          && request.resource.data.keys().hasOnly(['secretJson', 'ownerUid'])
          && request.resource.data.ownerUid is string
          && request.resource.data.ownerUid.size() <= 128
          && request.resource.data.secretJson is string
          && request.resource.data.secretJson.size() < 10000;
        allow delete: if signedIn() && roomData(code).hostUid == request.auth.uid;
      }

      match /handover/{uid} {
        // old host leaves the full room copy for the next host only
        allow get: if signedIn() && resource.data.ownerUid == request.auth.uid;
        allow list: if false;
        allow create, update: if signedIn()
          && roomData(code).hostUid == request.auth.uid
          && request.resource.data.keys().hasOnly(['stateJson', 'ownerUid'])
          && request.resource.data.ownerUid is string
          && request.resource.data.ownerUid.size() <= 128
          && request.resource.data.stateJson is string
          && request.resource.data.stateJson.size() < 200000;
        allow delete: if signedIn() && resource.data.ownerUid == request.auth.uid;
      }

    }

    match /stats/global {
      // funnel counters, counts only. exactly +1 on one
      // counter per write, the rest untouched. a missing
      // field counts as 0, so the old visited/played doc
      // grows the new fields on their first bump
      allow get: if signedIn();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['visited', 'played', 'rooms', 'shares', 'daily'])
        && request.resource.data.get('visited', 0) is int
        && request.resource.data.get('played', 0) is int
        && request.resource.data.get('rooms', 0) is int
        && request.resource.data.get('shares', 0) is int
        && request.resource.data.get('daily', 0) is int
        && request.resource.data.get('visited', 0) >= 0
        && request.resource.data.get('played', 0) >= 0
        && request.resource.data.get('rooms', 0) >= 0
        && request.resource.data.get('shares', 0) >= 0
        && request.resource.data.get('daily', 0) >= 0
        && request.resource.data.get('visited', 0)
          + request.resource.data.get('played', 0)
          + request.resource.data.get('rooms', 0)
          + request.resource.data.get('shares', 0)
          + request.resource.data.get('daily', 0) == 1;
      allow update: if signedIn()
        && request.resource.data.keys().hasOnly(['visited', 'played', 'rooms', 'shares', 'daily'])
        && request.resource.data.get('visited', 0) is int
        && request.resource.data.get('played', 0) is int
        && request.resource.data.get('rooms', 0) is int
        && request.resource.data.get('shares', 0) is int
        && request.resource.data.get('daily', 0) is int
        && request.resource.data.get('visited', 0) >= resource.data.get('visited', 0)
        && request.resource.data.get('visited', 0) <= resource.data.get('visited', 0) + 1
        && request.resource.data.get('played', 0) >= resource.data.get('played', 0)
        && request.resource.data.get('played', 0) <= resource.data.get('played', 0) + 1
        && request.resource.data.get('rooms', 0) >= resource.data.get('rooms', 0)
        && request.resource.data.get('rooms', 0) <= resource.data.get('rooms', 0) + 1
        && request.resource.data.get('shares', 0) >= resource.data.get('shares', 0)
        && request.resource.data.get('shares', 0) <= resource.data.get('shares', 0) + 1
        && request.resource.data.get('daily', 0) >= resource.data.get('daily', 0)
        && request.resource.data.get('daily', 0) <= resource.data.get('daily', 0) + 1
        && (request.resource.data.get('visited', 0) - resource.data.get('visited', 0))
          + (request.resource.data.get('played', 0) - resource.data.get('played', 0))
          + (request.resource.data.get('rooms', 0) - resource.data.get('rooms', 0))
          + (request.resource.data.get('shares', 0) - resource.data.get('shares', 0))
          + (request.resource.data.get('daily', 0) - resource.data.get('daily', 0)) == 1;
      allow delete: if false;
    }

    match /wyr/{itemId} {
      // would-you-rather split, exactly +1 on one side
      allow get: if signedIn();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['a', 'b'])
        && request.resource.data.a is int
        && request.resource.data.b is int
        && ((request.resource.data.a == 1 && request.resource.data.b == 0)
          || (request.resource.data.a == 0 && request.resource.data.b == 1));
      allow update: if signedIn()
        && request.resource.data.keys().hasOnly(['a', 'b'])
        && request.resource.data.a is int
        && request.resource.data.b is int
        && request.resource.data.a >= 0
        && request.resource.data.b >= 0
        && ((request.resource.data.a == resource.data.a + 1
              && request.resource.data.b == resource.data.b)
          || (request.resource.data.b == resource.data.b + 1
              && request.resource.data.a == resource.data.a));
      allow delete: if false;
    }

match /daily/{day} {
      // daily 3 score buckets, exactly +1 on one bucket.
      // counts only, the date is the doc name
      allow get: if signedIn()
        && day.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}');
      allow list: if false;
      allow create: if signedIn()
        && day.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}')
        && request.resource.data.keys().hasOnly(['b0', 'b1', 'b2', 'b3', 'b4'])
        && request.resource.data.b0 is int
        && request.resource.data.b1 is int
        && request.resource.data.b2 is int
        && request.resource.data.b3 is int
        && request.resource.data.b4 is int
        && request.resource.data.b0 >= 0
        && request.resource.data.b1 >= 0
        && request.resource.data.b2 >= 0
        && request.resource.data.b3 >= 0
        && request.resource.data.b4 >= 0
        && request.resource.data.b0 + request.resource.data.b1
          + request.resource.data.b2 + request.resource.data.b3
          + request.resource.data.b4 == 1;
      allow update: if signedIn()
        && day.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}')
        && request.resource.data.keys().hasOnly(['b0', 'b1', 'b2', 'b3', 'b4'])
        && request.resource.data.b0 is int
        && request.resource.data.b1 is int
        && request.resource.data.b2 is int
        && request.resource.data.b3 is int
        && request.resource.data.b4 is int
        && request.resource.data.b0 >= resource.data.b0
        && request.resource.data.b0 <= resource.data.b0 + 1
        && request.resource.data.b1 >= resource.data.b1
        && request.resource.data.b1 <= resource.data.b1 + 1
        && request.resource.data.b2 >= resource.data.b2
        && request.resource.data.b2 <= resource.data.b2 + 1
        && request.resource.data.b3 >= resource.data.b3
        && request.resource.data.b3 <= resource.data.b3 + 1
        && request.resource.data.b4 >= resource.data.b4
        && request.resource.data.b4 <= resource.data.b4 + 1
        && (request.resource.data.b0 - resource.data.b0)
          + (request.resource.data.b1 - resource.data.b1)
          + (request.resource.data.b2 - resource.data.b2)
          + (request.resource.data.b3 - resource.data.b3)
          + (request.resource.data.b4 - resource.data.b4) == 1;
      allow delete: if false;
    }

    match /presence/{uid} {
      // now-playing heartbeat, no room code in here
      allow get, list: if signedIn();
      allow create, update: if signedIn()
        && uid == request.auth.uid
        && request.resource.data.keys().hasOnly(['n', 'at'])
        && request.resource.data.n is int
        && request.resource.data.n >= 1
        && request.resource.data.n <= 12
        && request.resource.data.at is int
        && request.resource.data.at > request.time.toMillis() - 120000
        && request.resource.data.at < request.time.toMillis() + 60000;
      allow delete: if signedIn() && uid == request.auth.uid;
    }

    match /pairs/{code} {
      // async couples daily. code is the ticket, no listing.
      // flat fields so each phone can only touch its own slots
      allow get: if signedIn()
        && resource.data.expiresAt > request.time.toMillis();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['aUid', 'bUid', 'aName', 'bName',
          'day', 'qid', 'aDone', 'bDone', 'aHash', 'bHash', 'aReveal', 'bReveal',
          'streak', 'lastDay', 'createdAt', 'updatedAt', 'expiresAt'])
        && request.resource.data.aUid == request.auth.uid
        && request.resource.data.bUid == ''
        && request.resource.data.aName is string
        && request.resource.data.aName.size() >= 1
        && request.resource.data.aName.size() <= 18
        && request.resource.data.bName == ''
        && request.resource.data.day is string
        && request.resource.data.day.size() == 10
        && request.resource.data.qid is int
        && request.resource.data.qid >= 0
        && request.resource.data.qid <= 10000
        && request.resource.data.aDone == false
        && request.resource.data.bDone == false
        && request.resource.data.aHash == ''
        && request.resource.data.bHash == ''
        && request.resource.data.aReveal == ''
        && request.resource.data.bReveal == ''
        && request.resource.data.streak == 0
        && request.resource.data.lastDay == ''
        && request.resource.data.expiresAt > request.time.toMillis()
        && request.resource.data.expiresAt < request.time.toMillis() + 8640000000;
      allow update: if signedIn()
        && request.resource.data.keys().hasOnly(['aUid', 'bUid', 'aName', 'bName',
          'day', 'qid', 'aDone', 'bDone', 'aHash', 'bHash', 'aReveal', 'bReveal',
          'streak', 'lastDay', 'createdAt', 'updatedAt', 'expiresAt'])
        && request.resource.data.expiresAt >= resource.data.expiresAt
        && request.resource.data.expiresAt < request.time.toMillis() + 8640000000
        && (
          // join: first joiner wins the empty seat
          (resource.data.bUid == ''
            && request.resource.data.bUid == request.auth.uid
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['bUid', 'bName', 'updatedAt', 'expiresAt'])
            && request.resource.data.bName is string
            && request.resource.data.bName.size() >= 1
            && request.resource.data.bName.size() <= 18)
          // lock an answer: own slot only, once per day.
          // the answer itself is in the private doc below
          || (resource.data.aUid == request.auth.uid
            && resource.data.aDone == false
            && request.resource.data.aDone == true
            && request.resource.data.aHash is string
            && request.resource.data.aHash.size() >= 8
            && request.resource.data.aHash.size() <= 80
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['aDone', 'aHash', 'updatedAt', 'expiresAt']))
          || (resource.data.bUid == request.auth.uid
            && resource.data.bDone == false
            && request.resource.data.bDone == true
            && request.resource.data.bHash is string
            && request.resource.data.bHash.size() >= 8
            && request.resource.data.bHash.size() <= 80
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['bDone', 'bHash', 'updatedAt', 'expiresAt']))
          // reveal: own slot only, only after both locked.
          // the second reveal may settle the streak, by at
          // most one, for this day only
          || (resource.data.aUid == request.auth.uid
            && resource.data.aDone == true
            && resource.data.bDone == true
            && resource.data.aReveal == ''
            && request.resource.data.aReveal is string
            && request.resource.data.aReveal.size() >= 2
            && request.resource.data.aReveal.size() <= 1200
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['aReveal', 'updatedAt', 'expiresAt', 'streak', 'lastDay'])
            && ((request.resource.data.streak == resource.data.streak
                  && request.resource.data.lastDay == resource.data.lastDay)
                || (resource.data.bReveal != ''
                  && request.resource.data.lastDay == resource.data.day
                  && resource.data.lastDay != resource.data.day
                  && request.resource.data.streak >= 1
                  && request.resource.data.streak <= resource.data.streak + 1)))
          || (resource.data.bUid == request.auth.uid
            && resource.data.aDone == true
            && resource.data.bDone == true
            && resource.data.bReveal == ''
            && request.resource.data.bReveal is string
            && request.resource.data.bReveal.size() >= 2
            && request.resource.data.bReveal.size() <= 1200
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['bReveal', 'updatedAt', 'expiresAt', 'streak', 'lastDay'])
            && ((request.resource.data.streak == resource.data.streak
                  && request.resource.data.lastDay == resource.data.lastDay)
                || (resource.data.aReveal != ''
                  && request.resource.data.lastDay == resource.data.day
                  && resource.data.lastDay != resource.data.day
                  && request.resource.data.streak >= 1
                  && request.resource.data.streak <= resource.data.streak + 1)))
          // streak settle: both revealed, nobody settled
          // it yet (both phones published at the same time)
          || ((resource.data.aUid == request.auth.uid
                || resource.data.bUid == request.auth.uid)
            && resource.data.aReveal != ''
            && resource.data.bReveal != ''
            && resource.data.lastDay != resource.data.day
            && request.resource.data.lastDay == resource.data.day
            && request.resource.data.streak >= 1
            && request.resource.data.streak <= resource.data.streak + 1
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['streak', 'lastDay', 'updatedAt', 'expiresAt']))
          // next day: either member opens a fresh question,
          // yesterday's locks and reveals are wiped
          || ((resource.data.aUid == request.auth.uid
                || resource.data.bUid == request.auth.uid)
            && request.resource.data.day > resource.data.day
            && request.resource.data.day.size() == 10
            && request.resource.data.qid is int
            && request.resource.data.qid >= 0
            && request.resource.data.qid <= 10000
            && request.resource.data.aDone == false
            && request.resource.data.bDone == false
            && request.resource.data.aHash == ''
            && request.resource.data.bHash == ''
            && request.resource.data.aReveal == ''
            && request.resource.data.bReveal == ''
            && request.resource.data.diff(resource.data).affectedKeys()
              .hasOnly(['day', 'qid', 'aDone', 'bDone', 'aHash', 'bHash',
                'aReveal', 'bReveal', 'updatedAt', 'expiresAt']))
        );
      // either person can unpair, which ends it for both
      allow delete: if signedIn()
        && (resource.data.aUid == request.auth.uid
          || resource.data.bUid == request.auth.uid);

      match /private/{uid} {
        // the locked answer. only its owner can read or
        // write it, and only while they are in this pair
        allow get, delete: if signedIn() && uid == request.auth.uid;
        allow list: if false;
        allow create, update: if signedIn()
          && uid == request.auth.uid
          && request.resource.data.keys().hasOnly(['ownerUid', 'answerJson', 'updatedAt'])
          && request.resource.data.ownerUid == request.auth.uid
          && request.resource.data.answerJson is string
          && request.resource.data.answerJson.size() < 1200
          && (get(/databases/$(database)/documents/pairs/$(code)).data.aUid == request.auth.uid
            || get(/databases/$(database)/documents/pairs/$(code)).data.bUid == request.auth.uid);
      }
    }

    match /packs/{code} {
      // shared custom prompts, no names in here. knowing
      // the code reads it until expiry, listing is off
      allow get: if signedIn()
        && resource.data.expiresAt > request.time.toMillis();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['packJson', 'gameId', 'ownerUid', 'createdAt', 'expiresAt'])
        && request.resource.data.ownerUid == request.auth.uid
        && request.resource.data.packJson is string
        && request.resource.data.packJson.size() >= 10
        && request.resource.data.packJson.size() <= 6000
        && request.resource.data.gameId is string
        && request.resource.data.gameId.size() <= 20
        && request.resource.data.createdAt is int
        && request.resource.data.createdAt > request.time.toMillis() - 600000
        && request.resource.data.createdAt < request.time.toMillis() + 600000
        && request.resource.data.expiresAt > request.time.toMillis()
        && request.resource.data.expiresAt < request.time.toMillis() + 2678400000;
      allow update: if false;
      allow delete: if signedIn() && resource.data.ownerUid == request.auth.uid;
    }

    match /rooms/{code} {
      match /actions/{actionId} {
        allow create: if signedIn()
          && request.resource.data.keys().hasOnly(['actionJson', 'fromUid', 'at'])
          && request.resource.data.fromUid == request.auth.uid
          && request.resource.data.actionJson is string
          && request.resource.data.actionJson.size() < 20000
          && request.resource.data.at is int;
        allow get, list, delete: if signedIn()
          && roomData(code).hostUid == request.auth.uid;
        allow update: if false;
      }
    }
  }
}
```

## v11 note (chat, photo avatars, host controls)

No rules change needed. Room chat, reactions and photo-avatar
thumbnails travel inside the existing room `stateJson` and action
docs. The app caps them to fit the rules above: chat keeps the
last 60 messages (240 chars each, rate-limited on the host),
photo avatars are max ~10k chars each (12 players worst case
stays well under the 200k `stateJson` cap), and only
`data:image/jpeg;base64` thumbnails are accepted.

## Wave 3 note (async couples + pack codes)

Paste the full rules above once. That single paste covers
wave 2 (`wyr/{itemId}`) and wave 3 (`pairs/{code}` with its
private answer docs, and `packs/{code}`) — no separate
pastes. Before that paste, the daily pair and pack sharing
run as clearly labelled demos on the same phone only: a
partner cannot join a demo pair from another phone, and a
demo pack code only loads on the phone that made it. After
the paste, both go live with the same 6-digit codes and no
other setup. Comeback points are in-app only, no rules
involved. A 4/8-player bracket was deliberately not built
in this wave: Who Am I? currently runs with every player
answering and Would You Rather is partner-only, so a clean
bracket needs active-pair gating through secrets, pass
screens, chat hints and leave handling — bolting it on
would risk the working duel. It stays a future wave.

## Wave 2 note (WYR everyone-votes)

Paste the full rules above again (the new `wyr/{itemId}` block
is the only change). Before that paste, Would You Rather shows
"on this phone only" votes — real local votes, never invented
percentages. After the paste, the same screen shows everyone's
real split. No other setup changes; solo games, the daily word,
bots and the league all stay on the phone.
