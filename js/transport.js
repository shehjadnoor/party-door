// room sync. demo = tabs on one device. firebase = real separate phones.
import { FIREBASE_CONFIG } from "./firebase-config.js";

export const IS_LIVE = !!FIREBASE_CONFIG;

// what every phone in the room may see. secret words, locked answers
// and votes stay out until the round result reveals them.
export function publicSession(session) {
  const copy = JSON.parse(JSON.stringify(session));
  delete copy.hostUid;
  for (const p of copy.players || []) delete p.uid;
  const d = copy.data;
  if (!d) return copy;
  delete d.secrets;
  delete d.mySecret;
  delete d.used;
  delete d.fakerId;
  delete d.truth;
  delete d.item;
  delete d.word;
  delete d.cards;
  delete d.lieIndex;
  delete d.cancelled;
  if (d.config) delete d.config.customWords;
  // lie & vote: the question is public, the real answer is not
  if (d.prompt && d.prompt.q && d.prompt.a) d.prompt = { q: d.prompt.q };
  // locked answers: show that someone locked, never what they wrote.
  // faking clues are the exception, they are read out loud anyway.
  if (d.submissions && copy.gameId !== "faking" && copy.gameId !== "maybe") {
    d.submissions = Object.fromEntries(Object.keys(d.submissions).map((id) => [id, true]));
  }
  if (d.votes && d.phase !== "roundEnd") {
    d.votes = Object.fromEntries(Object.keys(d.votes).map((id) => [id, true]));
  }
  // vote options stay anonymous: text only, no author, no real flag
  if (d.options) d.options = d.options.map((o) => ({ text: o.text }));
  return copy;
}

class DemoTransport {
  constructor() {
    this.kind = "demo";
    this.channel = null;
    this.code = "";
  }

  key(code) { return "pd_room_" + code; }

  read(code) {
    try {
      const raw = localStorage.getItem(this.key(code));
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  write(session) {
    try { localStorage.setItem(this.key(session.code), JSON.stringify(session)); } catch {}
  }

  listen(code, onState, onAction, myPlayerId) {
    this.code = code;
    if (this.channel) this.channel.close();
    this.channel = new BroadcastChannel("pd_" + code);
    this.channel.onmessage = (event) => {
      const msg = event.data || {};
      if (msg.kind === "state" && onState) {
        const session = msg.session;
        // hand each tab only its own secret
        const mine = msg.secrets && myPlayerId ? msg.secrets[myPlayerId] : null;
        if (mine) {
          session.data = session.data || {};
          session.data.mySecret = mine;
          session.data.secrets = { [myPlayerId]: mine };
        }
        onState(session);
      }
      if (msg.kind === "action" && onAction) onAction(msg.action);
    };
  }

  async create(session) {
    this.write(session);
    return session;
  }

  async fetchRoom(code) {
    return this.read(code);
  }

  publish(session) {
    // full copy stays on this device so the host tab can recover;
    // other tabs only receive the public state plus their own secret
    this.write(session);
    if (this.channel) {
      this.channel.postMessage({
        kind: "state",
        session: publicSession(session),
        secrets: (session.data && session.data.secrets) || {},
      });
    }
  }

  // demo tabs share local storage, the full room is already there
  async handOver() {}
  async fetchHandover() { return null; }

  sendAction(action) {
    if (!this.channel && this.code) {
      this.channel = new BroadcastChannel("pd_" + this.code);
    }
    if (this.channel) this.channel.postMessage({ kind: "action", action });
  }

  close() {
    if (this.channel) this.channel.close();
    this.channel = null;
  }
}

// firestore rest polling, no sdk. host writes public state,
// secrets go to private docs only the owner can read (see rules).
class FirebaseTransport {
  constructor(config) {
    this.kind = "firebase";
    this.config = config;
    this.code = "";
    this.timer = null;
    this.uid = "";
    this.token = "";
    this.lastSecrets = "";
  }

  base() {
    return "https://firestore.googleapis.com/v1/projects/" + this.config.projectId +
      "/databases/(default)/documents";
  }

  async auth() {
    if (this.token) return;
    const saved = JSON.parse(localStorage.getItem("pd_fb_auth") || "null");
    if (saved && saved.expiresAt > Date.now()) {
      this.uid = saved.uid;
      this.token = saved.token;
      return;
    }
    const res = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + this.config.apiKey,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.localId || !data.idToken) {
      throw new Error("anonymous sign-in failed, check the firebase setup");
    }
    this.uid = data.localId;
    this.token = data.idToken;
    localStorage.setItem("pd_fb_auth", JSON.stringify({
      uid: this.uid, token: this.token, expiresAt: Date.now() + 50 * 60 * 1000,
    }));
  }

  headers() {
    return { "Content-Type": "application/json", Authorization: "Bearer " + this.token };
  }

  fields(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string") out[k] = { stringValue: v };
      else if (typeof v === "number") out[k] = { integerValue: String(Math.round(v)) };
      else if (typeof v === "boolean") out[k] = { booleanValue: v };
    }
    return out;
  }

