// game list + round engine. host (or the one phone) runs this.
// content loads late (see app.js). the engine only needs
// it when a round starts, not to show the home screen
let CONTENT = null;
export function setContent(c) { CONTENT = c; }
export function contentReady() { return !!CONTENT; }
import {
  CHAT_MAX_MSGS, CHAT_RATE_MS, POSTER_AVATARS, QUICK_PHRASES, REACTIONS,
  addScore, cleanAvatar, cleanChatText, comebackTarget, guessMatches, isAvatarValue, normalize, num,
  parseCustomWords, pick, shuffle, sortedPlayers, survivingClues, topVoted, uniqueName,
} from "./logic.js?v=30";

export { POSTER_AVATARS, REACTIONS };

export const GAMES = [
  { id: "faking", icon: "🎭", mood: "bluff", paths: ["friends"], min: 3, max: 12, mins: 8, name: { en: "Who's Faking?", bn: "কে ফাঁকি দিচ্ছে?" }, how: "fakingHelp" },
  { id: "secret", icon: "🕵️", mood: "bluff", paths: ["friends", "partner"], min: 2, max: 12, mins: 15, name: { en: "Secret Missions", bn: "গোপন মিশন" }, how: "secretHelp" },
  { id: "lie", icon: "🤥", mood: "bluff", paths: ["friends"], min: 3, max: 12, mins: 8, name: { en: "Lie & Vote", bn: "মিথ্যা আর ভোট" }, how: "lieHelp" },
  { id: "twotruths", icon: "✌️", mood: "bluff", paths: ["friends", "partner"], min: 2, max: 12, mins: 8, name: { en: "Two Truths & a Lie", bn: "দুই সত্যি এক মিথ্যা" }, how: "twoHelp" },
  { id: "maybe", icon: "🃏", mood: "bluff", paths: ["partner"], min: 2, max: 2, mins: 6, name: { en: "Maybe Faking?", bn: "হয়তো ফাঁকি?" }, how: "maybeHelp" },
  { id: "caption", icon: "💬", mood: "laugh", paths: ["friends"], min: 3, max: 12, mins: 8, name: { en: "Caption Clash", bn: "ক্যাপশন লড়াই" }, how: "captionHelp" },
  { id: "mostlikely", icon: "👉", mood: "laugh", paths: ["friends"], min: 3, max: 12, mins: 6, name: { en: "Most Likely To", bn: "কার ক্ষেত্রে খাটে" }, how: "mostLikelyHelp" },
  { id: "truthdare", icon: "🎡", mood: "laugh", paths: ["friends", "partner"], min: 2, max: 12, mins: 10, name: { en: "Truth or Dare", bn: "সত্যি নাকি ডেয়ার" }, how: "tdHelp" },
  { id: "forehead", icon: "🙆", mood: "laugh", paths: ["friends"], min: 3, max: 12, mins: 6, name: { en: "Forehead Guess", bn: "কপালে কার্ড" }, how: "foreheadHelp" },
  { id: "bomb", icon: "💣", mood: "quick", paths: ["friends"], min: 3, max: 12, mins: 5, name: { en: "Bomb Pass", bn: "বোমা পাস" }, how: "bombHelp" },
  { id: "emoji", icon: "😀", mood: "quick", paths: ["friends", "partner"], min: 2, max: 12, mins: 5, name: { en: "Emoji Decode", bn: "ইমোজি ধরো" }, how: "emojiHelp" },
  { id: "justone", icon: "☝️", mood: "know", paths: ["friends"], min: 3, max: 10, mins: 8, name: { en: "Just One Clue", bn: "একটাই ক্লু" }, how: "justOneHelp" },
  { id: "knowme", icon: "💞", mood: "know", paths: ["partner"], min: 2, max: 2, mins: 8, name: { en: "Know Me?", bn: "আমাকে চেনো?" }, how: "knowHelp" },
  { id: "wouldrather", icon: "⚖️", mood: "know", paths: ["partner"], min: 2, max: 2, mins: 6, name: { en: "Would You Rather", bn: "কোনটা বেছে নেবে" }, how: "ratherHelp" },
  { id: "whoami", icon: "❓", mood: "know", paths: ["friends", "partner"], min: 2, max: 8, mins: 10, name: { en: "Who Am I? Duel", bn: "আমি কে? দ্বৈরথ" }, how: "whoAmIHelp" },
  { id: "deeptalk", icon: "🌙", mood: "know", paths: ["partner"], min: 2, max: 2, mins: 10, name: { en: "Deep Talk", bn: "গভীর কথা" }, how: "deepHelp" },
  { id: "redgreen", icon: "🚩", mood: "know", paths: ["friends", "partner"], min: 2, max: 12, mins: 6, name: { en: "Red or Green Flag?", bn: "রেড নাকি গ্রিন ফ্ল্যাগ?" }, how: "redGreenHelp" },
  { id: "mindmatch", icon: "🧠", mood: "quick", paths: ["partner"], min: 2, max: 2, mins: 5, name: { en: "Mind Match", bn: "মনের মিল" }, how: "mindMatchHelp" },
];


// no winner to judge here: match %, team score or the
// talk itself is the result, so points would only tie
export const NO_POINT_GAMES = ["wouldrather", "deeptalk", "justone", "mindmatch"];
export function pointsMatter(session) {
  if (!session || NO_POINT_GAMES.includes(session.gameId)) return false;
  // two people cannot have a majority: partner flags are
  // compat + streak only, friends vote points are below
  if (session.gameId === "redgreen" && session.path === "partner") return false;
  return ((session.data && session.data.config) || {}).scoring !== "off";
}

export function gameById(id) {
  return GAMES.find((g) => g.id === id);
}

let uidCounter = 0;
export function makeId(prefix = "p") {
  uidCounter += 1;
  return prefix + Date.now().toString(36) + uidCounter.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

export function newPlayer(name, avatar, isHost = false) {
  return {
    id: makeId(), name: String(name || "").slice(0, 18),
    avatar: cleanAvatar(avatar, pick(POSTER_AVATARS).id),
    score: 0, host: !!isHost, uid: "",
  };
}

export function newSession({ path, device, gameId, hostPlayer, code = "", maxPlayers = 8 }) {
  const game = gameById(gameId);
  // room size always fits the game, whatever the form sent
  const cap = path === "partner" ? 2
    : Math.max(game ? game.min : 2, Math.min(game ? game.max : 12, Number(maxPlayers) || 8));
  return {
    id: makeId("s"), path, device, gameId, code,
    maxPlayers: cap,
    hostId: hostPlayer ? hostPlayer.id : "",
    players: hostPlayer ? [hostPlayer] : [],
    phase: "lobby", round: 0, totalRounds: 3,
    feed: [], data: {}, compat: { matches: 0, total: 0 }, streak: 0, wyrHistory: [], flagHistory: [], mindHistory: [], tdTurns: {},
    createdAt: Date.now(), expiresAt: Date.now() + 2 * 60 * 60 * 1000,
    locked: false, joinLock: false, paused: false, pausedAt: 0,
    chat: [], chatOn: true, chatAt: {}, reactions: [], reactAt: {},
    stats: {}, used: {}, againVotes: {}, configPreview: null,
  };
}

export function feed(session, icon, en, bn) {
  session.feed = session.feed || [];
  session.feed.push({ id: makeId("f"), icon, en, bn, at: Date.now() });
  if (session.feed.length > 50) session.feed = session.feed.slice(-50);
}

function player(session, id) {
  return session.players.find((p) => p.id === id);
}

function nameOf(session, id) {
  const p = player(session, id);
  return p ? p.name : "?";
}

// avoid repeats inside one session, and across sessions on
// the host phone: seen item names persist locally, the pool
// only resets once everything in it has been played
function seenStore() {
  try {
    if (typeof localStorage === "undefined") return null;
    return JSON.parse(localStorage.getItem("pd_seen_pools") || "{}");
  } catch { return null; }
}
function itemKey(item) {
  if (!item) return "";
  if (typeof item === "string") return item;
  if (item.en) return item.en;
  if (item.q && item.q.en) return item.q.en;
  if (item.a && item.a.en) return item.a.en + "|" + (item.b ? item.b.en : "");
  return JSON.stringify(item).slice(0, 80);
}
function fresh(session, key, pool) {
  session.used = session.used || (session.data && session.data.used) || {};
  let used = session.used[key] || (session.used[key] = []);
  const store = seenStore();
  const seen = new Set(store && Array.isArray(store[key]) ? store[key] : []);
  let choices = pool.map((item, i) => i)
    .filter((i) => !used.includes(i) && !seen.has(itemKey(pool[i])));
  if (!choices.length) {
    // pool ran out everywhere: start it over, this pick counts
    used = session.used[key] = [];
    seen.clear();
    choices = pool.map((_, i) => i);
  }
  const index = pick(choices);
  used.push(index);
  if (store) {
    seen.add(itemKey(pool[index]));
    store[key] = [...seen].slice(-600);
    try { localStorage.setItem("pd_seen_pools", JSON.stringify(store)); } catch {}
  }
  return pool[index];
}

function resetRound(session) {
  const keep = { config: session.data.config };
  session.data = { ...keep, phase: "play", submissions: {}, votes: {}, ready: {}, secrets: {}, result: null, scored: false, earned: {} };
}

// per player counters behind the recap awards
// points respect the host toggle and difficulty. chaos pays
// double, easy pays half, scoring off pays nothing
function score(session, pid, points) {
  const cfg = (session.data && session.data.config) || {};
  if (cfg.scoring === "off") return;
  let mult = cfg.difficulty === "chaos" ? 2 : cfg.difficulty === "easy" ? 0.5 : 1;
  // comeback: announced before the final round, never a
  // hidden rubber band. positive points only, bets still bite
  const cb = session.data && session.data.comeback;
  if (cb && cb.pid === pid && points > 0 && session.round >= session.totalRounds) {
    mult *= 2;
    cb.earned = num(cb.earned, 0) + Math.round(points * mult / 2);
  }
  const before = player(session, pid) ? num(player(session, pid).score, 0) : 0;
  addScore(session.players, pid, Math.round(points * mult));
  // reveal shows the real gain, difficulty/comeback included
  if (session.data && player(session, pid)) {
    session.data.earned = session.data.earned || {};
    session.data.earned[pid] = num(session.data.earned[pid], 0)
      + (num(player(session, pid).score, 0) - before);
  }
}

function bumpStat(session, pid, key, by = 1) {
  if (!pid) return;
  session.stats = session.stats || {};
  const row = session.stats[pid] || (session.stats[pid] = {});
  row[key] = num(row[key], 0) + by;
}

// discuss clock lives in endsAt so every phone counts the
// same seconds and pause can shift it
function enterDiscuss(session) {
  const cfg = session.data.config || {};
  session.data.phase = "discuss";
  session.data.endsAt = Date.now() + (num(cfg.discussSecs, 90) || 90) * 1000;
}

function dropDeadline(session) {
  delete session.data.endsAt;
}

// answer clock for typed phases, only when the host set one.
// always clears the previous phase clock first: a deadline
// must never carry over and fire in the next phase
function armAnswerTimer(session) {
  dropDeadline(session);
  const secs = num((session.data.config || {}).answerSecs, 0);
  if (secs > 0) session.data.endsAt = Date.now() + secs * 1000;
}

const PACKS = ["bd", "global", "anime", "food", "custom"];
// word packs a game can really draw from. food is forehead
// only, custom words are faking only; anything else falls
// back to bd instead of silently drawing the wrong pool
function allowedPacks(session) {
  if (!session) return PACKS;
  if (session.gameId === "faking") return ["bd", "global", "anime", "custom"];
  if (session.gameId === "maybe") return ["bd", "global", "anime"];
  if (session.gameId === "forehead") return ["bd", "global", "anime", "food"];
  return ["bd"];
}

// fewest players this game can actually run with
export function minPlayers(session) {
  const game = gameById(session.gameId);
  return session.path === "partner" ? 2 : (game ? game.min : 2);
}

const TIMER_CHOICES = {
  answerSecs: [0, 30, 60, 90],
  discussSecs: [30, 60, 90, 120],
  foreheadSecs: [30, 60, 90, 120],
};
function cleanTimer(value, choices, fallback) {
  const n = Math.round(Number(value));
  return choices.includes(n) ? n : fallback;
}

// decks never leak across paths: family/friends/cousin only
// on the friends path, sweet/flirty/bold only for partners.
// games without decks get none, so a stray deck name in a
// saved or crafted config can never ride along
export function allowedDecks(session) {
  if (!session) return [];
  if (session.gameId === "truthdare") {
    return session.path === "partner" ? ["sweet", "flirty", "bold"] : ["friends", "family", "cousin"];
  }
  if (session.gameId === "wouldrather") return ["sweet", "funny", "flirty", "tenBut", "redFlag", "bdLife"];
  // flag decks never leak: flirty is partner-only, family clean
  if (session.gameId === "redgreen") {
    return session.path === "partner" ? ["dating", "flirty"] : ["friends", "family"];
  }
  return [];
}

export function cleanConfig(config = {}, session = null) {
  const out = {};
  out.rounds = Math.max(1, Math.min(10, Math.round(Number(config.rounds)) || 3));
  out.mode = ["word", "location", "number"].includes(config.mode) ? config.mode : "word";
  out.clueMode = config.clueMode === "type" ? "type" : "speak";
  out.pack = allowedPacks(session).includes(config.pack) ? config.pack : "bd";
  const decks = allowedDecks(session);
  out.deck = decks.includes(config.deck) ? config.deck : (session ? decks[0] || "" : "");
  out.answerSecs = cleanTimer(config.answerSecs, TIMER_CHOICES.answerSecs, 0);
  out.discussSecs = cleanTimer(config.discussSecs, TIMER_CHOICES.discussSecs, 90);
  out.foreheadSecs = cleanTimer(config.foreheadSecs, TIMER_CHOICES.foreheadSecs, 60);
  out.bombFuse = ["calm", "normal", "fast"].includes(config.bombFuse) ? config.bombFuse : "normal";
  // deduped once here, so rounds just rotate through the list
  out.customWords = parseCustomWords(String(config.customWords || "").slice(0, 500)).join(", ");
  out.preset = ["quick", "classic", "chaos", "custom"].includes(config.preset) ? config.preset : "classic";
  out.difficulty = ["easy", "normal", "chaos"].includes(config.difficulty) ? config.difficulty : "normal";
  out.scoring = config.scoring === "off" ? "off" : "on";
  // forehead passes: -1 unlimited, else a small cap
  out.passLimit = [-1, 0, 3, 5].includes(Math.round(Number(config.passLimit)))
    ? Math.round(Number(config.passLimit)) : -1;
  // absent means keep the room cap the host picked at
  // create time. defaulting to 8 here silently overwrote it
  const capWanted = Math.round(Number(config.maxPlayers));
  out.maxPlayers = capWanted ? Math.max(2, Math.min(12, capWanted)) : 0;
  // own prompts, one per line or comma split, capped hard
  out.customPrompts = String(config.customPrompts || "").slice(0, 1200)
    .split(/[\n,]/).map((x) => x.trim().slice(0, 140)).filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i).slice(0, 40).join("\n");
  out.useCustom = config.useCustom === "yes" && out.customPrompts ? "yes" : "no";
  // wave 1 depth options, all default to the old behaviour
  const onOff = (v) => (v === "on" ? "on" : "off");
  out.impostors = [1, 2, 3].includes(Math.round(Number(config.impostors)))
    ? Math.round(Number(config.impostors)) : 1;
  out.closeWord = onOff(config.closeWord);
  out.mrWhite = onOff(config.mrWhite);
  out.hint = onOff(config.hint);
  out.deepDeck = ["ladder", "light", "deep", "us"].includes(config.deepDeck) ? config.deepDeck : "ladder";
  out.knowStage = ["mix", "new", "dating", "longterm"].includes(config.knowStage) ? config.knowStage : "mix";
  out.maybeDiff = onOff(config.maybeDiff);
  out.maybeSeries = onOff(config.maybeSeries);
  out.storyReveal = onOff(config.storyReveal);
  out.tdHere = onOff(config.tdHere);
  out.lieDeck = config.lieDeck === "aboutUs" ? "aboutUs" : "classic";
  out.captionAudience = onOff(config.captionAudience);
  out.countdown = onOff(config.countdown);
  out.wyrPredict = onOff(config.wyrPredict);
  out.wyrDefend = onOff(config.wyrDefend);
  out.emojiCat = ["all", "food", "anime", "bd", "film"].includes(config.emojiCat) ? config.emojiCat : "all";
  out.justTarget = [0, 3, 5, 8].includes(Math.round(Number(config.justTarget)))
    ? Math.round(Number(config.justTarget)) : 0;
  // comeback defaults on, only an explicit off disables it
  out.comeback = config.comeback === "off" ? "off" : "on";
  out.secretSplit = onOff(config.secretSplit);
  out.secretReveal = onOff(config.secretReveal);
  out.bombMode = ["classic", "hearts", "teams"].includes(config.bombMode) ? config.bombMode : "classic";
  out.flagDiscuss = config.flagDiscuss === "off" ? "off" : "on";
  out.mindCat = ["mix", "food", "bd", "home", "feelings", "fun"].includes(config.mindCat) ? config.mindCat : "mix";
  out.mindSecs = [3, 5].includes(Math.round(Number(config.mindSecs))) ? Math.round(Number(config.mindSecs)) : 3;
  // seasonal pack toggle, only games with a nye pool use it
  out.nye = onOff(config.nye);
  return out;
}

