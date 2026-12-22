// small pure helpers, shared by app and tests

export function makeRoomCode(rand = Math.random) {
  let code = "";
  for (let i = 0; i < 6; i++) code += Math.floor(rand() * 10);
  return code;
}

export function formatCode(code) {
  const c = String(code || "").replace(/\D/g, "").slice(0, 6);
  return c.length > 3 ? c.slice(0, 3) + " " + c.slice(3) : c;
}

export function isValidCode(code) {
  return /^\d{6}$/.test(String(code || "").replace(/\s/g, ""));
}

export function cleanName(name) {
  return String(name || "").trim().replace(/\s+/g, " ").slice(0, 18);
}

// same name twice gets a number, so votes stay clear.
// the number still has to fit inside the 18 char cap
export function uniqueName(name, players) {
  const base = cleanName(name) || "Player";
  const taken = new Set(players.map((p) => String(p.name || "").toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 99; i++) {
    const suffix = " " + i;
    const next = base.slice(0, 18 - suffix.length).trimEnd() + suffix;
    if (!taken.has(next.toLowerCase())) return next;
  }
  return base.slice(0, 18);
}

// plain number or fallback, so crafted state cannot smuggle
// markup into a numeric slot on screen
export function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// coerce every numeric field the ui prints, in place
export function sanitizeSessionNumbers(session) {
  if (!session || typeof session !== "object") return session;
  session.maxPlayers = num(session.maxPlayers, 8);
  session.round = num(session.round, 0);
  session.totalRounds = num(session.totalRounds, 3);
  session.streak = num(session.streak, 0);
  session.expiresAt = num(session.expiresAt, 0);
  session.createdAt = num(session.createdAt, 0);
  if (session.compat) {
    session.compat.matches = num(session.compat.matches, 0);
    session.compat.total = num(session.compat.total, 0);
  }
  for (const p of session.players || []) p.score = num(p.score, 0);
  const d = session.data;
  if (d && typeof d === "object") {
    if ("correctCount" in d) d.correctCount = num(d.correctCount, 0);
    if ("cancelledCount" in d) d.cancelledCount = num(d.cancelledCount, 0);
    if ("endsAt" in d) d.endsAt = num(d.endsAt, 0);
    if (d.result && typeof d.result === "object") {
      if ("correctCount" in d.result) d.result.correctCount = num(d.result.correctCount, 0);
      if ("questions" in d.result) d.result.questions = num(d.result.questions, 0);
    }
  }
  return session;
}

// custom word list: trimmed, deduped, no empties
export function parseCustomWords(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || "").split(",")) {
    const word = raw.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!word) continue;
    const key = normalize(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= 40) break;
  }
  return out;
}

// a guest action only counts when the uid inside the action,
// the uid on the action doc itself, and the player's uid all
// match. a missing uid is a reject, never a free pass
export function checkActionSender(action, players) {
  if (!action || !action.fromUid || !action.docFromUid) return false;
  if (action.fromUid !== action.docFromUid) return false;
  if (action.type === "join") {
    return !!(action.player && action.player.uid && action.player.uid === action.fromUid);
  }
  const sender = (players || []).find((p) => p.id === action.playerId);
  return !!(sender && sender.uid && sender.uid === action.fromUid);
}

