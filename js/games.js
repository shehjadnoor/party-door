// game list + round engine. host (or the one phone) runs this.
import { CONTENT } from "./content.js?v=12";
import {
  CHAT_MAX_MSGS, CHAT_RATE_MS, LEGACY_AVATARS, POSTER_AVATARS, QUICK_PHRASES, REACTIONS,
  addScore, cleanAvatar, cleanChatText, guessMatches, isAvatarValue, normalize, num,
  parseCustomWords, pick, shuffle, sortedPlayers, survivingClues, topVoted, uniqueName,
} from "./logic.js?v=12";

export const AVATARS = LEGACY_AVATARS;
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
];

export const COMING_SOON = [
  { id: "codeduo", icon: "🧩", mood: "know", name: { en: "Code Duo", bn: "কোড ডুয়ো" } },
  { id: "drawchain", icon: "🎨", mood: "laugh", name: { en: "Draw Chain", bn: "আঁকার চেইন" } },
  { id: "werewolf", icon: "🐺", mood: "bluff", name: { en: "Werewolf Night", bn: "নেকড়ে রাত" } },
];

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
    feed: [], data: {}, compat: { matches: 0, total: 0 }, streak: 0,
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
  session.data = { ...keep, phase: "play", submissions: {}, votes: {}, ready: {}, secrets: {}, result: null, scored: false };
}

// per player counters behind the recap awards
// points respect the host toggle and difficulty. chaos pays
// double, easy pays half, scoring off pays nothing
function score(session, pid, points) {
  const cfg = (session.data && session.data.config) || {};
  if (cfg.scoring === "off") return;
  const mult = cfg.difficulty === "chaos" ? 2 : cfg.difficulty === "easy" ? 0.5 : 1;
  addScore(session.players, pid, Math.round(points * mult));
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

// answer clock for typed phases, only when the host set one
function armAnswerTimer(session) {
  const secs = num((session.data.config || {}).answerSecs, 0);
  if (secs > 0) session.data.endsAt = Date.now() + secs * 1000;
}

const PACKS = ["bd", "global", "anime", "food", "custom"];
const DECKS = ["friends", "family", "cousin", "sweet", "flirty", "bold", "funny", "tenBut", "redFlag"];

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
// on the friends path, sweet/flirty/bold only for partners
export function allowedDecks(session) {
  if (!session) return DECKS;
  if (session.gameId === "truthdare") {
    return session.path === "partner" ? ["sweet", "flirty", "bold"] : ["friends", "family", "cousin"];
  }
  if (session.gameId === "wouldrather") return ["sweet", "funny", "flirty", "tenBut", "redFlag"];
  return DECKS;
}

export function cleanConfig(config = {}, session = null) {
  const out = {};
  out.rounds = Math.max(1, Math.min(10, Math.round(Number(config.rounds)) || 3));
  out.mode = ["word", "location", "number"].includes(config.mode) ? config.mode : "word";
  out.clueMode = config.clueMode === "type" ? "type" : "speak";
  out.pack = PACKS.includes(config.pack) ? config.pack : "bd";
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
  out.maxPlayers = Math.max(2, Math.min(12, Math.round(Number(config.maxPlayers)) || 8));
  // own prompts, one per line or comma split, capped hard
  out.customPrompts = String(config.customPrompts || "").slice(0, 1200)
    .split(/[\n,]/).map((x) => x.trim().slice(0, 140)).filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i).slice(0, 40).join("\n");
  out.useCustom = config.useCustom === "yes" && out.customPrompts ? "yes" : "no";
  return out;
}

export function applyConfig(session, config = {}) {
  config = cleanConfig(config, session);
  session.data.config = config;
  session.totalRounds = Math.max(1, Math.min(10, Math.round(Number(config.rounds)) || 3));
  if (session.path !== "partner") {
    const game = gameById(session.gameId);
    session.maxPlayers = Math.max(session.players.length,
      Math.min(game ? game.max : 12, config.maxPlayers || session.maxPlayers || 8));
  }
  session.round = 1;
  session.phase = "play";
  session.locked = true;
  session.players.forEach((p) => { p.score = 0; });
  session.compat = { matches: 0, total: 0 };
  session.streak = 0;
  session.stats = {};
  session.againVotes = {};
  session.paused = false;
  initRound(session);
}