export function applyConfig(session, config = {}) {
  config = cleanConfig(config, session);
  session.data.config = config;
  session.totalRounds = Math.max(1, Math.min(10, Math.round(Number(config.rounds)) || 3));
  if (session.path !== "partner") {
    const game = gameById(session.gameId);
    session.maxPlayers = Math.max(session.players.length, game ? game.min : 2,
      Math.min(game ? game.max : 12, config.maxPlayers || session.maxPlayers || 8));
  }
  session.round = 1;
  session.phase = "play";
  session.locked = true;
  session.players.forEach((p) => { p.score = 0; });
  session.compat = { matches: 0, total: 0 };
  session.streak = 0;
  session.wyrHistory = [];
  session.flagHistory = [];
  session.mindHistory = [];
  session.tdTurns = {};
  session.stats = {};
  session.againVotes = {};
  session.paused = false;
  session.maybeWins = {};
  session.justScore = 0;
  session.bombHearts = {};
  session.bombTeams = {};
  // best of seven means seven rounds, whoever picked rounds
  if (session.gameId === "maybe" && config.maybeSeries === "on") session.totalRounds = 7;
  initRound(session);
}

function endRound(session, result) {
  dropDeadline(session);
  session.data.phase = "roundEnd";
  session.data.result = result;
}

export function nextRound(session) {
  const cfg = (session.data && session.data.config) || {};
  const clinched = session.gameId === "maybe" && cfg.maybeSeries === "on"
    && Object.values(session.maybeWins || {}).some((w) => num(w) >= 4);
  const targetHit = session.gameId === "justone" && num(cfg.justTarget) > 0
    && num(session.justScore) >= num(cfg.justTarget);
  // someone may have left at the round-end screen. never
  // start a round the remaining players cannot actually play
  if (clinched || targetHit || session.round >= session.totalRounds || session.players.length < minPlayers(session)) {
    session.phase = "results";
    feed(session, "🏆", "Game finished", "খেলা শেষ");
    return;
  }
  session.round += 1;
  initRound(session);
}

export function rematch(session) {
  session.round = 0;
  session.data = {};
  session.players.forEach((p) => { p.score = 0; });
  session.compat = { matches: 0, total: 0 };
  session.streak = 0;
  session.wyrHistory = [];
  session.flagHistory = [];
  session.mindHistory = [];
  session.tdTurns = {};
  session.stats = {};
  session.againVotes = {};
  session.paused = false;
  session.maybeWins = {};
  session.justScore = 0;
  session.bombHearts = {};
  session.bombTeams = {};
  // session.used and session.chat survive on purpose:
  // same room, no repeats, conversation keeps going
  if (session.players.length < minPlayers(session)) {
    // too few left for this game: back to an open lobby so
    // more people can join, instead of a locked dead room
    session.phase = "lobby";
    session.locked = false;
  } else {
    session.phase = "config";
    session.locked = true;
  }
}

// host-written prompts as a pool, when they turned it on
function customPool(session, shape) {
  const cfg = session.data.config || {};
  if (cfg.useCustom !== "yes" || !cfg.customPrompts) return null;
  const lines = cfg.customPrompts.split("\n").filter(Boolean);
  if (!lines.length) return null;
  return lines.map((line) => shape(line));
}

// custom line shapes for the games that gained custom decks.
// "a | b" splits where a game needs two parts
function splitLine(line) {
  const at = line.indexOf("|");
  if (at < 0) return [line.trim(), ""];
  return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
}
const CUSTOM_SHAPES = {
  lie: (line) => { const [q, a] = splitLine(line); return { q: { en: q, bn: q }, a: { en: a || q, bn: a || q } }; },
  emoji: (line) => {
    const [head, tail] = splitLine(line);
    return tail
      ? { e: head.slice(0, 16), en: tail, bn: tail, alt: [tail] }
      : { e: "😀", en: head, bn: head, alt: [head] };
  },
  justone: (line) => ({ en: line, bn: line }),
  secret: (line) => ({ en: line, bn: line }),
  whoami: (line) => { const [name, tag] = splitLine(line); return { en: name, bn: name, tag: { en: tag || "Custom", bn: tag || "নিজের" } }; },
  wouldrather: (line) => { const [a, b] = splitLine(line); return { a: { en: a, bn: a }, b: { en: b || a, bn: b || a } }; },
  maybe: (line) => ({ en: line, bn: line }),
  redgreen: (line) => ({ en: line, bn: line }),
  mindmatch: (line) => ({ en: line, bn: line }),
  twotruths: (line) => ({ en: line, bn: line }),
  faking: (line) => ({ en: line, bn: line }),
};
export const CUSTOM_GAMES = ["faking", "secret", "lie", "twotruths", "maybe", "caption",
  "mostlikely", "truthdare", "forehead", "bomb", "emoji", "justone", "knowme",
  "wouldrather", "whoami", "deeptalk", "redgreen", "mindmatch"];
function customFor(session) {
  const shape = CUSTOM_SHAPES[session.gameId];
  return shape ? customPool(session, shape) : null;
}

// how big the deck behind this setup is, and how much of it
// this room has not seen yet. shown in setup, never a secret
export function deckInfo(session, config = {}) {
  const cfg = cleanConfig(config, session);
  // pool keys exactly as initRound and the card draw use
  // them, so remaining counts the same used lists
  const fakingKey = cfg.mode === "location" ? "loc" : cfg.mode === "number" ? "num"
    : cfg.pack === "custom" ? "custom:" + parseCustomWords(cfg.customWords).join("|")
    : "fake" + cfg.pack;
  const tdKeys = cfg.nye === "on" ? ["nyeTruth", "nyeDare"]
    : ["td" + cfg.deck + "truth", "td" + cfg.deck + "dare"];
  const keyByGame = {
    faking: fakingKey, maybe: "maybe", secret: "mission", lie: "lie" + cfg.lieDeck,
    twotruths: "twoStarter", caption: cfg.nye === "on" ? "nyeCaption" : "caption",
    mostlikely: cfg.nye === "on" ? "nyeMost" : "most", forehead: "fore", bomb: "bomb",
    emoji: "emoji" + cfg.emojiCat, justone: "just", knowme: "know" + cfg.knowStage,
    wouldrather: cfg.nye === "on" ? "nyeRather" : "rather" + cfg.deck, whoami: "who",
    redgreen: "flag" + cfg.deck, mindmatch: "mind" + cfg.mindCat,
    deeptalk: "deep" + cfg.deepDeck, truthdare: tdKeys[0],
  };
  // a part is one sub-pool: its keys share indices, parts
  // do not. only indices inside the part count, so a used
  // list shared with another pool cannot over-subtract
  const remainingOf = (size, parts) => {
    const used = (session && session.used) || {};
    let gone = 0;
    for (const part of parts) {
      const seen = new Set();
      for (const key of part.keys) {
        for (const i of Array.isArray(used[key]) ? used[key] : []) {
          if (Number.isInteger(i) && i >= 0 && i < part.cap) seen.add(i);
        }
      }
      gone += seen.size;
    }
    return Math.max(0, size - gone);
  };
  // faking location/number ignore custom prompts in initRound
  if (cfg.useCustom === "yes" && cfg.customPrompts
    && !(session && session.gameId === "faking" && cfg.mode !== "word")) {
    const n = cfg.customPrompts.split("\n").filter(Boolean).length;
    // custom pools draw under the game's own key, except
    // deeptalk ("deep") and truthdare (both card keys)
    const customKeys = { ...keyByGame, deeptalk: "deep", truthdare: tdKeys };
    const keys = [].concat(customKeys[session && session.gameId] || []);
    return { size: n, remaining: remainingOf(n, [{ keys, cap: n }]), custom: true };
  }
  if (!CONTENT) return { size: 0, remaining: 0, custom: false, loading: true };
  let pool = [];
  let parts = null;
  switch (session && session.gameId) {
    case "faking":
      pool = cfg.mode === "location" ? CONTENT.faking.locations
        : cfg.mode === "number" ? CONTENT.faking.numbers
        : cfg.pack === "custom" ? parseCustomWords(cfg.customWords)
        : CONTENT.faking[cfg.pack] || CONTENT.faking.bd;
      break;
    case "maybe": pool = CONTENT.faking[cfg.pack] || CONTENT.faking.bd; break;
    case "secret": pool = session.path === "partner" ? CONTENT.secretMissions.couple : CONTENT.secretMissions.friends; break;
    case "lie": pool = cfg.lieDeck === "aboutUs" ? CONTENT.lieAboutUs : CONTENT.lie; break;
    case "twotruths": pool = CONTENT.twoTruthsStarters; break;
    case "caption": pool = cfg.nye === "on" ? CONTENT.nye.caption : CONTENT.caption; break;
    case "mostlikely": pool = cfg.nye === "on" ? CONTENT.nye.mostlikely : CONTENT.mostLikely; break;
    case "truthdare": {
      // truth and dare draw under separate keys, count both.
      // name-card indices sit past the deck cap, so they
      // never eat into the deck's remaining count
      if (cfg.nye === "on") {
        pool = [...CONTENT.nye.truth, ...CONTENT.nye.dare];
        parts = [{ keys: [tdKeys[0]], cap: CONTENT.nye.truth.length },
          { keys: [tdKeys[1]], cap: CONTENT.nye.dare.length }];
        break;
      }
      const deck = CONTENT.truthDare[cfg.deck] || CONTENT.truthDare.friends;
      pool = [...deck.truth, ...deck.dare];
      parts = [{ keys: [tdKeys[0]], cap: deck.truth.length },
        { keys: [tdKeys[1]], cap: deck.dare.length }];
      break;
    }
    case "forehead": pool = CONTENT.forehead[cfg.pack] || CONTENT.forehead.bd; break;
    case "bomb": pool = CONTENT.bomb; break;
    case "emoji": pool = cfg.emojiCat === "all" ? CONTENT.emoji : CONTENT.emojiDecks[cfg.emojiCat] || CONTENT.emoji; break;
    case "justone": pool = CONTENT.justOne; break;
    case "knowme": pool = cfg.knowStage === "mix" ? CONTENT.knowMe : CONTENT.knowMeDecks[cfg.knowStage] || CONTENT.knowMe; break;
    case "wouldrather":
      pool = cfg.nye === "on" ? CONTENT.nye.wouldrather
        : cfg.deck === "bdLife" ? CONTENT.wouldRatherBd : CONTENT.wouldRather[cfg.deck] || CONTENT.wouldRather.sweet;
      break;
    case "redgreen": pool = CONTENT.redGreen[cfg.deck] || CONTENT.redGreen.friends; break;
    case "mindmatch":
      pool = cfg.mindCat === "mix"
        ? Object.values(CONTENT.mindMatch).flat()
        : CONTENT.mindMatch[cfg.mindCat] || [];
      break;
    case "whoami": pool = CONTENT.whoAmI; break;
    case "deeptalk":
      pool = cfg.deepDeck === "light" ? CONTENT.deepTalkDecks.light
        : cfg.deepDeck === "deep" ? CONTENT.deepTalkDecks.deep
        : cfg.deepDeck === "us" ? CONTENT.deepTalkDecks.us
        : [...CONTENT.deepTalkDecks.light, ...CONTENT.deepTalkDecks.deep];
      // ladder draws deeplight early, deepdeep late: both count
      if (cfg.deepDeck === "ladder") {
        parts = [{ keys: ["deeplight"], cap: CONTENT.deepTalkDecks.light.length },
          { keys: ["deepdeep"], cap: CONTENT.deepTalkDecks.deep.length }];
      }
      break;
    default: pool = [];
  }
  // secret draws friends/couple/custom under one shared
  // "mission" key; the in-range count in remainingOf is
  // what keeps the other pools' indices out of this one
  if (!parts) parts = [{ keys: [keyByGame[session && session.gameId]], cap: pool.length }];
  return { size: pool.length, remaining: remainingOf(pool.length, parts), custom: false };
}