  unfields(fields) {
    const out = {};
    for (const [k, v] of Object.entries(fields || {})) {
      out[k] = v.stringValue ?? (v.integerValue ? Number(v.integerValue) : v.booleanValue);
    }
    return out;
  }

  async put(path, obj) {
    await this.auth();
    const res = await fetch(this.base() + "/" + path, {
      method: "PATCH", headers: this.headers(),
      body: JSON.stringify({ fields: this.fields(obj) }),
    });
    if (!res.ok) console.error("partydoor sync write failed", path, res.status);
    return res;
  }

  async get(path) {
    await this.auth();
    const res = await fetch(this.base() + "/" + path, { headers: this.headers() });
    if (!res.ok) return null;
    const data = await res.json();
    return this.unfields(data.fields);
  }

  async create(session) {
    await this.auth();
    session.hostUid = this.uid;
    await this.publish(session);
    return session;
  }

  async fetchRoom(code) {
    const doc = await this.get("rooms/" + code);
    if (!doc || !doc.stateJson) return null;
    return JSON.parse(doc.stateJson);
  }

  async publish(session) {
    await this.auth();
    // private secrets first, so a phone never sees a new round
    // before its own secret has landed
    const secrets = (session.data && session.data.secrets) || {};
    const stamp = JSON.stringify(secrets);
    if (stamp !== this.lastSecrets) {
      this.lastSecrets = stamp;
      for (const p of session.players) {
        if (!p.uid) continue;
        if (secrets[p.id]) {
          await this.put("rooms/" + session.code + "/private/" + p.id, {
            secretJson: JSON.stringify(secrets[p.id]),
            ownerUid: p.uid,
          });
        } else {
          // no secret this round, clear the stale one
          fetch(this.base() + "/rooms/" + session.code + "/private/" + p.id, {
            method: "DELETE", headers: this.headers(),
          }).catch(() => {});
        }
      }
    }
    const pub = publicSession(session);
    await this.put("rooms/" + session.code, {
      stateJson: JSON.stringify(pub),
      hostUid: session.hostUid || this.uid,
      expiresAt: session.expiresAt,
      updatedAt: Date.now(),
    });
  }

  // old host leaves the full room copy for the next host only
  async handOver(session, nextHost) {
    if (!nextHost || !nextHost.uid) return;
    await this.auth();
    const copy = JSON.parse(JSON.stringify(session));
    copy.feed = (copy.feed || []).slice(-10);
    await this.put("rooms/" + session.code + "/handover/" + nextHost.uid, {
      stateJson: JSON.stringify(copy),
      ownerUid: nextHost.uid,
    });
  }

  async fetchHandover(code) {
    await this.auth();
    const doc = await this.get("rooms/" + code + "/handover/" + this.uid);
    if (!doc || !doc.stateJson) return null;
    // one pickup only, so the takeover right cannot be reused later
    fetch(this.base() + "/rooms/" + code + "/handover/" + this.uid, {
      method: "DELETE", headers: this.headers(),
    }).catch(() => {});
    try { return JSON.parse(doc.stateJson); } catch { return null; }
  }

  async sendAction(action) {
    await this.auth();
    action.fromUid = this.uid;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    await this.put("rooms/" + this.code + "/actions/" + id, {
      actionJson: JSON.stringify(action),
      fromUid: this.uid,
      at: Date.now(),
    });
  }

  listen(code, onState, onAction, myPlayerId) {
    this.code = code;
    if (this.timer) clearInterval(this.timer);
    const seenActions = new Set();
    const tick = async () => {
      try {
        const room = await this.fetchRoom(code);
        if (room && onState) {
          if (myPlayerId) {
            const priv = await this.get("rooms/" + code + "/private/" + myPlayerId);
            if (priv && priv.secretJson) {
              room.data = room.data || {};
              room.data.mySecret = JSON.parse(priv.secretJson);
            }
          }
          onState(room);
        }
        if (onAction) {
          await this.auth();
          const res = await fetch(this.base() + "/rooms/" + code + "/actions?pageSize=50", { headers: this.headers() });
          if (res.ok) {
            const data = await res.json();
            for (const doc of data.documents || []) {
              const name = doc.name.split("/").pop();
              if (seenActions.has(name)) continue;
              seenActions.add(name);
              const fields = this.unfields(doc.fields);
              if (fields.actionJson) onAction(JSON.parse(fields.actionJson));
              fetch(this.base() + "/rooms/" + code + "/actions/" + name, {
                method: "DELETE", headers: this.headers(),
              }).catch(() => {});
            }
          }
        }
      } catch (err) {
        console.error("partydoor sync tick failed", err);
      }
    };
    tick();
    this.timer = setInterval(tick, 1500);
  }

  close() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export function makeTransport() {
  return FIREBASE_CONFIG ? new FirebaseTransport(FIREBASE_CONFIG) : new DemoTransport();
}
