// room sync. demo = tabs on one device. firebase = real separate phones.
import { FIREBASE_CONFIG } from "./firebase-config.js?v=12";
import { REACTIONS, cleanAvatar, cleanChatList, freshPresenceCount, num, sanitizeSessionNumbers } from "./logic.js?v=12";

export const IS_LIVE = !!FIREBASE_CONFIG;

// what every phone in the room may see. secret words, locked answers
// and votes stay out until the round result reveals them.
export function publicSession(session) {
  const copy = sanitizeSessionNumbers(JSON.parse(JSON.stringify(session)));
  delete copy.hostUid;
  // rate-limit clocks and the no-repeat pools stay host-side.
  // chat is room-public by design, never in private docs
  delete copy.chatAt;
  delete copy.reactAt;
  delete copy.used;
  copy.chat = cleanChatList(copy.chat);
  copy.reactions = (Array.isArray(copy.reactions) ? copy.reactions : [])
    .filter((r) => r && REACTIONS.includes(r.icon))
    .map((r) => ({
      id: String(r.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40),
      pid: String(r.pid || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40),
      icon: r.icon, at: num(r.at, 0),
    })).slice(-24);
  if (copy.configPreview) { delete copy.configPreview.customWords; delete copy.configPreview.customPrompts; }
  for (const p of copy.players || []) {
    delete p.uid;
    // a crafted avatar never reaches another phone raw
    p.avatar = cleanAvatar(p.avatar);
  }
  const d = copy.data;
  if (!d) return copy;
  delete d.secrets;
  delete d.mySecret;
  delete d.used;
  delete d.fakerId;
  delete d.truth;
  // emoji guests need the emojis, never the answer behind them
  if (copy.gameId === "emoji" && d.item && d.item.e) d.item = { e: String(d.item.e) };
  else delete d.item;
  // the bomb clock stays on the host phone only
  delete d.explodeAt;
  delete d.word;
  delete d.cards;
  delete d.lieIndex;
  delete d.cancelled;
  if (d.config) { delete d.config.customWords; delete d.config.customPrompts; }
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

// only poll the private doc in phases that actually hold a
// secret for this phone. polling it in the lobby just earns
// a 403 in the console every tick
export function needsPrivate(room) {
  if (!room || room.phase !== "play" || !room.data) return false;
  const phase = room.data.phase;
  if (["secret", "clues", "discuss", "vote", "call"].includes(phase)) return true;
  // play phase holds secrets only in these games
  if (phase === "play") return ["secret", "forehead", "whoami"].includes(room.gameId);
  return false;
}

// host takeover order matters: the room doc must name the new
// host while the handover doc still exists (the rules check
// it), and private secrets can only be written after that.
// deleting the handover first bricks the room for good
export async function adoptHandover(transport, code, session, uid) {
  const full = await transport.fetchHandover(code);
  const adopted = full && full.hostId === session.hostId ? full : session;
  adopted.hostUid = uid;
  const res = await transport.publish(adopted, { roomFirst: true, skipPrivate: true });
  if (res && res.ok === false) return { ok: false, session: adopted };
  if (transport.deleteHandover) await transport.deleteHandover(code);
  // with the full copy, rewrite every private doc as the new
  // host. without it, leave the dealt secrets where they are
  transport.lastSecrets = full ? "" : JSON.stringify((adopted.data && adopted.data.secrets) || {});
  await transport.publish(adopted);
  return { ok: true, session: adopted };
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

  listen(code, onState, onAction, myPlayerId, onStatus) {
    this.code = code;
    if (onStatus) onStatus(true);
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
    return { ok: true };
  }

  async fetchRoom(code) {
    return this.read(code);
  }

  async fetchRoomStatus(code) {
    const room = this.read(code);
    return { status: room ? 200 : 404, room };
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
  async deleteHandover() {}

  sendAction(action) {
    if (!this.channel && this.code) {
      this.channel = new BroadcastChannel("pd_" + this.code);
    }
    if (this.channel) this.channel.postMessage({ kind: "action", action });
  }

  async fetchStats() { return null; }
  async bumpStat() {}
  async heartbeat() {}
  async clearPresence() {}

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
    this.refreshToken = "";
    this.expiresAt = 0;
    this.lastSecrets = "";
    this.privateMissUntil = 0;
    this.privateMissKey = "";
    this.privateMisses = 0;
  }

  base() {
    return "https://firestore.googleapis.com/v1/projects/" + this.config.projectId +
      "/databases/(default)/documents";
  }

  saveAuth() {
    try {
      localStorage.setItem("pd_fb_auth", JSON.stringify({
        uid: this.uid, token: this.token,
        refreshToken: this.refreshToken || "",
        expiresAt: this.expiresAt || 0,
      }));
    } catch {}
  }

  async auth() {
    if (this.token && this.expiresAt > Date.now() + 60000) return;
    if (!this.uid) {
      try {
        const saved = JSON.parse(localStorage.getItem("pd_fb_auth") || "null");
        if (saved && saved.uid) {
          this.uid = saved.uid;
          this.token = saved.token || "";
          this.refreshToken = saved.refreshToken || "";
          this.expiresAt = saved.expiresAt || 0;
          if (this.token && this.expiresAt > Date.now() + 60000) return;
        }
      } catch {}
    }
    // refresh keeps the same anonymous uid. without this the
    // token dies in an hour and the phone becomes a stranger
    // to its own seat in the room
    if (this.refreshToken) {
      try {
        const res = await fetch(
          "https://securetoken.googleapis.com/v1/token?key=" + this.config.apiKey,
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(this.refreshToken),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.id_token && data.user_id) {
          this.uid = data.user_id;
          this.token = data.id_token;
          this.refreshToken = data.refresh_token || this.refreshToken;
          this.expiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000;
          this.saveAuth();
          return;
        }
      } catch {}
      // refresh refused: fall through to a fresh sign-in.
      // the uid changes, and the app treats the old seat as
      // expired instead of letting a stranger claim it
      this.uid = ""; this.token = ""; this.refreshToken = ""; this.expiresAt = 0;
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
    this.refreshToken = data.refreshToken || "";
    this.expiresAt = Date.now() + (Number(data.expiresIn) || 3600) * 1000;
    this.saveAuth();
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

  // same read, but the status comes back too and nothing is
  // logged. a missing private doc is normal, not an error
  async getStatus(path) {
    await this.auth();
    const res = await fetch(this.base() + "/" + path, { headers: this.headers() });
    if (!res.ok) return { ok: false, status: res.status, doc: null };
    const data = await res.json().catch(() => ({}));
    return { ok: true, status: res.status, doc: this.unfields(data.fields) };
  }

  async create(session) {
    await this.auth();
    session.hostUid = this.uid;
    // caller checks ok: a taken or expired code can refuse
    // the write, and then a fresh code has to be tried
    return this.publish(session);
  }

  async fetchRoom(code) {
    const doc = await this.get("rooms/" + code);
    if (!doc || !doc.stateJson) return null;
    try { return sanitizeSessionNumbers(JSON.parse(doc.stateJson)); } catch { return null; }
  }

  // status too, so restore can tell "room gone" (404) apart
  // from "no internet right now" (network throw)
  async fetchRoomStatus(code) {
    const got = await this.getStatus("rooms/" + code);
    if (!got.ok || !got.doc || !got.doc.stateJson) return { status: got.status, room: null };
    try {
      return { status: got.status, room: sanitizeSessionNumbers(JSON.parse(got.doc.stateJson)) };
    } catch { return { status: got.status, room: null }; }
  }

  async publish(session, opts = {}) {
    await this.auth();
    const writeRoom = () => this.put("rooms/" + session.code, {
      stateJson: JSON.stringify(publicSession(session)),
      hostUid: session.hostUid || this.uid,
      expiresAt: session.expiresAt,
      updatedAt: Date.now(),
    });
    // takeover: room first, private docs only once the rules
    // see this phone as host. normal rounds do the opposite,
    // so a phone never sees a round before its secret lands
    let roomRes = null;
    if (opts.roomFirst) {
      roomRes = await writeRoom();
      if (!roomRes.ok) return roomRes;
    }
    if (!opts.skipPrivate) {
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
    }
    if (!opts.roomFirst) roomRes = await writeRoom();
    return roomRes;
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
    // do not delete here. the room update rule needs this doc
    // to still exist, so it goes only after that write lands
    try { return sanitizeSessionNumbers(JSON.parse(doc.stateJson)); } catch { return null; }
  }

  async deleteHandover(code) {
    await this.auth();
    await fetch(this.base() + "/rooms/" + code + "/handover/" + this.uid, {
      method: "DELETE", headers: this.headers(),
    }).catch(() => {});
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

  listen(code, onState, onAction, myPlayerId, onStatus) {
    this.code = code;
    if (onStatus) onStatus(true);
    if (this.timer) clearInterval(this.timer);
    const seenActions = new Set();
    const tick = async () => {
      try {
        const room = await this.fetchRoom(code);
        if (this.onStatus) this.onStatus(!!room);
        if (room && onState) {
          if (myPlayerId && needsPrivate(room)) {
            // back off quietly when there is no secret for us
            // yet, instead of a 403 every single tick
            const key = room.gameId + "-" + room.round + "-" + room.data.phase;
            if (key !== this.privateMissKey) {
              this.privateMissKey = key;
              this.privateMisses = 0;
              this.privateMissUntil = 0;
            }
            if (Date.now() >= this.privateMissUntil) {
              const got = await this.getStatus("rooms/" + code + "/private/" + myPlayerId);
              if (got.ok && got.doc && got.doc.secretJson) {
                this.privateMisses = 0;
                room.data = room.data || {};
                try { room.data.mySecret = JSON.parse(got.doc.secretJson); } catch {}
              } else {
                this.privateMisses += 1;
                const wait = Math.min(10000, 1500 * this.privateMisses);
                this.privateMissUntil = Date.now() + wait;
              }
            }
          }
          onState(room);
        }
        if (onAction) {
          await this.auth();
          // small page on purpose: a flood of action docs can
          // only ever move the game a few steps per tick
          const res = await fetch(this.base() + "/rooms/" + code + "/actions?pageSize=20", { headers: this.headers() });
          if (res.ok) {
            const data = await res.json();
            let handled = 0;
            for (const doc of data.documents || []) {
              if (handled >= 20) break;
              const name = doc.name.split("/").pop();
              if (seenActions.has(name)) continue;
              seenActions.add(name);
              handled += 1;
              const fields = this.unfields(doc.fields);
              if (fields.actionJson) {
                let action = null;
                try { action = JSON.parse(fields.actionJson); } catch {}
                if (action) {
                  // the doc field is the identity the rules
                  // checked. whatever the json claims, this wins
                  action.docFromUid = fields.fromUid || "";
                  onAction(action);
                }
              }
              fetch(this.base() + "/rooms/" + code + "/actions/" + name, {
                method: "DELETE", headers: this.headers(),
              }).catch(() => {});
            }
          }
        }
      } catch (err) {
        // offline or auth hiccup: the ui shows reconnecting,
        // the seat stays saved, polling keeps trying
        if (this.onStatus) this.onStatus(false);
      }
    };
    tick();
    this.timer = setInterval(tick, 1500);
  }

  // counters + presence. every call fails soft: until the new
  // rules are pasted these just return null and games never notice
  async fetchStats() {
    try {
      const doc = await this.getStatus("stats/global");
      const nowRes = await this.listPresence();
      if (!doc.ok && nowRes === null) return null;
      return {
        visited: doc.ok && doc.doc ? Number(doc.doc.visited) || 0 : null,
        played: doc.ok && doc.doc ? Number(doc.doc.played) || 0 : null,
        now: nowRes,
      };
    } catch { return null; }
  }

  async listPresence() {
    try {
      await this.auth();
      const res = await fetch(this.base() + "/presence?pageSize=100", { headers: this.headers() });
      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      const docs = (data.documents || []).map((d) => this.unfields(d.fields));
      return freshPresenceCount(docs);
    } catch { return null; }
  }

  // read, add one, write back guarded by the doc version so a
  // clash retries instead of overwriting someone else's count.
  // the rules only ever allow exactly +1 on one field
  async bumpStat(field) {
    try {
      await this.auth();
      for (let i = 0; i < 3; i++) {
        const res = await fetch(this.base() + "/stats/global", { headers: this.headers() });
        if (res.status === 404) {
          const first = { visited: 0, played: 0, [field]: 1 };
          const made = await fetch(this.base() + "/stats/global?currentDocument.exists=false", {
            method: "PATCH", headers: this.headers(),
            body: JSON.stringify({ fields: this.fields(first) }),
          });
          if (made.ok) return true;
          continue;
        }
        if (!res.ok) return false;
        const data = await res.json().catch(() => ({}));
        const cur = this.unfields(data.fields);
        const next = {
          visited: Number(cur.visited) || 0,
          played: Number(cur.played) || 0,
        };
        next[field] += 1;
        const url = this.base() + "/stats/global?currentDocument.updateTime=" +
          encodeURIComponent(data.updateTime || "");
        const put = await fetch(url, {
          method: "PATCH", headers: this.headers(),
          body: JSON.stringify({ fields: this.fields(next) }),
        });
        if (put.ok) return true;
      }
    } catch {}
    return false;
  }

  // one doc per room, written by the host, no room code in it.
  // readers only count docs fresher than ~100 seconds
  async heartbeat(players) {
    try {
      await this.auth();
      await this.put("presence/" + this.uid, {
        n: Math.max(1, Math.min(12, Math.round(players) || 1)),
        at: Date.now(),
      });
    } catch {}
  }

  async clearPresence() {
    try {
      await this.auth();
      await fetch(this.base() + "/presence/" + this.uid, {
        method: "DELETE", headers: this.headers(),
      });
    } catch {}
  }

  close() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export function makeTransport() {
  return FIREBASE_CONFIG ? new FirebaseTransport(FIREBASE_CONFIG) : new DemoTransport();
}