function initRound(session) {
  const config = session.data.config || {};
  resetRound(session);
  const d = session.data;
  // final round comeback, picked from the scores as they
  // stand before the round starts and announced to everyone.
  // team games and two-player games sit this out
  if (config.comeback !== "off" && config.scoring !== "off"
    && session.totalRounds >= 2 && session.round >= session.totalRounds
    && !["justone", "wouldrather", "deeptalk", "forehead", "whoami", "truthdare", "mindmatch"].includes(session.gameId)
    && !(session.gameId === "redgreen" && session.path === "partner")) {
    const target = comebackTarget(session.players);
    if (target) {
      d.comeback = { pid: target.id, earned: 0 };
      feed(session, "🔥",
        "Final round comeback: " + target.name + " gets double points this round!",
        "শেষ রাউন্ডের কামব্যাক: " + target.name + " এই রাউন্ডে ডাবল পয়েন্ট পাবে!");
    }
  }
  const ids = session.players.map((p) => p.id);

  switch (session.gameId) {
    case "faking": {
      const mode = config.mode || "word";
      const pack = config.pack || "bd";
      d.mode = mode;
      d.clueMode = config.clueMode || "speak";
      // category is public, the word is not
      d.category = mode === "location" ? { en: "Places", bn: "জায়গা" }
        : mode === "number" ? { en: "Numbers", bn: "নাম্বার" }
        : pack === "anime" ? { en: "Anime", bn: "অ্যানিমে" }
        : pack === "global" ? { en: "Everyday things", bn: "প্রতিদিনের জিনিস" }
        : pack === "custom" ? { en: "Your own words", bn: "তোমাদের নিজের শব্দ" }
        : { en: "Bangladesh life", bn: "বাংলাদেশের জীবন" };
      let pool;
      if (mode === "location") pool = CONTENT.faking.locations;
      else if (mode === "number") pool = CONTENT.faking.numbers;
      else if (customFor(session)) pool = customFor(session);
      else if (pack === "custom") {
        const words = parseCustomWords(config.customWords);
        pool = (words.length ? words : ["cha"]).map((w) => ({ en: w, bn: w }));
      } else pool = CONTENT.faking[pack] || CONTENT.faking.bd;
      const poolKey = mode === "location" ? "loc" : mode === "number" ? "num"
        : pack === "custom" ? "custom:" + parseCustomWords(config.customWords).join("|")
        : "fake" + pack;
      const item = fresh(session, poolKey, pool);
      d.item = item;
      // impostors capped so at least two honest players remain,
      // mr white needs one more seat again
      const shuffledIds = shuffle(ids);
      const maxFakers = Math.max(1, Math.min(3, ids.length - 2));
      const fakerCount = Math.min(num(config.impostors, 1) || 1, maxFakers);
      d.fakerIds = shuffledIds.slice(0, fakerCount);
      d.fakerId = d.fakerIds[0];
      d.mrWhiteId = config.mrWhite === "on" && ids.length >= fakerCount + 3
        ? shuffledIds[fakerCount] : "";
      // close word: a different card from the same pool, so the
      // impostor can bluff near the truth without knowing it
      let closeItem = null;
      if (config.closeWord === "on" && mode === "word" && pool.length > 1) {
        const others = pool.filter((x) => x.en !== item.en);
        closeItem = others.length ? pick(others) : null;
      }
      const hintText = config.hint === "on"
        ? { en: "Category: " + d.category.en + " · starts with " + String(item.en || "?").slice(0, 1).toUpperCase(),
            bn: "ক্যাটাগরি: " + d.category.bn + " · শুরু " + String(item.bn || "?").slice(0, 1) + " দিয়ে" }
        : null;
      for (const pl of session.players) {
        if (pl.id === d.mrWhiteId) {
          d.secrets[pl.id] = { faker: true, mrWhite: true, text: null, hint: hintText };
        } else if (d.fakerIds.includes(pl.id)) {
          d.secrets[pl.id] = mode === "number"
            ? { faker: true, text: { en: item.altEn, bn: item.altBn }, hint: hintText }
            : closeItem
              ? { faker: true, close: true, text: { en: closeItem.en, bn: closeItem.bn }, hint: hintText }
              : { faker: true, text: null, hint: hintText };
        } else {
          d.secrets[pl.id] = { faker: false, text: { en: item.en, bn: item.bn } };
        }
      }
      // speaking order is random, but a faker or mr white never
      // speaks first: first speaker has no clue to copy, so
      // putting them there is unfair and gives them away
      let order = shuffle(ids);
      const badFirst = (id) => d.fakerIds.includes(id) || id === d.mrWhiteId;
      if (badFirst(order[0])) {
        const swapAt = order.findIndex((id) => !badFirst(id));
        if (swapAt > 0) [order[0], order[swapAt]] = [order[swapAt], order[0]];
      }
      d.speakingOrder = order;
      d.phase = "secret";
      break;
    }
    case "maybe": {
      d.clueMode = config.clueMode || "speak";
      const pool = customFor(session) || CONTENT.faking[config.pack || "bd"] || CONTENT.faking.bd;
      if (config.maybeDiff === "on") {
        // different-question round: each of you secretly gets a
        // different word, so honest clues will not match
        const first = fresh(session, "maybe", pool);
        let second = fresh(session, "maybe", pool);
        if (second.en === first.en && pool.length > 1) {
          second = pool.find((x) => x.en !== first.en) || second;
        }
        d.item = first;
        d.itemB = second;
        d.truth = "diff";
        d.fakerId = "";
        session.players.forEach((pl, i) => {
          const mine = i === 0 ? first : second;
          d.secrets[pl.id] = { faker: false, text: { en: mine.en, bn: mine.bn } };
        });
      } else {
        const item = fresh(session, "maybe", pool);
        d.item = item;
        const roll = Math.random();
        d.truth = roll < 0.34 ? "bothKnow" : roll < 0.67 ? "oneFaking" : "bothFaking";
        d.fakerId = d.truth === "oneFaking" ? pick(ids) : "";
        for (const pl of session.players) {
          const faking = d.truth === "bothFaking" || pl.id === d.fakerId;
          d.secrets[pl.id] = faking ? { faker: true, text: null } : { faker: false, text: { en: item.en, bn: item.bn } };
        }
      }
      d.speakingOrder = shuffle(ids);
      d.series = config.maybeSeries === "on" ? { ...(session.maybeWins || {}) } : null;
      d.phase = "secret";
      break;
    }
    case "secret": {
      const pool = customFor(session)
        || (session.path === "partner" ? CONTENT.secretMissions.couple : CONTENT.secretMissions.friends);
      session.players.forEach((p, i) => {
        const mission = fresh(session, "mission", pool);
        const others = session.players.filter((x) => x.id !== p.id);
        const target = others.length ? pick(others).name : "";
        d.secrets[p.id] = {
          mission: {
            en: mission.en.replaceAll("{name}", target),
            bn: mission.bn.replaceAll("{name}", target),
          },
          // split mode: half do it now, half secretly later
          when: config.secretSplit === "on" ? (i % 2 === 0 ? "now" : "later") : "",
        };
      });
      d.claims = {};
      d.phase = "secret";
      break;
    }
    case "forehead": {
      d.holderId = ids[(session.round - 1) % ids.length];
      d.word = fresh(session, "fore", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.forehead[config.pack || "bd"] || CONTENT.forehead.bd);
      d.correctCount = 0;
      d.passesLeft = config.passLimit === undefined ? -1 : config.passLimit;
      d.endsAt = Date.now() + (num(config.foreheadSecs, 60) || 60) * 1000;
      dealForeheadSecrets(session);
      d.phase = "play";
      break;
    }
    case "bomb": {
      d.category = fresh(session, "bomb", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.bomb);
      d.bombMode = config.bombMode || "classic";
      if (d.bombMode === "hearts") {
        session.bombHearts = session.bombHearts || {};
        for (const pl of session.players) {
          if (session.bombHearts[pl.id] === undefined) session.bombHearts[pl.id] = 3;
        }
        d.hearts = { ...session.bombHearts };
        const alive = ids.filter((id) => num(session.bombHearts[id], 3) > 0);
        d.holderId = pick(alive.length ? alive : ids);
      } else if (d.bombMode === "teams") {
        if (!session.bombTeams || !Object.keys(session.bombTeams).length) {
          session.bombTeams = {};
          shuffle(ids).forEach((id, i) => { session.bombTeams[id] = i % 2 === 0 ? "a" : "b"; });
        }
        d.teams = { ...session.bombTeams };
        d.holderId = pick(ids);
      } else d.holderId = pick(ids);
      const fuse = { calm: [45, 30], normal: [20, 25], fast: [10, 15] }[config.bombFuse || "normal"];
      d.explodeAt = Date.now() + (fuse[0] + Math.random() * fuse[1]) * 1000;
      d.phase = "play";
      break;
    }
    case "justone": {
      d.guesserId = ids[(session.round - 1) % ids.length];
      d.word = fresh(session, "just", customFor(session) || CONTENT.justOne);
      d.teamScore = num(session.justScore, 0);
      d.teamTarget = num(config.justTarget, 0);
      // clue givers get the word privately, the guesser never does
      for (const p of session.players) {
        d.secrets[p.id] = p.id === d.guesserId ? { guesser: true } : { word: d.word };
      }
      d.phase = "clues";
      armAnswerTimer(session);
      break;
    }
    case "emoji": {
      const catPool = config.emojiCat && config.emojiCat !== "all"
        ? CONTENT.emojiDecks[config.emojiCat] : null;
      d.item = fresh(session, "emoji" + (config.emojiCat || "all"), customFor(session) || catPool || CONTENT.emoji);
      d.emojiCat = config.emojiCat || "all";
      d.wrong = {};
      d.phase = "guess";
      armAnswerTimer(session);
      break;
    }
    case "caption":
      d.crownVotes = {};
      d.prompt = fresh(session, config.nye === "on" ? "nyeCaption" : "caption",
        customPool(session, (t) => ({ en: t, bn: t })) || (config.nye === "on" ? CONTENT.nye.caption : CONTENT.caption));
      d.phase = "input";
      armAnswerTimer(session);
      break;
    case "lie": {
      d.prompt = fresh(session, "lie" + (config.lieDeck || "classic"),
        customFor(session) || (config.lieDeck === "aboutUs" ? CONTENT.lieAboutUs : CONTENT.lie));
      d.phase = "input";
      armAnswerTimer(session);
      break;
    }
    case "mostlikely":
      d.prompt = fresh(session, config.nye === "on" ? "nyeMost" : "most",
        customPool(session, (t) => ({ en: t, bn: t })) || (config.nye === "on" ? CONTENT.nye.mostlikely : CONTENT.mostLikely));
      if (config.countdown === "on") {
        // 3-2-1 pointing countdown before anyone can vote
        d.phase = "countdown";
        d.endsAt = Date.now() + 3000;
      } else {
        d.phase = session.device === "one" ? "hostPick" : "vote";
        armAnswerTimer(session);
      }
      break;
    case "truthdare": {
      const decks = allowedDecks(session);
      d.deck = decks.includes(config.deck) ? config.deck : decks[0];
      d.currentId = "";
      d.card = null;
      d.choice = "";
      d.bottle = null;
      d.phase = "spin";
      break;
    }
    case "twotruths":
      d.subjectId = ids[(session.round - 1) % ids.length];
      d.statements = [];
      d.lieIndex = -1;
      d.bets = {};
      d.starter = fresh(session, "twoStarter", customFor(session) || CONTENT.twoTruthsStarters);
      d.phase = "subjectInput";
      armAnswerTimer(session);
      break;
    case "knowme":
      d.knowStage = config.knowStage || "mix";
      d.prompt = fresh(session, "know" + d.knowStage,
        customPool(session, (t) => ({ en: t, bn: t }))
        || (d.knowStage === "mix" ? CONTENT.knowMe : CONTENT.knowMeDecks[d.knowStage] || CONTENT.knowMe));
      d.phase = "input";
      armAnswerTimer(session);
      break;
    case "deeptalk": {
      const custom = customPool(session, (t) => ({ en: t, bn: t }));
      d.deepDeck = config.deepDeck || "ladder";
      if (custom) {
        d.prompt = fresh(session, "deep", custom);
        d.level = "";
      } else if (d.deepDeck === "light" || d.deepDeck === "deep" || d.deepDeck === "us") {
        d.level = d.deepDeck;
        d.prompt = fresh(session, "deep" + d.deepDeck, CONTENT.deepTalkDecks[d.deepDeck]);
      } else {
        // ladder: light first, deep by the last rounds
        const total = Math.max(1, num(session.totalRounds, 3));
        const deep = session.round > Math.ceil(total / 2);
        d.level = deep ? "deep" : "light";
        if (session.round === 1) {
          // round one is still the daily question, light level
          const day = new Date().toISOString().slice(0, 10);
          let hash = 0;
          for (const ch of day) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
          const index = hash % CONTENT.deepTalkDecks.light.length;
          d.prompt = CONTENT.deepTalkDecks.light[index];
          d.daily = true;
          session.used = session.used || {};
          if (!Array.isArray(session.used.deeplight) || !session.used.deeplight.includes(index)) {
            session.used.deeplight = [...(session.used.deeplight || []), index];
          }
        } else {
          d.prompt = fresh(session, "deep" + d.level, CONTENT.deepTalkDecks[d.level]);
        }
      }
      d.phase = "input";
      armAnswerTimer(session);
      break;
    }
    case "wouldrather": {
      const decks = allowedDecks(session);
      const deck = decks.includes(config.deck) ? config.deck : "sweet";
      d.deck = deck;
      d.prompt = fresh(session, config.nye === "on" ? "nyeRather" : "rather" + deck,
        customFor(session) || (config.nye === "on" ? CONTENT.nye.wouldrather
          : deck === "bdLife" ? CONTENT.wouldRatherBd : CONTENT.wouldRather[deck] || CONTENT.wouldRather.sweet));
      d.phase = "pick";
      armAnswerTimer(session);
      break;
    }
    case "whoami": {
      d.turnId = ids[(session.round - 1) % ids.length];
      d.cards = {};
      const whoPool = customFor(session) || CONTENT.whoAmI;
      for (const p of session.players) d.cards[p.id] = fresh(session, "who", whoPool);
      d.board = shuffle(whoPool).slice(0, 24);
      if (!d.board.some((c) => c.en === d.cards[d.turnId].en)) d.board[0] = d.cards[d.turnId];
      d.board = shuffle(d.board);
      d.eliminated = [];
      d.questions = [];
      // everyone except the turn player privately gets the turn card
      for (const p of session.players) {
        d.secrets[p.id] = p.id === d.turnId ? { turn: true } : { card: d.cards[d.turnId] };
      }
      d.phase = "play";
      armAnswerTimer(session);
      break;
    }
    case "redgreen": {
      const decks = allowedDecks(session);
      d.deck = decks.includes(config.deck) ? config.deck : decks[0];
      d.prompt = fresh(session, "flag" + d.deck,
        customFor(session) || CONTENT.redGreen[d.deck] || CONTENT.redGreen.friends);
      d.phase = "vote";
      armAnswerTimer(session);
      break;
    }
    case "mindmatch": {
      d.mindCat = config.mindCat || "mix";
      const pool = customFor(session) || (d.mindCat === "mix"
        ? Object.values(CONTENT.mindMatch).flat()
        : CONTENT.mindMatch[d.mindCat] || CONTENT.mindMatch.food);
      d.prompt = fresh(session, "mind" + d.mindCat, pool);
      d.phase = "countdown";
      d.endsAt = Date.now() + (num(config.mindSecs, 3) || 3) * 1000;
      break;
    }
    default:
      d.phase = "play";
  }
  feed(session, "🎲", "Round " + session.round + " started", "রাউন্ড " + session.round + " শুরু");
}