export function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export function normalize(text) {
  return String(text || "")
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .toLowerCase()
    .trim()
    // punctuation plus the bangla danda
    .replace(/[.,!?;:'"()\-_/।॥]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// loose match for guesses, so "the cha stall" still counts,
// but a tiny fragment like "a" or "cha" never wins by itself
export function guessMatches(guess, answers) {
  const g = normalize(guess);
  if (!g) return false;
  const guessWords = g.split(" ").length;
  return answers.some((a) => {
    const n = normalize(a);
    if (!n) return false;
    if (g === n) return true;
    // no packing a long list of guesses around the answer:
    // the answer has to be most of what was typed
    if (guessWords > n.split(" ").length + 2) return false;
    // answer sitting inside a slightly longer guess, as whole words
    if ((" " + g + " ").includes(" " + n + " ")) return true;
    // close attempt at a longer answer, spelling slips allowed
    if (n.length >= 4 && g.length >= Math.ceil(n.length * 0.6) && n.includes(g)) return true;
    return false;
  });
}

export function shuffle(list, rand = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pick(list, rand = Math.random) {
  return list[Math.floor(rand() * list.length)];
}

// just one clue: duplicate clues cancel out
export function survivingClues(clues) {
  const counts = {};
  for (const c of clues) {
    const key = normalize(c.text);
    counts[key] = (counts[key] || 0) + 1;
  }
  return clues.filter((c) => counts[normalize(c.text)] === 1);
}

export function tallyVotes(votes) {
  const tally = {};
  for (const target of Object.values(votes || {})) {
    tally[target] = (tally[target] || 0) + 1;
  }
  return tally;
}

export function topVoted(votes) {
  const tally = tallyVotes(votes);
  let bestCount = 0;
  for (const count of Object.values(tally)) bestCount = Math.max(bestCount, count);
  // every tied top id, so ties can share the win
  const winners = bestCount
    ? Object.keys(tally).filter((id) => tally[id] === bestCount)
    : [];
  return { id: winners[0] || null, winners, count: bestCount, tally };
}

export function compatibility(matches, total) {
  const t = num(total, 0);
  if (!t) return 0;
  return Math.round((num(matches, 0) / t) * 100);
}

export function roomExpired(session, now = Date.now()) {
  return !session || !session.expiresAt || now > session.expiresAt;
}

export function seededIndex(seedText, length) {
  let hash = 0;
  for (const ch of String(seedText)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return length ? hash % length : 0;
}

export function addScore(players, playerId, points) {
  const player = players.find((p) => p.id === playerId);
  if (player) player.score = num(player.score, 0) + num(points, 0);
  return player;
}

export function sortedPlayers(players) {
  return [...players].sort((a, b) => num(b.score, 0) - num(a.score, 0));
}

// now playing: sum fresh presence docs, stale ones ignored.
// each doc is one room reported by its host, n = players in it
export function freshPresenceCount(docs, now = Date.now()) {
  let total = 0;
  for (const d of docs || []) {
    const at = num(d && d.at);
    const n = Math.round(num(d && d.n));
    if (at > now - 100000 && at < now + 60000 && n >= 1 && n <= 12) total += n;
  }
  return total;
}

export function formatCount(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Math.max(0, Math.round(Number(value))).toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
}

// saved session on this phone, so a refresh or tab kill
// lands back in the same room as the same player.
// shape only here; the room itself is checked live
export function parseSavedSession(raw) {
  let saved = null;
  try { saved = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return null; }
  if (!saved || typeof saved !== "object") return null;
  const code = String(saved.code || "").replace(/\D/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  if (!saved.playerId || typeof saved.playerId !== "string") return null;
  return {
    code,
    playerId: saved.playerId.slice(0, 64),
    name: cleanName(saved.name),
    avatar: typeof saved.avatar === "string" ? saved.avatar.slice(0, 10000) : "",
    isHost: !!saved.isHost,
    uid: typeof saved.uid === "string" ? saved.uid.slice(0, 128) : "",
    savedAt: num(saved.savedAt, 0),
  };
}

// who are we still waiting on, by name, for waiting screens
export function pendingPlayers(players, map, exceptId = "") {
  return (players || []).filter((p) => p.id !== exceptId && (!map || map[p.id] === undefined));
}

// would-you-rather reveal split, always adds up to 100
export function pickSplit(submissions) {
  const picks = Object.values(submissions || {});
  const a = picks.filter((v) => v === "a").length;
  const b = picks.filter((v) => v === "b").length;
  const total = a + b;
  if (!total) return { a: 0, b: 0, aPct: 0, bPct: 0 };
  const aPct = Math.round((a / total) * 100);
  return { a, b, aPct, bPct: 100 - aPct };
}

// ---- v11: avatars, chat, reactions, share text ----

// old emoji avatars keep working forever, saved seats and
// old rooms still carry them
export const LEGACY_AVATARS = ["🦊", "🐼", "🦁", "🐸", "🦉", "🐯", "🐰", "🦄", "🐙", "🦋", "🐢", "🦩"];

// poster faces, one flat style. the ui draws these as svg,
// the id is all that ever travels in room state
// bg / skin / hair / acc / expr are small codes the ui maps
export const POSTER_AVATARS = [
  { id: "av:arif", bg: "marigold", skin: "#b5713f", hair: "cap", hairColor: "#101e6e", acc: "none", expr: "grin" },
  { id: "av:mim", bg: "coral", skin: "#c98a54", hair: "bun", hairColor: "#2b1608", acc: "earring", expr: "smile" },
  { id: "av:rakib", bg: "paper", skin: "#8a5527", hair: "spikes", hairColor: "#141414", acc: "glasses", expr: "wink" },
  { id: "av:sadia", bg: "teal", skin: "#d99e63", hair: "long", hairColor: "#3a1d0a", acc: "none", expr: "smile" },
  { id: "av:tanvir", bg: "plum", skin: "#a5662f", hair: "mohawk", hairColor: "#ff5a4e", acc: "none", expr: "wow" },
  { id: "av:nusrat", bg: "marigold", skin: "#e0aa6e", hair: "hijab", hairColor: "#1d3fe0", acc: "none", expr: "grin" },
  { id: "av:shakib", bg: "coral", skin: "#7c4a21", hair: "flat", hairColor: "#101010", acc: "sunglasses", expr: "smirk" },
  { id: "av:priya", bg: "paper", skin: "#c98a54", hair: "ponytail", hairColor: "#141414", acc: "earring", expr: "wink" },
  { id: "av:farhan", bg: "teal", skin: "#b5713f", hair: "curly", hairColor: "#241105", acc: "headphones", expr: "grin" },
  { id: "av:ruma", bg: "plum", skin: "#d99e63", hair: "bob", hairColor: "#5b2a12", acc: "glasses", expr: "smile" },
  { id: "av:imran", bg: "marigold", skin: "#96602f", hair: "bald", hairColor: "#141414", acc: "beard", expr: "smile" },
  { id: "av:tania", bg: "coral", skin: "#e8b57c", hair: "long", hairColor: "#141414", acc: "star", expr: "wow" },
  { id: "av:hero", bg: "cobalt", skin: "#c98a54", hair: "mask", hairColor: "#ff5a4e", acc: "none", expr: "grin" },
  { id: "av:cat", bg: "paper", skin: "#f2c184", hair: "catears", hairColor: "#101e6e", acc: "none", expr: "wink" },
  { id: "av:bunny", bg: "marigold", skin: "#e0aa6e", hair: "bunnyears", hairColor: "#fff7e8", acc: "none", expr: "smile" },
  { id: "av:panda", bg: "teal", skin: "#fff7e8", hair: "pandaears", hairColor: "#141414", acc: "none", expr: "grin" },
  { id: "av:pirate", bg: "coral", skin: "#a5662f", hair: "bandana", hairColor: "#101e6e", acc: "eyepatch", expr: "smirk" },
  { id: "av:robot", bg: "plum", skin: "#c9d2ff", hair: "antenna", hairColor: "#ffc531", acc: "none", expr: "smile" },
  { id: "av:alien", bg: "teal", skin: "#8fe3b0", hair: "antenna", hairColor: "#101e6e", acc: "none", expr: "wow" },
  { id: "av:grandpa", bg: "coral", skin: "#c98a54", hair: "bald", hairColor: "#e8e8e8", acc: "beardGrey", expr: "smile" },
  { id: "av:grandma", bg: "marigold", skin: "#d99e63", hair: "bun", hairColor: "#e8e8e8", acc: "glasses", expr: "grin" },
  { id: "av:cricketer", bg: "teal", skin: "#8a5527", hair: "cap", hairColor: "#0a7a42", acc: "none", expr: "grin" },
  { id: "av:chef", bg: "paper", skin: "#b5713f", hair: "chefhat", hairColor: "#fff7e8", acc: "none", expr: "smile" },
  { id: "av:rockstar", bg: "coral", skin: "#96602f", hair: "spikes", hairColor: "#ffc531", acc: "sunglasses", expr: "wow" },
  { id: "av:bookworm", bg: "cobalt", skin: "#e8b57c", hair: "bob", hairColor: "#2b1608", acc: "glasses", expr: "wink" },
  { id: "av:cha", bg: "marigold", skin: "#c98a54", hair: "flat", hairColor: "#141414", acc: "cha", expr: "smile" },
];

export function posterAvatar(id) {
  return POSTER_AVATARS.find((a) => a.id === id) || null;
}

// own photo: a tiny jpeg data url only. the cap keeps a
// 12 player room well under the 200k state limit the
// firestore rules enforce (12 x 10k = 120k worst case)
export const PHOTO_AVATAR_MAX = 10000;
const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
export function isPhotoAvatar(value) {
  return typeof value === "string" && value.length <= PHOTO_AVATAR_MAX && PHOTO_RE.test(value);
}

export function isAvatarValue(value) {
  return !!posterAvatar(value) || LEGACY_AVATARS.includes(value) || isPhotoAvatar(value);
}

// anything else (crafted markup, huge blobs, other image
// types) falls back to a safe poster face
export function cleanAvatar(value, fallback = "av:arif") {
  return isAvatarValue(value) ? value : fallback;
}

// six quick reactions, positive only
export const REACTIONS = ["🔥", "😂", "❤️", "👏", "😱", "🎉"];

// room chat limits, enforced on the host
export const CHAT_MAX_MSGS = 60;
export const CHAT_MAX_CHARS = 240;
export const CHAT_RATE_MS = 1500;
export const QUICK_PHRASES = ["qpHurry", "qpNice", "qpLiar", "qpHaha", "qpWait", "qpAgain", "qpLove", "qpOops"];

export function cleanChatText(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, CHAT_MAX_CHARS);
}

// one chat message, rebuilt from known fields only so a
// crafted room state cannot smuggle markup into the panel
export function cleanChatMsg(msg) {
  if (!msg || typeof msg !== "object") return null;
  const text = cleanChatText(msg.text);
  const phrase = QUICK_PHRASES.includes(msg.phrase) ? msg.phrase : "";
  if (!text && !phrase) return null;
  return {
    id: String(msg.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40),
    pid: String(msg.pid || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40),
    name: cleanName(msg.name) || "?",
    text, phrase,
    at: num(msg.at, 0),
  };
}

export function cleanChatList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(cleanChatMsg).filter(Boolean).slice(-CHAT_MAX_MSGS);
}

// share text for results. plain words, messenger friendly,
// a title for everyone, not just the winner
export function buildShareText(lang, { game = "", rows = [], compat = null, url = "" } = {}) {
  const bn = lang === "bn";
  const lines = [];
  lines.push(bn ? "🚪 PartyDoor — " + game + " রেজাল্ট" : "🚪 PartyDoor — " + game + " results");
  rows.forEach((row, i) => {
    const medal = ["🥇", "🥈", "🥉"][i] || (i + 1) + ".";
    lines.push(medal + " " + row.name + " — " + num(row.score) + (bn ? " পয়েন্ট" : " pts") +
      (row.title ? " · " + row.title : ""));
  });
  if (compat !== null && compat !== undefined) {
    lines.push((bn ? "💞 মিল কতটা: " : "💞 Compatibility: ") + num(compat) + "%");
  }
  lines.push(bn ? "এক কোডেই সব পার্টি গেম, কোনো সাইনআপ না।" : "One code. Every party game. No signup.");
  if (url) lines.push(url);
  return lines.join("\n");
}