function endRound(session, result) {
  session.data.phase = "roundEnd";
  session.data.result = result;
}

export function nextRound(session) {
  // someone may have left at the round-end screen. never
  // start a round the remaining players cannot actually play
  if (session.round >= session.totalRounds || session.players.length < minPlayers(session)) {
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
  session.stats = {};
  session.againVotes = {};
  session.paused = false;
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

function initRound(session) {
  const config = session.data.config || {};
  resetRound(session);
  const d = session.data;
  const ids = session.players.map((p) => p.id);

  switch (session.gameId) {
    case "faking": {
      const mode = config.mode || "word";
      const pack = config.pack || "bd";
      d.mode = mode;
      d.clueMode = config.clueMode || "speak";
      d.fakerId = pick(ids);
      let item;
      if (mode === "location") item = fresh(session, "loc", CONTENT.faking.locations);
      else if (mode === "number") item = fresh(session, "num", CONTENT.faking.numbers);
      else if (pack === "custom") {
        const words = parseCustomWords(config.customWords);
        // config refuses an empty custom list, this is only a
        // safety net. rotation never repeats until all are used
        const pool = (words.length ? words : ["cha"]).map((w) => ({ en: w, bn: w }));
        item = fresh(session, "custom:" + words.join("|"), pool);
      } else item = fresh(session, "fake" + pack, CONTENT.faking[pack] || CONTENT.faking.bd);
      d.item = item;
      for (const p of session.players) {
        if (p.id === d.fakerId) {
          d.secrets[p.id] = mode === "number"
            ? { faker: true, text: { en: item.altEn, bn: item.altBn } }
            : { faker: true, text: null };
        } else {
          d.secrets[p.id] = { faker: false, text: { en: item.en, bn: item.bn } };
        }
      }
      d.phase = "secret";
      break;
    }
    case "maybe": {
      d.clueMode = config.clueMode || "speak";
      const item = fresh(session, "maybe", CONTENT.faking[config.pack || "bd"] || CONTENT.faking.bd);
      d.item = item;
      const roll = Math.random();
      d.truth = roll < 0.34 ? "bothKnow" : roll < 0.67 ? "oneFaking" : "bothFaking";
      d.fakerId = d.truth === "oneFaking" ? pick(ids) : "";
      for (const p of session.players) {
        const faking = d.truth === "bothFaking" || p.id === d.fakerId;
        d.secrets[p.id] = faking ? { faker: true, text: null } : { faker: false, text: { en: item.en, bn: item.bn } };
      }
      d.phase = "secret";
      break;
    }
    case "secret": {
      const pool = session.path === "partner" ? CONTENT.secretMissions.couple : CONTENT.secretMissions.friends;
      for (const p of session.players) {
        const mission = fresh(session, "mission", pool);
        const others = session.players.filter((x) => x.id !== p.id);
        const target = others.length ? pick(others).name : "";
        d.secrets[p.id] = {
          mission: {
            en: mission.en.replaceAll("{name}", target),
            bn: mission.bn.replaceAll("{name}", target),
          },
        };
      }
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
      d.holderId = pick(ids);
      const fuse = { calm: [45, 30], normal: [20, 25], fast: [10, 15] }[config.bombFuse || "normal"];
      d.explodeAt = Date.now() + (fuse[0] + Math.random() * fuse[1]) * 1000;
      d.phase = "play";
      break;
    }
    case "justone": {
      d.guesserId = ids[(session.round - 1) % ids.length];
      d.word = fresh(session, "just", CONTENT.justOne);
      // clue givers get the word privately, the guesser never does
      for (const p of session.players) {
        d.secrets[p.id] = p.id === d.guesserId ? { guesser: true } : { word: d.word };
      }
      d.phase = "clues";
      armAnswerTimer(session);
      break;
    }
    case "emoji": {
      d.item = fresh(session, "emoji", CONTENT.emoji);
      d.wrong = {};
      d.phase = "guess";
      break;
    }
    case "caption":
      d.prompt = fresh(session, "caption", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.caption);
      d.phase = "input";
      armAnswerTimer(session);
      break;
    case "lie": {
      d.prompt = fresh(session, "lie", CONTENT.lie);
      d.phase = "input";
      armAnswerTimer(session);
      break;
    }
    case "mostlikely":
      d.prompt = fresh(session, "most", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.mostLikely);
      d.phase = session.device === "one" ? "hostPick" : "vote";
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
      d.phase = "subjectInput";
      break;
    case "knowme":
      d.prompt = fresh(session, "know", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.knowMe);
      d.phase = "input";
      armAnswerTimer(session);
      break;
    case "deeptalk": {
      if (session.round === 1) {
        const day = new Date().toISOString().slice(0, 10);
        let hash = 0;
        for (const ch of day) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
        const index = hash % CONTENT.deepTalk.length;
        d.prompt = CONTENT.deepTalk[index];
        d.daily = true;
        // mark it used so round 2 does not repeat today's question
        session.used = session.used || {};
        if (!Array.isArray(session.used.deep) || !session.used.deep.includes(index)) {
          session.used.deep = [...(session.used.deep || []), index];
        }
      } else d.prompt = fresh(session, "deep", customPool(session, (t) => ({ en: t, bn: t })) || CONTENT.deepTalk);
      d.phase = "input";
      armAnswerTimer(session);
      break;
    }
    case "wouldrather": {
      const decks = allowedDecks(session);
      const deck = decks.includes(config.deck) ? config.deck : "sweet";
      d.deck = deck;
      d.prompt = fresh(session, "rather" + deck, CONTENT.wouldRather[deck] || CONTENT.wouldRather.sweet);
      d.phase = "pick";
      break;
    }
    case "whoami": {
      d.turnId = ids[(session.round - 1) % ids.length];
      d.cards = {};
      for (const p of session.players) d.cards[p.id] = fresh(session, "who", CONTENT.whoAmI);
      d.board = shuffle(CONTENT.whoAmI).slice(0, 24);
      if (!d.board.some((c) => c.en === d.cards[d.turnId].en)) d.board[0] = d.cards[d.turnId];
      d.board = shuffle(d.board);
      d.eliminated = [];
      d.questions = [];
      // everyone except the turn player privately gets the turn card
      for (const p of session.players) {
        d.secrets[p.id] = p.id === d.turnId ? { turn: true } : { card: d.cards[d.turnId] };
      }
      d.phase = "play";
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
  scoreOnce(session, () => {
    if (d.caught) {
      for (const [voter, target] of Object.entries(d.votes)) {
        if (target === d.fakerId && voter !== d.fakerId) score(session, voter, 100);
      }
      if (lastGuessRight) score(session, d.fakerId, 100);
    } else if (player(session, d.fakerId)) {
      score(session, d.fakerId, 150);
      bumpStat(session, d.fakerId, "liar", 2);
    }
    if (d.caught) {
      for (const [voter, target] of Object.entries(d.votes)) {
        if (target === d.fakerId && voter !== d.fakerId) bumpStat(session, voter, "sharp");
      }
    }
  });
  endRound(session, {
    fakerId: d.fakerId, fakerName: nameOf(session, d.fakerId), caught: !!d.caught,
    item: d.item, mode: d.mode, lastGuessRight, votes: d.votes, tied: !!d.tied,
  });
}

function tallyFakingVotes(session) {
  const d = session.data;
  const top = topVoted(d.votes);
  // the faker is only caught when strictly on top. a tie at
  // the top means the room could not decide, faker escapes
  d.tied = top.winners.length > 1;
  d.accusedId = d.tied ? "" : top.id;
  d.caught = !d.tied && top.id === d.fakerId;
  if (d.caught && d.mode !== "number" && player(session, d.fakerId)) d.phase = "lastGuess";
  else finishFaking(session, false);
}

function finishMaybe(session) {
  const d = session.data;
  scoreOnce(session, () => {
    for (const p of session.players) {
      const partner = session.players.find((x) => x.id !== p.id);
      if (!partner) continue;
      const partnerFaking = d.truth === "bothFaking" || partner.id === d.fakerId;
      const right = (d.votes[p.id] === "faking") === partnerFaking;
      if (right) score(session, p.id, 100);
    }
  });
  endRound(session, { truth: d.truth, word: d.item, fakerId: d.fakerId, fakerName: nameOf(session, d.fakerId) });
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
}

function finishCaption(session) {
  const d = session.data;
  const top = topVoted(d.votes);
  // tied top captions share the win, leavers cannot win
  const winners = top.winners.filter((id) => player(session, id));
  scoreOnce(session, () => {
    for (const id of winners) { score(session, id, 100); bumpStat(session, id, "caption"); }
  });
  endRound(session, {
    winnerId: winners[0] || "", winnerIds: winners, tied: winners.length > 1,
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
  scoreOnce(session, () => {
    let fooled = 0;
    for (const [voter, idx] of Object.entries(d.votes)) {
      if (idx === d.lieIndex) { score(session, voter, 100); bumpStat(session, voter, "sharp"); }
      else fooled += 1;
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

function finishWouldRather(session) {
  const d = session.data;
  const picks = Object.values(d.submissions);
  if (picks.length < 2) return;
  const same = picks[0] === picks[1];
  scoreOnce(session, () => {
    session.compat.total += 1;
    if (same) {
      session.compat.matches += 1;
      session.streak += 1;
      session.players.forEach((p) => score(session, p.id, 50));
    } else session.streak = 0;
  });
  endRound(session, { prompt: d.prompt, submissions: d.submissions, same });
}

function openJustOneGuess(session) {
  const d = session.data;
  const clues = Object.entries(d.submissions).map(([id, text]) => ({ id, text }));
  d.surviving = survivingClues(clues);
  d.cancelledCount = clues.length - d.surviving.length;
  d.phase = "guess";
}

// after someone leaves mid-round, move on if everyone left is done
function settleProgress(session) {
  const d = session.data;
  if (session.phase !== "play" || !d || d.phase === "roundEnd") return;
  const ready = () => { if (allIn(session, d.ready)) { if (d.clueMode === "type") d.phase = "clues"; else enterDiscuss(session); } };
  switch (session.gameId) {
    case "faking":
      if (d.phase === "secret") ready();
      else if (d.phase === "clues" && allIn(session, d.submissions)) d.phase = "vote";
      else if (d.phase === "vote" && allIn(session, d.votes)) tallyFakingVotes(session);
      break;
    case "maybe":
      if (d.phase === "secret") ready();
      else if (d.phase === "clues" && allIn(session, d.submissions)) d.phase = "call";
      else if (d.phase === "call" && allIn(session, d.votes)) finishMaybe(session);
      break;
    case "secret":
      if (d.phase === "secret" && allIn(session, d.ready)) d.phase = "play";
      break;
    case "justone":
      if (d.phase === "clues" && allIn(session, d.submissions, d.guesserId)) openJustOneGuess(session);
      break;
    case "caption":
      if (d.phase === "input" && allIn(session, d.submissions)) buildVoteOptions(session);
      else if (d.phase === "vote" && allIn(session, d.votes)) finishCaption(session);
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
  }
}

// remove a player and keep the game playable for everyone else
// a leaver takes their votes and submissions with them, and
// votes cast for them stop counting too
function purgePlayer(session, targetId) {
  const d = session.data || {};
  for (const key of ["submissions", "votes", "ready", "secrets", "claims", "wrong"]) {
    if (d[key]) delete d[key][targetId];
  }
  if (d.votes) {
    for (const [voter, target] of Object.entries(d.votes)) {
      if (target === targetId) delete d.votes[voter];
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
    session.phase = "results";
    feed(session, "🏆", "Game finished", "খেলা শেষ");
    return target;
  }
  // a key role walking out ends or reassigns the round cleanly
  if (session.gameId === "faking" && d.fakerId === targetId && d.phase !== "roundEnd") {
    d.caught = false;
    endRound(session, {
      fakerId: targetId, fakerName: target.name, caught: false, item: d.item,
      mode: d.mode, lastGuessRight: false, votes: d.votes, left: true,
    });
    return target;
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
    d.holderId = pick(session.players).id;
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
    if (!titleKey && i === 0) titleKey = "titleChampion";
    if (!titleKey && i === 1) titleKey = "titleRunner";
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
    case "secret":
      for (const p of session.players) d.ready[p.id] = true;
      if (session.gameId === "secret") d.phase = "play";
      else if (d.clueMode === "type") d.phase = "clues";
      else enterDiscuss(session);
      return true;
    case "discuss":
      d.phase = session.gameId === "maybe" ? "call" : "vote";
      return true;
    case "clues":
      if (session.gameId === "justone") {
        if (Object.keys(d.submissions || {}).length) openJustOneGuess(session);
        else endSkipped();
      } else d.phase = session.gameId === "maybe" ? "call" : "vote";
      return true;
    case "input": {
      const count = Object.keys(d.submissions || {}).length;
      if ((session.gameId === "caption" || session.gameId === "lie") && count >= 2) buildVoteOptions(session);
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
      // plain id and a known avatar only
      const id = /^[A-Za-z0-9_-]{4,40}$/.test(String(raw.id || "")) ? String(raw.id) : makeId();
      if (player(session, id)) return { error: "dup" };
      const p = {
        id,
        name: uniqueName(raw.name, session.players),
        avatar: cleanAvatar(raw.avatar, pick(POSTER_AVATARS).id),
        score: 0,
        host: false,
        uid: String(raw.uid || "").slice(0, 64),
      };
      session.players.push(p);
      feed(session, "👋", p.name + " joined the room", p.name + " রুমে জয়েন করেছে");
      return { ok: true };
    }
    case "kick": {
      if (!isHost) return { error: "host" };
      if (value === session.hostId || !player(session, value)) return { error: "bad" };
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
        if (allIn(session, d.ready)) { if (d.clueMode === "type") d.phase = "clues"; else enterDiscuss(session); }
      } else if (action.type === "clue" && d.phase === "clues" && text(value, 80) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 80);
        feed(session, "💬", nameOf(session, pid) + ": " + d.submissions[pid], nameOf(session, pid) + ": " + d.submissions[pid]);
        if (allIn(session, d.submissions)) d.phase = "vote";
      } else if (action.type === "toVote" && d.phase === "discuss" && isHost) {
        d.phase = "vote";
        delete d.endsAt;
      } else if (action.type === "vote" && d.phase === "vote" && value !== pid && player(session, value) && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) tallyFakingVotes(session);
      } else if (action.type === "lastGuess" && d.phase === "lastGuess" && pid === d.fakerId && text(value, 80)) {
        finishFaking(session, guessMatches(value, [d.item.en, d.item.bn]));
      } else return { error: "phase" };
      break;
    }
    case "maybe": {
      if (action.type === "ready" && d.phase === "secret") {
        d.ready[pid] = true;
        if (allIn(session, d.ready)) { if (d.clueMode === "type") d.phase = "clues"; else enterDiscuss(session); }
      } else if (action.type === "clue" && d.phase === "clues" && text(value, 80) && d.submissions[pid] === undefined) {
        d.submissions[pid] = text(value, 80);
        feed(session, "💬", nameOf(session, pid) + ": " + d.submissions[pid], nameOf(session, pid) + ": " + d.submissions[pid]);
        if (allIn(session, d.submissions)) d.phase = "call";
      } else if (action.type === "toVote" && d.phase === "discuss" && isHost) {
        d.phase = "call";
      } else if (action.type === "call" && d.phase === "call" && (value === "faking" || value === "real") && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) finishMaybe(session);
      } else return { error: "phase" };
      break;
    }
    case "secret": {
      if (action.type === "ready" && d.phase === "secret") {
        d.ready[pid] = true;
        if (allIn(session, d.ready)) d.phase = "play";
      } else if (action.type === "claim" && d.phase === "play" && !d.claims[pid]) {
        d.claims[pid] = { status: "pending", caughtBy: "" };
        feed(session, "🕵️", nameOf(session, pid) + " claims a mission!", nameOf(session, pid) + " মিশন শেষের দাবি করেছে!");
      } else if (action.type === "caught" && d.phase === "play" && value !== pid
        && d.claims[value] && d.claims[value].status === "pending") {
        d.claims[value].status = "challenged";
        d.claims[value].caughtBy = pid;
        feed(session, "🚨", nameOf(session, pid) + " says caught!", nameOf(session, pid) + " বলছে ধরা পড়েছে!");
      } else if (action.type === "settle" && d.phase === "play" && value && value.targetId !== pid
        && d.claims[value.targetId] && d.claims[value.targetId].status !== "settled") {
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
        endRound(session, { claims: d.claims, missions });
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
        d.word = fresh(session, "fore", CONTENT.forehead[(d.config && d.config.pack) || "bd"] || CONTENT.forehead.bd);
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
        const ids = session.players.map((p) => p.id).filter((id) => id !== d.holderId);
        if (ids.length) d.holderId = pick(ids);
      } else if (action.type === "explode" && d.phase === "play" && isHost
        && d.explodeAt && Date.now() >= num(d.explodeAt, 0)) {
        // only the engine clock blows the bomb, not an early tap
        scoreOnce(session, () => {
          for (const p of session.players) if (p.id !== d.holderId) score(session, p.id, 50);
        });
        endRound(session, { loserId: d.holderId, loserName: nameOf(session, d.holderId), category: d.category });
      } else return { error: "phase" };
      break;
    }
    case "justone": {
      if (action.type === "clue" && d.phase === "clues" && pid !== d.guesserId && text(value, 30) && d.submissions[pid] === undefined
        && normalize(text(value, 30).split(/\s+/)[0]) !== normalize(d.word.en)
        && normalize(text(value, 30).split(/\s+/)[0]) !== normalize(d.word.bn)) {
        // the clue cannot just be the word itself
        d.submissions[pid] = text(value, 30).split(/\s+/)[0];
        if (allIn(session, d.submissions, d.guesserId)) openJustOneGuess(session);
      } else if (action.type === "guess" && d.phase === "guess" && pid === d.guesserId && text(value, 60)) {
        const right = guessMatches(value, [d.word.en, d.word.bn]);
        if (right) scoreOnce(session, () => {
          session.players.forEach((p) => score(session, p.id, 50));
          bumpStat(session, pid, "sharp");
        });
        endRound(session, { right, word: d.word, guess: text(value, 60) });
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
        const options = d.options || [];
        let option = null;
        if (Number.isInteger(value) || /^\d+$/.test(String(value))) option = options[Number(value)];
        else option = options.find((o) => o.id === value);
        if (!option || option.id === pid) return { error: "own" };
        d.votes[pid] = option.id;
        if (allIn(session, d.votes)) {
          if (session.gameId === "caption") finishCaption(session);
          else finishLie(session);
        }
      } else return { error: "phase" };
      break;
    }
    case "mostlikely": {
      if (action.type === "hostPick" && d.phase === "hostPick" && isHost && player(session, value)) {
        d.votes = { host: value };
        scoreOnce(session, () => score(session, value, 50));
        endRound(session, { winnerId: value, winnerIds: [value], tied: false, votes: d.votes, prompt: d.prompt });
      } else if (action.type === "vote" && d.phase === "vote" && player(session, value) && d.votes[pid] === undefined) {
        d.votes[pid] = value;
        if (allIn(session, d.votes)) finishMostLikely(session);
      } else return { error: "phase" };
      break;
    }
    case "truthdare": {
      if (action.type === "spin" && d.phase === "spin" && isHost && !d.bottle) {
        // bottle lands on a player: everyone animates to the
        // same angle from the same start time, then choose opens
        const target = pick(session.players);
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
        d.card = fresh(session, "td" + d.deck + value,
          customPool(session, (t) => ({ en: t, bn: t })) || deck[value] || deck.truth);
        d.phase = "card";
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
      } else if (action.type === "vote" && d.phase === "vote" && pid !== d.subjectId && d.votes[pid] === undefined
        && typeof value === "number" && [0, 1, 2].includes(value)) {
        // null and "" are not votes, even though Number() says 0
        d.votes[pid] = value;
        if (allIn(session, d.votes, d.subjectId)) finishTwoTruths(session);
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
      if (action.type === "pick" && d.phase === "pick" && (value === "a" || value === "b") && d.submissions[pid] === undefined) {
        d.submissions[pid] = value;
        if (session.players.length >= 2 && allIn(session, d.submissions)) finishWouldRather(session);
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