function allIn(session, map, exceptId = "") {
  return session.players.filter((p) => p.id !== exceptId).every((p) => map && map[p.id] !== undefined);
}

function scoreOnce(session, fn) {
  if (session.data.scored) return;
  session.data.scored = true;
  fn();
}

// forehead word goes privately to everyone except the holder
function dealForeheadSecrets(session) {
  const d = session.data;
  for (const p of session.players) {
    d.secrets[p.id] = p.id === d.holderId ? { holder: true } : { word: d.word };
  }
}

function finishFaking(session, lastGuessRight) {
  const d = session.data;
  const fakerIds = d.fakerIds && d.fakerIds.length ? d.fakerIds : [d.fakerId];
  scoreOnce(session, () => {
    if (d.caught) {
      for (const [voter, target] of Object.entries(d.votes)) {
        if (fakerIds.includes(target) && !fakerIds.includes(voter) && voter !== d.mrWhiteId) {
          score(session, voter, 100);
          bumpStat(session, voter, "sharp");
        }
      }
      if (lastGuessRight && d.guesserId) score(session, d.guesserId, d.guesserId === d.mrWhiteId ? 150 : 100);
      // impostors nobody caught still slipped away
      for (const id of fakerIds) {
        if (id !== d.accusedId && player(session, id)) score(session, id, 100);
      }
    } else {
      for (const id of fakerIds) {
        if (player(session, id)) { score(session, id, 150); bumpStat(session, id, "liar", 2); }
      }
      if (d.mrWhiteId && player(session, d.mrWhiteId)) score(session, d.mrWhiteId, 150);
    }
  });
  endRound(session, {
    fakerId: d.fakerId, fakerName: nameOf(session, d.fakerId),
    fakerIds, fakerNames: fakerIds.map((id) => nameOf(session, id)),
    mrWhiteId: d.mrWhiteId || "", mrWhiteName: d.mrWhiteId ? nameOf(session, d.mrWhiteId) : "",
    caught: !!d.caught, accusedId: d.accusedId || "",
    item: d.item, mode: d.mode, category: d.category, lastGuessRight,
    votes: d.votes, tied: !!d.tied,
  });
}

function tallyFakingVotes(session) {
  const d = session.data;
  const fakerIds = d.fakerIds && d.fakerIds.length ? d.fakerIds : [d.fakerId];
  const top = topVoted(d.votes);
  // caught only when strictly on top. a tie at the top means
  // the room could not decide, the impostors escape
  d.tied = top.winners.length > 1;
  d.accusedId = d.tied ? "" : top.id;
  d.caught = !d.tied && (fakerIds.includes(top.id) || top.id === d.mrWhiteId);
  if (d.caught) d.guesserId = top.id;
  if (d.caught && d.mode !== "number" && player(session, top.id)) {
    d.phase = "lastGuess";
    dropDeadline(session);
  }
  else finishFaking(session, false);
}

function finishMaybe(session) {
  const d = session.data;
  scoreOnce(session, () => {
    for (const p of session.players) {
      const partner = session.players.find((x) => x.id !== p.id);
      if (!partner) continue;
      // diff rounds: calling "something is off" is the win
      const partnerFaking = d.truth === "diff" || d.truth === "bothFaking" || partner.id === d.fakerId;
      const right = (d.votes[p.id] === "faking") === partnerFaking;
      if (right) {
        score(session, p.id, 100);
        if ((d.config || {}).maybeSeries === "on") {
          session.maybeWins = session.maybeWins || {};
          session.maybeWins[p.id] = num(session.maybeWins[p.id], 0) + 1;
        }
      }
    }
  });
  const right = {};
  for (const pl of session.players) {
    const partner = session.players.find((x) => x.id !== pl.id);
    const partnerFaking = d.truth === "diff" || d.truth === "bothFaking" || (partner && partner.id === d.fakerId);
    right[pl.id] = (d.votes[pl.id] === "faking") === partnerFaking;
  }
  endRound(session, {
    truth: d.truth, word: d.item, wordB: d.itemB || null, votes: d.votes, right,
    fakerId: d.fakerId, fakerName: nameOf(session, d.fakerId),
    series: (d.config || {}).maybeSeries === "on" ? { ...(session.maybeWins || {}) } : null,
  });
}

// vote options are picked by number only. an author id is
// public in room state, so accepting one would let a crafted
// client vote for a person instead of the anonymous option
function optionAt(options, value) {
  if (!Number.isInteger(value) && !/^\d+$/.test(String(value))) return null;
  return options[Number(value)] || null;
}

function buildVoteOptions(session) {
  const d = session.data;
  if (session.gameId === "caption") {
    d.options = shuffle(Object.entries(d.submissions).map(([id, text]) => ({ id, text, name: nameOf(session, id) })));
  } else {
    d.options = shuffle([
      ...Object.entries(d.submissions).map(([id, text]) => ({ id, text, name: nameOf(session, id), real: false })),
      { id: "real", text: d.prompt.a, name: "", real: true },
    ]);
  }
  // each player privately learns which option is theirs, so the
  // public list can stay anonymous and own-vote can be blocked
  d.secrets = d.secrets || {};
  for (const p of session.players) {
    const index = d.options.findIndex((o) => o.id === p.id);
    if (index >= 0) d.secrets[p.id] = { optionIndex: index };
  }
  d.phase = "vote";
  armAnswerTimer(session);
}

// caption ends when main votes are in and, if the audience
// crown is on, every crown vote is in too
function captionDone(session) {
  const d = session.data;
  if (!allIn(session, d.votes)) return false;
  if ((d.config || {}).captionAudience === "on") return allIn(session, d.crownVotes || {});
  return true;
}

function finishCaption(session) {
  const d = session.data;
  const top = topVoted(d.votes);
  // tied top captions share the win, leavers cannot win
  const winners = top.winners.filter((id) => player(session, id));
  // audience crown: a second, extra vote for the crowd favourite
  const crownTop = topVoted(d.crownVotes || {});
  const crownIds = (d.config || {}).captionAudience === "on"
    ? crownTop.winners.filter((id) => player(session, id)) : [];
  scoreOnce(session, () => {
    for (const id of winners) { score(session, id, 100); bumpStat(session, id, "caption"); }
    for (const id of crownIds) score(session, id, 50);
  });
  endRound(session, {
    winnerId: winners[0] || "", winnerIds: winners, tied: winners.length > 1,
    crownIds, crownVotes: d.crownVotes || {},
    options: d.options, votes: d.votes, prompt: d.prompt,
  });
}

function finishLie(session) {
  const d = session.data;
  scoreOnce(session, () => {
    for (const [voter, target] of Object.entries(d.votes)) {
      if (target === "real") { score(session, voter, 100); bumpStat(session, voter, "sharp"); }
      else if (target !== voter) { score(session, target, 50); bumpStat(session, target, "liar"); }
    }
  });
  const top = topVoted(d.votes);
  const winners = top.winners.filter((id) => id !== "real" && player(session, id));
  endRound(session, {
    options: d.options, votes: d.votes, prompt: d.prompt,
    winnerIds: winners, tied: winners.length > 1,
  });
}

function finishMostLikely(session) {
  const d = session.data;
  const top = topVoted(d.votes);
  const winners = top.winners.filter((id) => player(session, id));
  scoreOnce(session, () => {
    for (const id of winners) { score(session, id, 50); bumpStat(session, id, "crowned"); }
    for (const [voter, target] of Object.entries(d.votes)) {
      if (winners.includes(target)) score(session, voter, 25);
    }
  });
  endRound(session, {
    winnerId: winners[0] || "", winnerIds: winners, tied: winners.length > 1,
    votes: d.votes, prompt: d.prompt,
  });
}

function finishTwoTruths(session) {
  const d = session.data;
  // story reveal: votes are in, but the lie stays hidden
  // until the subject tells the story behind it
  if ((d.config || {}).storyReveal === "on" && d.phase !== "story" && !d.storyDone) {
    d.phase = "story";
    dropDeadline(session);
    return;
  }
  scoreOnce(session, () => {
    let fooled = 0;
    for (const [voter, idx] of Object.entries(d.votes)) {
      const bet = [0, 25, 50].includes(num((d.bets || {})[voter])) ? num(d.bets[voter]) : 0;
      if (idx === d.lieIndex) { score(session, voter, 100 + bet); bumpStat(session, voter, "sharp"); }
      else { fooled += 1; if (bet) score(session, voter, -bet); }
    }
    score(session, d.subjectId, fooled * 50);
    if (fooled) bumpStat(session, d.subjectId, "liar", fooled);
  });
  // everyone who spotted the lie shares the win
  const winners = Object.entries(d.votes)
    .filter(([voter, idx]) => idx === d.lieIndex && player(session, voter))
    .map(([voter]) => voter);
  endRound(session, {
    subjectId: d.subjectId, subjectName: nameOf(session, d.subjectId),
    statements: d.statements, lieIndex: d.lieIndex, votes: d.votes,
    bets: d.bets || {}, starter: d.starter || null, story: d.story || "",
    winnerIds: winners, tied: winners.length > 1,
  });
}

