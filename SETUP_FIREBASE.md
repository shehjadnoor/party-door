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
- `stats/global` holds the visited / games-started counters.
  Anyone signed in can read it, but writes may only add exactly
  1 to one counter — nobody can set it to a fake number.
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
        && request.resource.data.hostUid == request.auth.uid
        && request.resource.data.stateJson is string
        && request.resource.data.stateJson.size() < 200000;
      allow update: if signedIn()
        && request.resource.data.stateJson is string
        && request.resource.data.stateJson.size() < 200000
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
          && request.resource.data.ownerUid is string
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
          && request.resource.data.ownerUid is string
          && request.resource.data.stateJson is string
          && request.resource.data.stateJson.size() < 200000;
        allow delete: if signedIn() && resource.data.ownerUid == request.auth.uid;
      }

    }

    match /stats/global {
      allow get: if signedIn();
      allow list: if false;
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['visited', 'played'])
        && request.resource.data.visited is int
        && request.resource.data.played is int
        && ((request.resource.data.visited == 1 && request.resource.data.played == 0)
          || (request.resource.data.visited == 0 && request.resource.data.played == 1));
      // exactly +1 on one counter, the other untouched
      allow update: if signedIn()
        && request.resource.data.keys().hasOnly(['visited', 'played'])
        && request.resource.data.visited is int
        && request.resource.data.played is int
        && ((request.resource.data.visited == resource.data.visited + 1
              && request.resource.data.played == resource.data.played)
          || (request.resource.data.played == resource.data.played + 1
              && request.resource.data.visited == resource.data.visited));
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

    match /rooms/{code} {
      match /actions/{actionId} {
        allow create: if signedIn()
          && request.resource.data.fromUid == request.auth.uid
          && request.resource.data.actionJson is string
          && request.resource.data.actionJson.size() < 20000;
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