function finishKnowMe(session) {
  const d = session.data;
  const [a, b] = session.players;
  if (!a || !b || !d.submissions[a.id] || !d.submissions[b.id]) return;
  const aRight = guessMatches(d.submissions[a.id].guess, [d.submissions[b.id].answer]);
  const bRight = guessMatches(d.submissions[b.id].guess, [d.submissions[a.id].answer]);
  scoreOnce(session, () => {
    if (aRight) { score(session, a.id, 100); bumpStat(session, a.id, "know"); }
    if (bRight) { score(session, b.id, 100); bumpStat(session, b.id, "know"); }
    session.compat.total += 2;
    session.compat.matches += (aRight ? 1 : 0) + (bRight ? 1 : 0);
  });
  endRound(session, { prompt: d.prompt, submissions: d.submissions, right: { [a.id]: aRight, [b.id]: bRight } });
}

// no points here, there is no wrong pick. match % and
// the streak are the score, history shows every round
function commitWouldRather(session, result) {
  if (result.committed) return;
  result.committed = true;
  session.compat = session.compat || { matches: 0, total: 0 };
  session.compat.total += 1;
  if (result.same) {
    session.compat.matches += 1;
    session.streak = num(session.streak, 0) + 1;
  } else session.streak = 0;
  session.wyrHistory = session.wyrHistory || [];
  session.wyrHistory.push({
    round: session.round, prompt: result.prompt,
    picks: result.submissions, predicts: result.predicts,
    predictRight: result.predictRight, same: result.same,
    matches: session.compat.matches, total: session.compat.total,
    streak: session.streak,
  });
  result.history = session.wyrHistory;
  result.matches = session.compat.matches;
  result.total = session.compat.total;
  result.streak = session.streak;
}

function finishWouldRather(session) {
  const d = session.data;
  const entries = Object.entries(d.submissions || {});
  if (entries.length < 2) return;
  const pickOf = (v) => (v && typeof v === "object" ? v.pick : v);
  const picks = entries.map(([, v]) => pickOf(v));
  const plain = Object.fromEntries(entries.map(([id, v]) => [id, pickOf(v)]));
  const predicts = Object.fromEntries(entries
    .filter(([, v]) => v && typeof v === "object" && v.predict)
    .map(([id, v]) => [id, v.predict]));
  const predictRight = {};
  for (const [pid, guess] of Object.entries(predicts)) {
    const partner = entries.find(([id]) => id !== pid);
    predictRight[pid] = !!partner && guess === pickOf(partner[1]);
  }
  const result = { prompt: d.prompt, submissions: plain, predicts, predictRight, same: picks[0] === picks[1] };
  if ((d.config || {}).wyrDefend === "on" && d.phase !== "defend") {
    // hold compat/history back too, or the scoreboard
    // would give the answer away during the defend talk
    d.pendingResult = result;
    d.phase = "defend";
    d.endsAt = Date.now() + 10000;
    return;
  }
  commitWouldRather(session, result);
  endRound(session, result);
}

// flags: friends get majority-match points (the room judged
// it, strict majority only, tie pays nobody). partner gets
// compat + streak, no points: two people have no majority
function finishRedGreen(session) {
  const d = session.data;
  const votes = { ...(d.votes || {}) };
  const entries = Object.entries(votes).filter(([id]) => player(session, id));
  if (!entries.length) { endRound(session, { skipped: true }); return; }
  const red = entries.filter(([, v]) => v === "red").length;
  const green = entries.filter(([, v]) => v === "green").length;
  const majority = red > green ? "red" : green > red ? "green" : "";
  const same = red === 0 || green === 0;
  scoreOnce(session, () => {
    if (session.path === "partner") {
      session.compat = session.compat || { matches: 0, total: 0 };
      session.compat.total += 1;
      if (same) {
        session.compat.matches += 1;
        session.streak = num(session.streak, 0) + 1;
      } else session.streak = 0;
    } else if (majority) {
      for (const [id, v] of entries) {
        if (v === majority) { score(session, id, 50); bumpStat(session, id, "sharp"); }
      }
    }
    session.flagHistory = session.flagHistory || [];
    session.flagHistory.push({
      round: session.round, prompt: d.prompt, votes, red, green,
      majority, same, streak: num(session.streak, 0),
      matches: session.compat ? num(session.compat.matches, 0) : 0,
      total: session.compat ? num(session.compat.total, 0) : 0,
    });
  });
  const result = {
    prompt: d.prompt, votes, red, green, majority, same,
    deck: d.deck, history: session.flagHistory,
    matches: session.compat ? num(session.compat.matches, 0) : 0,
    total: session.compat ? num(session.compat.total, 0) : 0,
    streak: num(session.streak, 0),
  };
  // reveal + talk first, result card after. reveal is public
  // on purpose, the split is the discussion starter
  if ((d.config || {}).flagDiscuss === "on" && d.phase !== "reveal") {
    d.reveal = result;
    d.phase = "reveal";
    d.endsAt = Date.now() + (num((d.config || {}).discussSecs, 60) || 60) * 1000;
    feed(session, "🚩", "Flags revealed — talk it out", "ফ্ল্যাগ খুলেছে — আড্ডায় বোঝাও");
    return;
  }
  endRound(session, result);
}

// mind match: no points, match % + streak is the result
function finishMindMatch(session, judged) {
  const d = session.data;
  const subs = { ...(d.submissions || {}) };
  const words = session.players.map((pl) => String(subs[pl.id] || ""));
  let matched;
  if (typeof judged === "boolean") matched = judged;
  else {
    if (words.length < 2 || !words[0] || !words[1]) { endRound(session, { skipped: true }); return; }
    matched = normalize(words[0]) === normalize(words[1]) || guessMatches(words[0], [words[1]]);
  }
  scoreOnce(session, () => {
    session.compat = session.compat || { matches: 0, total: 0 };
    session.compat.total += 1;
    if (matched) {
      session.compat.matches += 1;
      session.streak = num(session.streak, 0) + 1;
      for (const pl of session.players) bumpStat(session, pl.id, "know");
    } else session.streak = 0;
    session.mindHistory = session.mindHistory || [];
    session.mindHistory.push({
      round: session.round, prompt: d.prompt, submissions: subs,
      matched, streak: num(session.streak, 0),
      matches: num(session.compat.matches, 0), total: num(session.compat.total, 0),
    });
  });
  endRound(session, {
    prompt: d.prompt, submissions: subs, matched,
    spoken: typeof judged === "boolean",
    history: session.mindHistory,
    matches: num(session.compat.matches, 0), total: num(session.compat.total, 0),
    streak: num(session.streak, 0),
  });
}

function openJustOneGuess(session) {
  const d = session.data;
  const clues = Object.entries(d.submissions).map(([id, text]) => ({ id, text }));
  d.surviving = survivingClues(clues);
  d.cancelledCount = clues.length - d.surviving.length;
  d.phase = "guess";
  armAnswerTimer(session);
}

// after someone leaves mid-round, move on if everyone left is done
function settleProgress(session) {
  const d = session.data;
  if (session.phase !== "play" || !d || d.phase === "roundEnd") return;
  const ready = () => {
    if (!allIn(session, d.ready)) return;
    if (d.clueMode === "type") { d.phase = "clues"; dropDeadline(session); }
    else enterDiscuss(session);
  };
  switch (session.gameId) {
    case "faking":
      if (d.phase === "secret") ready();
      else if (d.phase === "clues" && allIn(session, d.submissions)) { d.phase = "vote"; dropDeadline(session); }
      else if (d.phase === "vote" && allIn(session, d.votes)) tallyFakingVotes(session);
      break;
    case "maybe":
      if (d.phase === "secret") ready();
      else if (d.phase === "clues" && allIn(session, d.submissions)) { d.phase = "call"; dropDeadline(session); }
      else if (d.phase === "call" && allIn(session, d.votes)) finishMaybe(session);
      break;
    case "secret":
      if (d.phase === "secret" && allIn(session, d.ready)) { d.phase = "play"; armAnswerTimer(session); }
      break;
    case "justone":
      if (d.phase === "clues" && allIn(session, d.submissions, d.guesserId)) openJustOneGuess(session);
      break;
    case "caption":
      if (d.phase === "input" && allIn(session, d.submissions)) buildVoteOptions(session);
      else if (d.phase === "vote" && captionDone(session)) finishCaption(session);
      break;
    case "lie":
      if (d.phase === "input" && allIn(session, d.submissions)) buildVoteOptions(session);
      else if (d.phase === "vote" && allIn(session, d.votes)) finishLie(session);
      break;
    case "mostlikely":
      if (d.phase === "vote" && allIn(session, d.votes)) finishMostLikely(session);
      break;
    case "twotruths":
      if (d.phase === "vote" && allIn(session, d.votes, d.subjectId)) finishTwoTruths(session);
      break;
    case "knowme":
      if (d.phase === "input" && session.players.length >= 2 && allIn(session, d.submissions)) finishKnowMe(session);
      break;
    case "deeptalk":
      if (d.phase === "input" && allIn(session, d.submissions)) {
        endRound(session, { prompt: d.prompt, submissions: d.submissions });
      }
      break;
    case "wouldrather":
      if (d.phase === "pick" && session.players.length >= 2 && allIn(session, d.submissions)) finishWouldRather(session);
      break;
    case "redgreen":
      if (d.phase === "vote" && allIn(session, d.votes)) finishRedGreen(session);
      break;
    case "mindmatch":
      if (d.phase === "input" && session.players.length >= 2 && allIn(session, d.submissions)) finishMindMatch(session);
      break;
  }
}

// remove a player and keep the game playable for everyone else
// a leaver takes their votes and submissions with them, and
// votes cast for them stop counting too
function purgePlayer(session, targetId) {
  const d = session.data || {};
  for (const key of ["submissions", "votes", "ready", "secrets", "claims", "wrong", "crownVotes", "bets"]) {
    if (d[key]) delete d[key][targetId];
  }
  if (d.votes) {
    for (const [voter, target] of Object.entries(d.votes)) {
      if (target === targetId) delete d.votes[voter];
    }
  }
  // crown votes point at the caption author too
  if (d.crownVotes) {
    for (const [voter, target] of Object.entries(d.crownVotes)) {
      if (target === targetId) delete d.crownVotes[voter];
    }
  }
  if (d.claims) {
    for (const claim of Object.values(d.claims)) {
      if (claim && claim.caughtBy === targetId) claim.caughtBy = "";
    }
  }
  if (Array.isArray(d.options)) {
    d.options = d.options.filter((o) => o.id !== targetId);
    // option numbers shifted, refresh who owns which
    d.secrets = d.secrets || {};
    for (const p of session.players) {
      const index = d.options.findIndex((o) => o.id === p.id);
      if (index >= 0) d.secrets[p.id] = { optionIndex: index };
      else if (d.secrets[p.id] && d.secrets[p.id].optionIndex !== undefined) delete d.secrets[p.id];
    }
  }
  if (Array.isArray(d.surviving)) {
    d.surviving = d.surviving.filter((c) => c.id !== targetId);
  }
  if (d.lastWrong === targetId) d.lastWrong = "";
  if (Array.isArray(d.speakingOrder)) d.speakingOrder = d.speakingOrder.filter((id) => id !== targetId);
  if (session.bombHearts) delete session.bombHearts[targetId];
  if (session.bombTeams) delete session.bombTeams[targetId];
  if (d.hearts) delete d.hearts[targetId];
  if (d.teams) delete d.teams[targetId];
}

function removePlayer(session, targetId) {
  const target = player(session, targetId);
  if (!target) return null;
  const d = session.data || {};
  session.players = session.players.filter((p) => p.id !== targetId);
  if (session.againVotes) delete session.againVotes[targetId];
  purgePlayer(session, targetId);
  feed(session, "🚪", target.name + " left the room", target.name + " রুম ছেড়ে গেছে");
  // host duty passes to the next player, the room is not orphaned
  if (session.hostId === targetId && session.players.length) {
    session.hostId = session.players[0].id;
    session.players.forEach((p) => { p.host = p.id === session.hostId; });
    feed(session, "👑", session.players[0].name + " is host now", session.players[0].name + " এখন হোস্ট");
  }
  if (session.phase === "config" && session.players.length < minPlayers(session)) {
    // not enough left to start: reopen the lobby for joiners
    session.phase = "lobby";
    session.locked = false;
    session.data = {};
    return target;
  }
  // at roundEnd the result still shows; nextRound re-checks
  // the minimum before starting anything new
  if (session.phase !== "play" || d.phase === "roundEnd") return target;
  if (session.players.length < minPlayers(session)) {
    // not enough people left to keep playing this game
    dropDeadline(session);
    session.phase = "results";
    feed(session, "🏆", "Game finished", "খেলা শেষ");
    return target;
  }
  // a key role walking out ends or reassigns the round cleanly
  if (session.gameId === "faking" && d.phase !== "roundEnd") {
    if (Array.isArray(d.fakerIds)) d.fakerIds = d.fakerIds.filter((id) => id !== targetId);
    if (d.mrWhiteId === targetId) d.mrWhiteId = "";
    if (d.guesserId === targetId && d.phase === "lastGuess") {
      finishFaking(session, false);
      return target;
    }
    if (!(d.fakerIds || []).length && !d.mrWhiteId) {
      d.caught = false;
      endRound(session, {
        fakerId: targetId, fakerName: target.name, fakerIds: [], fakerNames: [],
        caught: false, item: d.item, mode: d.mode, category: d.category,
        lastGuessRight: false, votes: d.votes, left: true,
      });
      return target;
    }
    if (d.fakerId === targetId) d.fakerId = (d.fakerIds || [])[0] || "";
  }
  if (session.gameId === "justone" && d.guesserId === targetId) {
    endRound(session, { right: false, word: d.word, guess: "" });
    return target;
  }
  if (session.gameId === "twotruths" && d.subjectId === targetId) {
    endRound(session, {
      subjectId: targetId, subjectName: target.name,
      statements: d.statements || [], lieIndex: d.lieIndex, votes: d.votes,
    });
    return target;
  }
  if (session.gameId === "truthdare" && d.currentId === targetId) {
    d.currentId = "";
    d.card = null;
    d.choice = "";
    d.bottle = null;
    d.phase = "spin";
    dropDeadline(session);
  }
  if (session.gameId === "whoami" && d.turnId === targetId) {
    endRound(session, {
      turnId: targetId, turnName: target.name, card: (d.cards || {})[targetId],
      right: false, questions: (d.questions || []).length,
    });
    return target;
  }
  if (session.gameId === "forehead" && d.holderId === targetId) {
    endRound(session, { holderId: targetId, holderName: target.name, correctCount: d.correctCount || 0 });
    return target;
  }
  if (session.gameId === "bomb" && d.holderId === targetId && session.players.length) {
    const alive = session.players.filter((pl) => !d.hearts || num(d.hearts[pl.id], 3) > 0);
    d.holderId = pick(alive.length ? alive : session.players).id;
  }
  settleProgress(session);
  return target;
}

// recap rows: a title for everyone, special awards where
// the counters say someone earned one
const AWARD_KEYS = [
  ["liar", "awardBestLiar"], ["crowned", "awardMostCrowned"],
  ["caption", "awardCaption"], ["mission", "awardMission"],
  ["sharp", "awardSharpEye"], ["fast", "awardFastFinger"],
  ["dare", "awardDareDevil"], ["know", "awardKnow"],
];
const FUN_TITLES = ["awardCha", "awardAdda", "awardNightOwl", "awardComeback"];
export function computeAwards(session) {
  const sorted = sortedPlayers(session.players || []);
  const stats = session.stats || {};
  const holder = {};
  for (const [key] of AWARD_KEYS) {
    let best = 0;
    for (const p of sorted) {
      const v = num((stats[p.id] || {})[key], 0);
      if (v > best) { best = v; holder[key] = p.id; }
    }
  }
  const compatPct = session.compat && session.compat.total
    ? Math.round((num(session.compat.matches, 0) / num(session.compat.total, 1)) * 100) : null;
  let funAt = 0;
  return sorted.map((p, i) => {
    const award = AWARD_KEYS.find(([key]) => holder[key] === p.id);
    let titleKey = award ? award[1] : "";
    if (!titleKey && session.path === "partner" && compatPct !== null && compatPct >= 80) titleKey = "awardCompat";
    if (!titleKey && pointsMatter(session) && i === 0) titleKey = "titleChampion";
    if (!titleKey && pointsMatter(session) && i === 1) titleKey = "titleRunner";
    if (!titleKey) { titleKey = FUN_TITLES[funAt % FUN_TITLES.length]; funAt += 1; }
    return {
      pid: p.id, name: p.name, avatar: p.avatar, score: num(p.score, 0),
      titleKey, awardKey: award ? award[1] : "", rank: i + 1,
    };
  });
}

// host skip / answer clock ran out: move the round on with
// whatever is already locked, never invent answers
export function forceAdvance(session) {
  const d = session.data || {};
  if (session.phase !== "play" || d.phase === "roundEnd") return false;
  session.paused = false;
  const endSkipped = () => endRound(session, { skipped: true });
  switch (d.phase) {
    case "countdown":
      if (session.gameId === "mindmatch") {
        // one phone shouts it, separate phones type it
        if (session.device === "one") { d.phase = "judge"; dropDeadline(session); }
        else { d.phase = "input"; armAnswerTimer(session); }
      } else {
        d.phase = session.device === "one" ? "hostPick" : "vote";
        armAnswerTimer(session);
      }
      return true;
    case "reveal":
      endRound(session, d.reveal || { skipped: true });
      delete d.reveal;
      return true;
    case "judge":
      endSkipped();
      return true;
    case "revealCountdown":
      endRound(session, d.pendingResult || { skipped: true });
      delete d.pendingResult;
      return true;
    case "defend":
      if (session.gameId === "wouldrather" && d.pendingResult) commitWouldRather(session, d.pendingResult);
      endRound(session, d.pendingResult || { skipped: true });
      delete d.pendingResult;
      return true;
    case "story":
      d.storyDone = true;
      finishTwoTruths(session);
      return true;
    case "subjectInput":
      endSkipped();
      return true;
    case "play":
      if (session.gameId === "secret") {
        const missions = {};
        for (const pl of session.players) {
          const secret = (d.secrets || {})[pl.id];
          if (secret && secret.mission) missions[pl.id] = secret.mission;
        }
        endRound(session, { claims: d.claims, missions });
      } else endSkipped();
      return true;
    case "card":
      endRound(session, { currentId: d.currentId, choice: d.choice, card: d.card, done: false });
      return true;
    case "secret":
      for (const p of session.players) d.ready[p.id] = true;
      if (session.gameId === "secret") { d.phase = "play"; armAnswerTimer(session); }
      else if (d.clueMode === "type") { d.phase = "clues"; dropDeadline(session); }
      else enterDiscuss(session);
      return true;
    case "discuss":
      // the discuss clock dies here, or the next timer tick
      // would force-advance the vote before anyone taps
      d.phase = session.gameId === "maybe" ? "call" : "vote";
      dropDeadline(session);
      return true;
    case "clues":
      if (session.gameId === "justone") {
        if (Object.keys(d.submissions || {}).length) openJustOneGuess(session);
        else endSkipped();
      } else {
        d.phase = session.gameId === "maybe" ? "call" : "vote";
        dropDeadline(session);
      }
      return true;
    case "input": {
      const count = Object.keys(d.submissions || {}).length;
      if (session.gameId === "mindmatch" && count >= 2) finishMindMatch(session);
      else if ((session.gameId === "caption" || session.gameId === "lie") && count >= 2) buildVoteOptions(session);
      else if (session.gameId === "knowme" && count >= 2) finishKnowMe(session);
      else if (session.gameId === "deeptalk" && count >= 2) {
        endRound(session, { prompt: d.prompt, submissions: d.submissions });
      } else endSkipped();
      return true;
    }
    case "vote": {
      if (!Object.keys(d.votes || {}).length) { endSkipped(); return true; }
      if (session.gameId === "faking") tallyFakingVotes(session);
      else if (session.gameId === "caption") finishCaption(session);
      else if (session.gameId === "lie") finishLie(session);
      else if (session.gameId === "mostlikely") finishMostLikely(session);
      else if (session.gameId === "redgreen") finishRedGreen(session);
      else if (session.gameId === "twotruths") finishTwoTruths(session);
      else endSkipped();
      return true;
    }
    case "call":
      if (Object.keys(d.votes || {}).length) finishMaybe(session);
      else endSkipped();
      return true;
    case "pick":
      if (Object.keys(d.submissions || {}).length >= 2) finishWouldRather(session);
      else endSkipped();
      return true;
    case "guess":
      if (session.gameId === "justone") endRound(session, { right: false, word: d.word, guess: "" });
      else if (session.gameId === "emoji") endRound(session, { winnerId: "", item: d.item });
      else endSkipped();
      return true;
    case "lastGuess":
      finishFaking(session, false);
      return true;
    default:
      endSkipped();
      return true;
  }
}

export function applyAction(session, action) {
  if (!session || !action || typeof action.type !== "string") return { error: "bad" };
  session.data = session.data || {};
  const d = session.data;
  const pid = action.playerId;
  const value = action.value;
  const isHost = pid === session.hostId;
  const inGame = !!player(session, pid);
  const text = (v, max) => String(v ?? "").trim().slice(0, max);

  switch (action.type) {
    case "join": {
      if (session.locked || session.joinLock || session.phase !== "lobby") return { error: "locked" };
      if (Date.now() > session.expiresAt) return { error: "expired" };
      if (session.players.length >= session.maxPlayers) return { error: "full" };
      const raw = action.player || {};
      if (!String(raw.name || "").trim()) return { error: "name" };
      // never trust the joining phone: fresh score, no host flag,
      // plain id and a known avatar only. reserved ids are
      // refused too: "__proto__" as a seat id reads as already
      // ready/voted in every plain-object map the engine keeps
      const wantedId = String(raw.id || "");
      const id = /^[A-Za-z0-9_-]{4,40}$/.test(wantedId)
        && !["__proto__", "constructor", "prototype"].includes(wantedId)
        ? wantedId : makeId();
      if (player(session, id)) return { error: "dup" };
      // one phone, one seat: a second seat under the same uid
      // could vote and submit twice. demo tabs carry no uid
      const uid = String(raw.uid || "").slice(0, 64);
      if (uid && session.players.some((pl) => pl.uid === uid)) return { error: "dup" };
      const p = {
        id,
        name: uniqueName(raw.name, session.players),
        avatar: cleanAvatar(raw.avatar, pick(POSTER_AVATARS).id),
        score: 0,
        host: false,
        uid,
      };
      session.players.push(p);
      feed(session, "👋", p.name + " joined the room", p.name + " রুমে জয়েন করেছে");
      return { ok: true };
    }
    case "kick": {
      if (!isHost) return { error: "host" };
      if (value === session.hostId || !player(session, value)) return { error: "bad" };
      // mid-round partner kick would kill the pair game;
      // the host can still leave, or kick from the lobby
      if (session.path === "partner" && session.phase === "play") return { error: "partner" };
      removePlayer(session, value);
      return { ok: true };
    }
    case "leave": {
      if (!inGame) return { error: "bad" };
      removePlayer(session, pid);
      return { ok: true };
    }
    case "toConfig": {
      if (!isHost || session.phase !== "lobby") return { error: "host" };
      if (session.players.length < minPlayers(session)) return { error: "min" };
      session.phase = "config";
      session.locked = true;
      return { ok: true };
    }
    case "config": {
      if (!isHost || session.phase !== "config") return { error: "host" };
      if (session.players.length < minPlayers(session)) return { error: "min" };
      const game = gameById(session.gameId);
      if (!game || !game.paths.includes(session.path)) return { error: "path" };
      const cfg = cleanConfig(value || {}, session);
      // an empty custom list is a mistake to fix, not a
      // silent fall back to some other pack
      if (session.gameId === "faking" && cfg.pack === "custom" && !parseCustomWords(cfg.customWords).length) {
        return { error: "customWords" };
      }
      applyConfig(session, cfg);
      return { ok: true };
    }
    case "next": {
      // only from a finished round, so a double tap cannot skip one
      if (!isHost || session.phase !== "play" || d.phase !== "roundEnd") return { error: "host" };
      nextRound(session);
      return { ok: true };
    }
    case "rematch": {
      if (!isHost || session.phase !== "results") return { error: "host" };
      rematch(session);
      return { ok: true };
    }
    case "react": {
      if (!inGame || !REACTIONS.includes(value)) return { error: "bad" };
      session.reactAt = session.reactAt || {};
      if (Date.now() - (session.reactAt[pid] || 0) < 1200) return { error: "slow" };
      session.reactAt[pid] = Date.now();
      session.reactions = session.reactions || [];
      session.reactions.push({ id: makeId("r"), pid, icon: value, at: Date.now() });
      if (session.reactions.length > 24) session.reactions = session.reactions.slice(-24);
      feed(session, value, nameOf(session, pid) + " reacted", nameOf(session, pid) + " রিঅ্যাক্ট দিয়েছে");
      return { ok: true };
    }
    case "chat": {
      // room-only, ephemeral, host can switch it off for
      // guests. sender name comes from the room, never
      // from the message itself
      if (!inGame) return { error: "bad" };
      if (session.chatOn === false && !isHost) return { error: "chatOff" };
      const phrase = value && QUICK_PHRASES.includes(value.phrase) ? value.phrase : "";
      const msgText = cleanChatText(value && value.text);
      if (!phrase && !msgText) return { error: "bad" };
      session.chatAt = session.chatAt || {};
      if (Date.now() - (session.chatAt[pid] || 0) < CHAT_RATE_MS) return { error: "slow" };
      session.chatAt[pid] = Date.now();
      session.chat = session.chat || [];
      session.chat.push({
        id: makeId("c"), pid, name: nameOf(session, pid),
        text: phrase ? "" : msgText, phrase, at: Date.now(),
      });
      if (session.chat.length > CHAT_MAX_MSGS) session.chat = session.chat.slice(-CHAT_MAX_MSGS);
      return { ok: true };
    }
    case "chatToggle": {
      if (!isHost) return { error: "host" };
      session.chatOn = !!value;
      return { ok: true };
    }
    case "lockRoom": {
      if (!isHost) return { error: "host" };
      session.joinLock = !!value;
      feed(session, session.joinLock ? "🔒" : "🔓",
        session.joinLock ? "Room locked" : "Room unlocked",
        session.joinLock ? "রুম লক করা হয়েছে" : "রুম খুলে দেওয়া হয়েছে");
      return { ok: true };
    }
    case "transferHost": {
      if (!isHost || value === session.hostId || !player(session, value)) return { error: "bad" };
      session.hostId = value;
      session.players.forEach((pl) => { pl.host = pl.id === value; });
      feed(session, "👑", nameOf(session, value) + " is host now", nameOf(session, value) + " এখন হোস্ট");
      return { ok: true };
    }
    case "avatar": {
      if (!inGame || !isAvatarValue(value)) return { error: "bad" };
      player(session, pid).avatar = value;
      return { ok: true };
    }
    case "configPreview": {
      // guests watch the host pick settings, live. custom
      // words stay on the host phone until the round deals
      if (!isHost || session.phase !== "config") return { error: "host" };
      const preview = cleanConfig(value || {}, session);
      delete preview.customWords; delete preview.customPrompts;
      session.configPreview = preview;
      return { ok: true };
    }
    case "againVote": {
      if (!inGame || session.phase !== "results") return { error: "phase" };
      if (value !== "again" && value !== "change") return { error: "bad" };
      session.againVotes = session.againVotes || {};
      session.againVotes[pid] = value;
      return { ok: true };
    }
    case "changeGame": {
      if (!isHost || (session.phase !== "results" && session.phase !== "lobby")) return { error: "host" };
      const game = gameById(value);
      if (!game || !game.paths.includes(session.path)) return { error: "path" };
      if (session.players.length > game.max) return { error: "full" };
      session.gameId = game.id;
      session.maxPlayers = session.path === "partner" ? 2
        : Math.max(game.min, Math.min(game.max, session.maxPlayers || 8));
      session.phase = "lobby";
      session.locked = false;
      session.joinLock = false;
      session.round = 0;
      session.data = {};
      session.configPreview = null;
      session.players.forEach((pl) => { pl.score = 0; });
      session.compat = { matches: 0, total: 0 };
      session.streak = 0;
      session.wyrHistory = [];
      session.flagHistory = [];
      session.mindHistory = [];
      session.tdTurns = {};
      session.maybeWins = {};
      session.justScore = 0;
      session.bombHearts = {};
      session.bombTeams = {};
      session.stats = {};
      session.againVotes = {};
      session.paused = false;
      feed(session, "🎲", "Next game: " + game.name.en, "পরের গেম: " + game.name.bn);
      return { ok: true };
    }
    case "skip": {
      if (!isHost) return { error: "host" };
      return forceAdvance(session) ? { ok: true } : { error: "phase" };
    }
    case "pause": {
      if (!isHost || session.phase !== "play") return { error: "host" };
      const want = !!value;
      if (want === !!session.paused) return { ok: true };
      session.paused = want;
      if (want) session.pausedAt = Date.now();
      else {
        // shift every live clock by the paused stretch
        const delta = Date.now() - num(session.pausedAt, Date.now());
        if (d.endsAt) d.endsAt = num(d.endsAt, 0) + delta;
        if (d.explodeAt) d.explodeAt = num(d.explodeAt, 0) + delta;
        session.pausedAt = 0;
      }
      return { ok: true };
    }
    case "answerTimeUp": {
      if (!isHost || session.paused) return { error: "host" };
      if (!d.endsAt || Date.now() < num(d.endsAt, 0)) return { error: "early" };
      return forceAdvance(session) ? { ok: true } : { error: "phase" };
    }
  }

  // everything below is a move inside a live round, and
  // only from someone actually in the room
  if (!inGame) return { error: "bad" };
  if (session.phase !== "play" || d.phase === "roundEnd") return { error: "phase" };
  if (session.paused) return { error: "paused" };

  switch (session.gameId) {
    case "faking": {
      if (action.type === "ready" && d.phase === "secret") {
        d.ready[pid] = true;
        if (allIn(session, d.ready)) {
          if (d.clueMode === "type") { d.phase = "clues"; dropDeadline(session); }
          else enterDiscuss(session);
        }
      } else if (action.type === "clue" && d.phase === "clues" && text(value, 80) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 80);
        feed(session, "💬", nameOf(session, pid) + ": " + d.submissions[pid], nameOf(session, pid) + ": " + d.submissions[pid]);
        if (allIn(session, d.submissions)) { d.phase = "vote"; dropDeadline(session); }
      } else if (action.type === "toVote" && d.phase === "discuss" && isHost) {
        d.phase = "vote";
        dropDeadline(session);
      } else if (action.type === "vote" && d.phase === "vote" && value !== pid && player(session, value) && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) tallyFakingVotes(session);
      } else if (action.type === "lastGuess" && d.phase === "lastGuess" && pid === (d.guesserId || d.fakerId) && text(value, 80)) {
        finishFaking(session, guessMatches(value, [d.item.en, d.item.bn]));
      } else return { error: "phase" };
      break;
    }
    case "maybe": {
      if (action.type === "ready" && d.phase === "secret") {
        d.ready[pid] = true;
        if (allIn(session, d.ready)) {
          if (d.clueMode === "type") { d.phase = "clues"; dropDeadline(session); }
          else enterDiscuss(session);
        }
      } else if (action.type === "clue" && d.phase === "clues" && text(value, 80) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 80);
        feed(session, "💬", nameOf(session, pid) + ": " + d.submissions[pid], nameOf(session, pid) + ": " + d.submissions[pid]);
        if (allIn(session, d.submissions)) { d.phase = "call"; dropDeadline(session); }
      } else if (action.type === "toVote" && d.phase === "discuss" && isHost) {
        // same as faking: the discuss clock must not run
        // invisibly into the call phase
        d.phase = "call";
        dropDeadline(session);
      } else if (action.type === "call" && d.phase === "call" && (value === "faking" || value === "real") && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) finishMaybe(session);
      } else return { error: "phase" };
      break;
    }
    case "secret": {
      if (action.type === "ready" && d.phase === "secret") {
        d.ready[pid] = true;
        if (allIn(session, d.ready)) { d.phase = "play"; armAnswerTimer(session); }
      } else if (action.type === "claim" && d.phase === "play" && !d.claims[pid]) {
        d.claims[pid] = { status: "pending", caughtBy: "" };
        feed(session, "🕵️", nameOf(session, pid) + " claims a mission!", nameOf(session, pid) + " মিশন শেষের দাবি করেছে!");
      } else if (action.type === "caught" && d.phase === "play" && value !== pid
        && d.claims[value] && d.claims[value].status === "pending") {
        d.claims[value].status = "challenged";
        d.claims[value].caughtBy = pid;
        feed(session, "🚨", nameOf(session, pid) + " says caught!", nameOf(session, pid) + " বলছে ধরা পড়েছে!");
      } else if (action.type === "settle" && d.phase === "play" && value && value.targetId !== pid
        && d.claims[value.targetId] && d.claims[value.targetId].status !== "settled"
        && (session.players.length <= 2 || d.claims[value.targetId].caughtBy !== pid)) {
        // anyone except the claimer can settle, so a host who
        // claims is not stuck waiting on themselves
        const claim = d.claims[value.targetId];
        claim.status = "settled";
        claim.counted = !!value.counted;
        if (value.counted) { score(session, value.targetId, 100); bumpStat(session, value.targetId, "mission"); }
        else if (claim.caughtBy) { score(session, claim.caughtBy, 50); bumpStat(session, claim.caughtBy, "sharp"); }
        feed(session, value.counted ? "✅" : "❌",
          nameOf(session, value.targetId) + (value.counted ? " mission complete" : " mission caught"),
          nameOf(session, value.targetId) + (value.counted ? " মিশন শেষ" : " মিশন ধরা পড়েছে"));
      } else if (action.type === "endMissions" && d.phase === "play" && isHost) {
        const missions = {};
        for (const p of session.players) {
          const secret = (d.secrets || {})[p.id];
          if (secret && secret.mission) missions[p.id] = secret.mission;
        }
        if ((d.config || {}).secretReveal === "on") {
          // 3-2-1 before every mission is shown
          d.pendingResult = { claims: d.claims, missions };
          d.phase = "revealCountdown";
          d.endsAt = Date.now() + 3000;
        } else endRound(session, { claims: d.claims, missions });
      } else if (action.type === "revealDone" && d.phase === "revealCountdown" && isHost
        && Date.now() >= num(d.endsAt, 0) - 250) {
        endRound(session, d.pendingResult || { claims: d.claims, missions: {} });
        delete d.pendingResult;
      } else return { error: "phase" };
      break;
    }
    case "forehead": {
      const judge = session.players.find((p) => p.id !== d.holderId);
      // the holder never judges their own card, and nothing
      // counts after the clock runs out
      const inTime = !d.endsAt || Date.now() <= num(d.endsAt, 0);
      const canJudge = inTime && pid !== d.holderId
        && (session.device === "one" || (judge && pid === judge.id));
      if (action.type === "correct" && d.phase === "play" && canJudge) {
        d.correctCount += 1;
        score(session, d.holderId, 20);
        bumpStat(session, d.holderId, "fast");
        d.word = fresh(session, "fore", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.forehead[(d.config && d.config.pack) || "bd"] || CONTENT.forehead.bd);
        dealForeheadSecrets(session);
      } else if (action.type === "passWord" && d.phase === "play" && canJudge
        && (d.passesLeft === undefined || d.passesLeft !== 0)) {
        if (d.passesLeft > 0) d.passesLeft -= 1;
        d.word = fresh(session, "fore", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.forehead[(d.config && d.config.pack) || "bd"] || CONTENT.forehead.bd);
        dealForeheadSecrets(session);
      } else if (action.type === "timeUp" && d.phase === "play" && isHost) {
        endRound(session, { holderId: d.holderId, holderName: nameOf(session, d.holderId), correctCount: d.correctCount });
      } else return { error: "phase" };
      break;
    }
    case "bomb": {
      if (action.type === "passBomb" && d.phase === "play" && pid === d.holderId) {
        const ids = session.players.map((p) => p.id)
          .filter((id) => id !== d.holderId && (!d.hearts || num(d.hearts[id], 3) > 0));
        if (ids.length) d.holderId = pick(ids);
      } else if (action.type === "explode" && d.phase === "play" && isHost
        && d.explodeAt && Date.now() >= num(d.explodeAt, 0)) {
        // only the engine clock blows the bomb, not an early tap
        if (d.bombMode === "hearts") {
          session.bombHearts = session.bombHearts || {};
          session.bombHearts[d.holderId] = Math.max(0, num(session.bombHearts[d.holderId], 3) - 1);
          d.hearts = { ...session.bombHearts };
          const alive = session.players.filter((pl) => num(session.bombHearts[pl.id], 3) > 0);
          feed(session, "💥", nameOf(session, d.holderId) + " lost a heart",
            nameOf(session, d.holderId) + " একটা হার্ট হারিয়েছে");
          if (alive.length > 1) {
            // round keeps going: new category, new fuse
            d.category = fresh(session, "bomb", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.bomb);
            d.holderId = pick(alive).id;
            const fuse = { calm: [45, 30], normal: [20, 25], fast: [10, 15] }[(d.config || {}).bombFuse || "normal"];
            d.explodeAt = Date.now() + (fuse[0] + Math.random() * fuse[1]) * 1000;
            break;
          }
          const winner = alive[0];
          scoreOnce(session, () => { if (winner) score(session, winner.id, 150); });
          endRound(session, {
            loserId: d.holderId, loserName: nameOf(session, d.holderId),
            winnerId: winner ? winner.id : "", hearts: d.hearts, category: d.category,
          });
        } else if (d.bombMode === "teams") {
          const loserTeam = (d.teams || {})[d.holderId] || "a";
          scoreOnce(session, () => {
            for (const pl of session.players) {
              if ((d.teams || {})[pl.id] !== loserTeam) score(session, pl.id, 50);
            }
          });
          endRound(session, {
            loserId: d.holderId, loserName: nameOf(session, d.holderId),
            loserTeam, teams: d.teams, category: d.category,
          });
        } else {
          scoreOnce(session, () => {
            for (const p of session.players) if (p.id !== d.holderId) score(session, p.id, 50);
          });
          endRound(session, { loserId: d.holderId, loserName: nameOf(session, d.holderId), category: d.category });
        }
      } else return { error: "phase" };
      break;
    }
    case "justone": {
      const clueWord = normalize(text(value, 30).split(/\s+/)[0]);
      const answerWords = [...normalize((d.word || {}).en).split(" "), ...normalize((d.word || {}).bn).split(" ")];
      if (action.type === "clue" && d.phase === "clues" && pid !== d.guesserId && text(value, 30) && d.submissions[pid] === undefined
        && clueWord && !answerWords.includes(clueWord)) {
        // the clue cannot just be the word itself
        d.submissions[pid] = text(value, 30).split(/\s+/)[0];
        if (allIn(session, d.submissions, d.guesserId)) openJustOneGuess(session);
      } else if (action.type === "guess" && d.phase === "guess" && pid === d.guesserId && text(value, 60)) {
        const right = guessMatches(value, [d.word.en, d.word.bn]);
        if (right) {
          session.justScore = num(session.justScore, 0) + 1;
          scoreOnce(session, () => bumpStat(session, pid, "sharp"));
        }
        endRound(session, {
          right, word: d.word, guess: text(value, 60),
          teamScore: num(session.justScore, 0), teamTarget: num(d.teamTarget, 0),
          cancelledCount: d.cancelledCount || 0,
        });
      } else return { error: "phase" };
      break;
    }
    case "emoji": {
      if (action.type === "guess" && d.phase === "guess" && text(value, 80)) {
        const answers = [d.item.en, d.item.bn, ...(d.item.alt || [])];
        if (guessMatches(value, answers)) {
          scoreOnce(session, () => { score(session, pid, 100); bumpStat(session, pid, "fast"); });
          endRound(session, { winnerId: pid, item: d.item });
        } else {
          d.wrong[pid] = (d.wrong[pid] || 0) + 1;
          d.lastWrong = pid;
        }
      } else if (action.type === "revealEmoji" && d.phase === "guess" && isHost) {
        endRound(session, { winnerId: "", item: d.item });
      } else return { error: "phase" };
      break;
    }
    case "caption":
    case "lie": {
      if (action.type === "submit" && d.phase === "input" && text(value, 120) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, session.gameId === "caption" ? 120 : 80);
        feed(session, "🔒", nameOf(session, pid) + (session.gameId === "caption" ? " locked an answer" : " locked a fake"),
          nameOf(session, pid) + (session.gameId === "caption" ? " উত্তর লক করেছে" : " ভুয়া উত্তর লক করেছে"));
        if (allIn(session, d.submissions)) buildVoteOptions(session);
      } else if (action.type === "vote" && d.phase === "vote" && d.votes[pid] === undefined) {
        // guests vote by option number, so author ids stay private
        const option = optionAt(d.options || [], value);
        if (!option || option.id === pid) return { error: "own" };
        if (option.hidden) return { error: "hidden" };
        d.votes[pid] = option.id;
        if (session.gameId === "caption") { if (captionDone(session)) finishCaption(session); }
        else if (allIn(session, d.votes)) finishLie(session);
      } else if (action.type === "crownVote" && session.gameId === "caption"
        && (d.config || {}).captionAudience === "on" && d.phase === "vote") {
        d.crownVotes = d.crownVotes || {};
        const option = optionAt(d.options || [], value);
        if (!option || option.id === pid || option.hidden) return { error: "own" };
        if (d.crownVotes[pid] !== undefined) return { error: "phase" };
        d.crownVotes[pid] = option.id;
        if (captionDone(session)) finishCaption(session);
      } else if (action.type === "hideCaption" && session.gameId === "caption"
        && d.phase === "vote" && isHost) {
        // host moderation: hidden captions cannot be voted for
        const option = optionAt(d.options || [], value);
        if (!option) return { error: "bad" };
        option.hidden = true;
        for (const [voter, target] of Object.entries(d.votes)) {
          if (target === option.id) delete d.votes[voter];
        }
        for (const [voter, target] of Object.entries(d.crownVotes || {})) {
          if (target === option.id) delete d.crownVotes[voter];
        }
      } else return { error: "phase" };
      break;
    }
    case "mostlikely": {
      if (action.type === "countdownDone" && d.phase === "countdown" && isHost
        && Date.now() >= num(d.endsAt, 0) - 250) {
        d.phase = session.device === "one" ? "hostPick" : "vote";
        armAnswerTimer(session);
      } else if (action.type === "hostPick" && d.phase === "hostPick" && isHost && player(session, value)) {
        d.votes = { host: value };
        scoreOnce(session, () => score(session, value, 50));
        endRound(session, { winnerId: value, winnerIds: [value], tied: false, votes: d.votes, prompt: d.prompt });
      } else if (action.type === "vote" && d.phase === "vote" && value !== pid && player(session, value) && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) finishMostLikely(session);
      } else return { error: "phase" };
      break;
    }
    case "truthdare": {
      if (action.type === "spin" && d.phase === "spin" && isHost && !d.bottle) {
        // bottle lands on a player: everyone animates to the
        // same angle from the same start time, then choose opens
        session.tdTurns = session.tdTurns || {};
        const fewest = Math.min(...session.players.map((pl) => num(session.tdTurns[pl.id], 0)));
        const target = pick(session.players.filter((pl) => num(session.tdTurns[pl.id], 0) === fewest));
        session.tdTurns[target.id] = num(session.tdTurns[target.id], 0) + 1;
        const idx = session.players.indexOf(target);
        d.currentId = target.id;
        d.bottle = {
          targetId: target.id,
          deg: 360 * 4 + Math.round((idx / Math.max(1, session.players.length)) * 360),
          at: Date.now(),
        };
        feed(session, "🍾", "Bottle spinning", "বোতল ঘুরছে");
      } else if (action.type === "bottleDone" && d.phase === "spin" && isHost && d.bottle) {
        d.phase = "choose";
        feed(session, "🎡", nameOf(session, d.currentId) + " is up", nameOf(session, d.currentId) + " এর পালা");
      } else if (action.type === "choose" && d.phase === "choose" && pid === d.currentId
        && (value === "truth" || value === "dare")) {
        d.choice = value;
        const deck = CONTENT.truthDare[d.deck] || CONTENT.truthDare.friends;
        const nameCards = (CONTENT.tdNameCards[session.path === "partner" ? "partner" : "friends"] || {})[value] || [];
        let pool = customPool(session, (t) => ({ en: t, bn: t }))
          || ((d.config || {}).nye === "on"
            ? [...(CONTENT.nye[value] || CONTENT.nye.truth)]
            : [...(deck[value] || deck.truth), ...nameCards]);
        if ((d.config || {}).tdHere === "on") {
          // doable right here: drop cards needing calls, props,
          // going outside, photos or singing to strangers
          const away = ["call", "phone", "outside", "kitchen", "mirror", "photo", "text ", "send ", "stranger",
            "কল", "ফোন", "বাইরে", "রান্নাঘর", "আয়না", "ছবি", "টেক্সট"];
          const here = pool.filter((c) => !away.some((w) =>
            String(c.en).toLowerCase().includes(w) || String(c.bn).includes(w)));
          if (here.length >= 5) pool = here;
        }
        const drawn = fresh(session,
          (d.config || {}).nye === "on" ? "nye" + (value === "dare" ? "Dare" : "Truth") : "td" + d.deck + value, pool);
        const others = session.players.filter((pl) => pl.id !== d.currentId);
        const named = others.length ? pick(others).name : "";
        d.card = {
          en: String(drawn.en).replaceAll("{name}", named),
          bn: String(drawn.bn).replaceAll("{name}", named),
        };
        d.phase = "card";
        armAnswerTimer(session);
      } else if (action.type === "tdDone" && d.phase === "card" && (pid === d.currentId || isHost)) {
        if (value) { score(session, d.currentId, 50); bumpStat(session, d.currentId, "dare"); }
        endRound(session, { currentId: d.currentId, choice: d.choice, card: d.card, done: !!value });
      } else return { error: "phase" };
      break;
    }
    case "twotruths": {
      if (action.type === "statements" && d.phase === "subjectInput" && pid === d.subjectId
        && value && Array.isArray(value.texts) && value.texts.length === 3
        && value.texts.every((x) => text(x, 120))
        && typeof value.lieIndex === "number" && [0, 1, 2].includes(value.lieIndex)) {
        d.statements = value.texts.map((x) => text(x, 120));
        d.lieIndex = Number(value.lieIndex);
        d.phase = "vote";
        armAnswerTimer(session);
      } else if (action.type === "vote" && d.phase === "vote" && pid !== d.subjectId && d.votes[pid] === undefined
        && ((typeof value === "number" && [0, 1, 2].includes(value))
          || (value && typeof value === "object" && [0, 1, 2].includes(value.idx)))) {
        // null and "" are not votes, even though Number() says 0.
        // confidence bet rides along: 0, 25 or 50 wagered points
        const idx = typeof value === "number" ? value : value.idx;
        const bet = value && typeof value === "object" && [25, 50].includes(num(value.bet)) ? num(value.bet) : 0;
        d.votes[pid] = idx;
        d.bets = d.bets || {};
        d.bets[pid] = bet;
        if (allIn(session, d.votes, d.subjectId)) finishTwoTruths(session);
      } else if (action.type === "story" && d.phase === "story" && pid === d.subjectId) {
        d.story = text(value, 400);
        d.storyDone = true;
        finishTwoTruths(session);
      } else return { error: "phase" };
      break;
    }
    case "knowme": {
      if (action.type === "submit" && d.phase === "input" && value && d.submissions[pid] === undefined
        && text(value.answer, 120) && text(value.guess, 120)) {
        d.submissions[pid] = { answer: text(value.answer, 120), guess: text(value.guess, 120) };
        feed(session, "🔒", nameOf(session, pid) + " locked answers", nameOf(session, pid) + " উত্তর লক করেছে");
        if (session.players.length >= 2 && allIn(session, d.submissions)) finishKnowMe(session);
      } else return { error: "phase" };
      break;
    }
    case "deeptalk": {
      if (action.type === "submit" && d.phase === "input" && text(value, 400) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 400);
        feed(session, "🌙", nameOf(session, pid) + " answered", nameOf(session, pid) + " উত্তর দিয়েছে");
        if (allIn(session, d.submissions)) endRound(session, { prompt: d.prompt, submissions: d.submissions });
      } else return { error: "phase" };
      break;
    }
    case "wouldrather": {
      if (action.type === "pick" && d.phase === "pick" && d.submissions[pid] === undefined
        && ((value === "a" || value === "b")
          || (value && typeof value === "object" && (value.pick === "a" || value.pick === "b")))) {
        if ((d.config || {}).wyrPredict === "on" && value && typeof value === "object") {
          d.submissions[pid] = {
            pick: value.pick,
            predict: value.predict === "a" || value.predict === "b" ? value.predict : "",
          };
        } else d.submissions[pid] = value && typeof value === "object" ? value.pick : value;
        if (session.players.length >= 2 && allIn(session, d.submissions)) finishWouldRather(session);
      } else if (action.type === "defendDone" && d.phase === "defend" && isHost) {
        if (d.pendingResult) commitWouldRather(session, d.pendingResult);
        endRound(session, d.pendingResult || { skipped: true });
        delete d.pendingResult;
      } else return { error: "phase" };
      break;
    }
    case "redgreen": {
      if (action.type === "flagVote" && d.phase === "vote"
        && (value === "red" || value === "green") && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        feed(session, "🔒", nameOf(session, pid) + " locked a flag", nameOf(session, pid) + " ফ্ল্যাগ লক করেছে");
        if (allIn(session, d.votes)) finishRedGreen(session);
      } else if (action.type === "flagDone" && d.phase === "reveal" && isHost) {
        endRound(session, d.reveal || { skipped: true });
        delete d.reveal;
      } else return { error: "phase" };
      break;
    }
    case "mindmatch": {
      if (action.type === "countdownDone" && d.phase === "countdown" && isHost
        && Date.now() >= num(d.endsAt, 0) - 250) {
        if (session.device === "one") { d.phase = "judge"; dropDeadline(session); }
        else { d.phase = "input"; armAnswerTimer(session); }
      } else if (action.type === "submit" && d.phase === "input"
        && session.device !== "one" && text(value, 60) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 60);
        feed(session, "🔒", nameOf(session, pid) + " locked a word", nameOf(session, pid) + " শব্দ লক করেছে");
        if (session.players.length >= 2 && allIn(session, d.submissions)) finishMindMatch(session);
      } else if (action.type === "judge" && d.phase === "judge" && isHost
        && (value === "matched" || value === "missed")) {
        finishMindMatch(session, value === "matched");
      } else return { error: "phase" };
      break;
    }
    case "whoami": {
      const answerer = session.players.find((p) => p.id !== d.turnId);
      if (action.type === "question" && d.phase === "play" && pid === d.turnId && text(value, 120)
        && d.questions.length < 30 && !d.questions.some((q) => !q.answer)) {
        d.questions.push({ by: pid, text: text(value, 120), answer: "" });
      } else if (action.type === "answerYN" && d.phase === "play"
        && (session.device === "one" || (answerer && pid === answerer.id))
        && (value === "yes" || value === "no")) {
        const last = [...d.questions].reverse().find((q) => !q.answer);
        if (!last) return { error: "phase" };
        last.answer = value;
      } else if (action.type === "eliminate" && d.phase === "play" && pid === d.turnId
        && (d.board || []).some((c) => normalize(c.en) === normalize(value))) {
        const key = normalize(value);
        d.eliminated = d.eliminated.includes(key)
          ? d.eliminated.filter((x) => x !== key)
          : [...d.eliminated, key];
      } else if (action.type === "guessCard" && d.phase === "play" && pid === d.turnId && text(value, 80)) {
        const card = d.cards[d.turnId];
        const right = guessMatches(value, [card.en, card.bn]);
        if (right) {
          scoreOnce(session, () => score(session, pid, 100));
          endRound(session, { turnId: pid, turnName: nameOf(session, pid), card, right: true, questions: d.questions.length });
        } else {
          d.pops = (d.pops || 0) + 1;
          if (!d.eliminated.includes(normalize(value))) d.eliminated.push(normalize(value));
          feed(session, "💥", nameOf(session, pid) + " guessed wrong — pop!", nameOf(session, pid) + " ভুল আন্দাজ — পপ!");
          if (d.pops >= 3) {
            endRound(session, { turnId: pid, turnName: nameOf(session, pid), card, right: false, questions: d.questions.length });
          }
        }
      } else if (action.type === "giveUp" && d.phase === "play" && pid === d.turnId) {
        endRound(session, {
          turnId: d.turnId, turnName: nameOf(session, d.turnId),
          card: d.cards[d.turnId], right: false, questions: d.questions.length,
        });
      } else return { error: "phase" };
      break;
    }
    default:
      return { error: "phase" };
  }
  return { ok: true };
}
