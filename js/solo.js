// solo mode: daily 3 plus anytime boredom games.
// parent routes data-act="solo:..." to handle() and calls
// mount(id) after each render, unmount() on the way out.
// content + help load late (see app.js), solo entry only
let GROUP_CATEGORIES = [], RIDDLES = [], QUIZ = [], WYR = [];
let HIGHER_LOWER_ITEMS = [], HIGHER_LOWER_PAIRS = [], MEMORY_SYMBOLS = [];
let BOT_PLAYERS = [], BOT_WORDS = [], DAILY_WORDS = [];
let helpFor = () => null;
export function setSoloContent(c) {
  GROUP_CATEGORIES = c.GROUP_CATEGORIES || []; RIDDLES = c.RIDDLES || [];
  QUIZ = c.QUIZ || []; WYR = c.WYR || [];
  HIGHER_LOWER_ITEMS = c.HIGHER_LOWER_ITEMS || [];
  HIGHER_LOWER_PAIRS = c.HIGHER_LOWER_PAIRS || [];
  MEMORY_SYMBOLS = c.MEMORY_SYMBOLS || [];
  BOT_PLAYERS = c.BOT_PLAYERS || []; BOT_WORDS = c.BOT_WORDS || [];
  DAILY_WORDS = c.DAILY_WORDS || [];
}
export function setSoloHelp(fn) { helpFor = fn; }

export const SOLO_GAMES = [
  { id: "daily-groups", kind: "daily", mins: 4, tone: "marigold", mark: "16",
    name: { en: "Daily Groups", bn: "আজকের গ্রুপ" },
    sub: { en: "16 words, 4 hidden groups", bn: "১৬ শব্দ, ৪টা লুকানো গ্রুপ" } },
  { id: "daily-riddle", kind: "daily", mins: 2, tone: "coral", mark: "?",
    name: { en: "Daily Riddle", bn: "একটা ধাঁধা" },
    sub: { en: "Clues open one by one", bn: "একটা একটা করে ক্লু খুলবে" } },
  { id: "daily-quiz", kind: "daily", mins: 3, tone: "paper", mark: "10",
    name: { en: "Daily Quiz 10", bn: "আজকের কুইজ ১০" },
    sub: { en: "Same 10 questions for everyone", bn: "সবার জন্য একই ১০ প্রশ্ন" } },
  { id: "wyr", kind: "anytime", mins: 2, tone: "coral", mark: "A/B",
    name: { en: "Would You Rather", bn: "কোনটা বেছে নেবে" },
    sub: { en: "Pick a side, see the split", bn: "একটা পক্ষ নাও, ভাগটা দেখো" } },
  { id: "higher-lower", kind: "anytime", mins: 2, tone: "marigold", mark: "↑↓",
    name: { en: "Higher or Lower", bn: "কোনটা বেশি" },
    sub: { en: "Guess the bigger number, keep the run", bn: "বড় সংখ্যাটা আন্দাজ করো, ধারা ধরে রাখো" } },
  { id: "block-yard", kind: "anytime", mins: 5, tone: "paper", mark: "▦",
    name: { en: "Block Yard", bn: "ব্লক বসাও" },
    sub: { en: "Fit blocks, clear lines", bn: "ব্লক বসাও, লাইন মেলাও" } },
  { id: "snake", kind: "anytime", mins: 3, tone: "marigold", mark: "∿",
    name: { en: "Snake Run", bn: "সাপের দৌড়" },
    sub: { en: "Eat, grow, do not bite yourself", bn: "খাও, বড় হও, নিজেকে কামড়িও না" } },
  { id: "merge", kind: "anytime", mins: 4, tone: "coral", mark: "2048",
    name: { en: "Merge", bn: "মিলাও" },
    sub: { en: "Slide tiles, merge to 2048", bn: "টাইল সরাও, মিলিয়ে ২০৪৮" } },
  { id: "memory", kind: "anytime", mins: 2, tone: "paper", mark: "★",
    name: { en: "Memory Match", bn: "জোড়া মেলাও" },
    sub: { en: "Find all 8 pairs", bn: "৮ জোড়াই খুঁজে বের করো" } },
  { id: "impostor-bots", kind: "anytime", mins: 3, tone: "coral", mark: "?",
    name: { en: "Impostor vs Bots", bn: "বটদের মাঝে ফাঁকিবাজ" },
    sub: { en: "You plus 5 bots, one is faking", bn: "তুমি আর ৫ বট, একজন ফাঁকি দিচ্ছে" } },
  { id: "daily-word", kind: "anytime", mins: 2, tone: "marigold", mark: "অ",
    name: { en: "Daily Word", bn: "আজকের শব্দ" },
    sub: { en: "Guess today's word in 6 tries", bn: "৬ চেষ্টায় আজকের শব্দটা ধরো" } },
  { id: "custom", kind: "anytime", mins: 2, tone: "paper", mark: "+",
    name: { en: "Make Your Own", bn: "নিজের বানানো" },
    sub: { en: "Your own quiz and riddles, on this phone", bn: "নিজের কুইজ আর ধাঁধা, এই ফোনেই" } },
];

export const DAILY_IDS = ["daily-groups", "daily-riddle", "daily-quiz"];

// seeded rng, same seed same stream everywhere
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function rngFromSeed(seed) {
  let a = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seededShuffle(list, seed) {
  const rand = typeof seed === "function" ? seed : rngFromSeed(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// one shared day for everyone: the dhaka date
export function dateKeyDhaka(now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type).value;
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
export function dayNumber(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}
export function addDays(dateKey, days) {
  const ms = dayNumber(dateKey) * 86400000 + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}
// monday of that week, used for the weekly freeze
export function weekKey(dateKey) {
  const n = dayNumber(dateKey);
  const dow = new Date(n * 86400000).getUTCDay();
  return addDays(dateKey, -((dow + 6) % 7));
}

// same digit style as the rest of the app
export function formatSoloCount(value, lang) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Math.max(0, Math.round(Number(value))).toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
}
export function formatSoloValue(value, lang) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { maximumFractionDigits: 2 });
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export function normalizeGuess(text) {
  return String(text || "")
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/[.,!?;:'"()\-_/।॥]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function editDistance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return rows[a.length][b.length];
}
// forgiving riddle match: exact, alias, or a small typo
export function riddleGuessMatches(guess, riddle) {
  const g = normalizeGuess(guess);
  if (!g || !riddle) return false;
  const answers = [
    riddle.answer.en, riddle.answer.bn,
    ...(riddle.aliases?.en || []), ...(riddle.aliases?.bn || []),
  ].map(normalizeGuess).filter(Boolean);
  return answers.some((a) => {
    if (g === a) return true;
    if ((" " + g + " ").includes(" " + a + " ")) return true;
    const limit = a.length >= 8 ? 2 : a.length >= 4 ? 1 : 0;
    return limit > 0 && Math.abs(g.length - a.length) <= limit && editDistance(g, a) <= limit;
  });
}

// daily picks walk one fixed seeded permutation, so
// nothing repeats inside any full cycle window. the
// trade-off is the same order comes back next cycle.
function cyclePick(poolLength, dateKey, salt) {
  const n = dayNumber(dateKey);
  const offset = ((n % poolLength) + poolLength) % poolLength;
  const perm = seededShuffle([...Array(poolLength).keys()], salt);
  return perm[offset];
}
export function riddleForDate(dateKey) {
  return RIDDLES[cyclePick(RIDDLES.length, dateKey, "riddle")];
}
export function riddleChoicesForDate(dateKey) {
  const riddle = riddleForDate(dateKey);
  const start = RIDDLES.indexOf(riddle);
  const picks = [riddle];
  for (const step of [17, 41, 73, 29, 53]) {
    const next = RIDDLES[(start + step) % RIDDLES.length];
    if (!picks.some((p) => p.id === next.id)) picks.push(next);
    if (picks.length === 4) break;
  }
  return seededShuffle(picks, "riddle-choices:" + dateKey);
}
export const QUIZ_PER_DAY = 10;
export const QUIZ_BD_PER_DAY = 3;
// every day is 3 bangladesh + 7 global questions, each
// side walking its own fixed permutation
export function quizCycleDays() {
  const bd = QUIZ.filter((q) => q.scope === "bd").length;
  const global = QUIZ.length - bd;
  return Math.min(
    Math.floor(bd / QUIZ_BD_PER_DAY),
    Math.floor(global / (QUIZ_PER_DAY - QUIZ_BD_PER_DAY)),
  );
}
export function quizForDate(dateKey) {
  const n = dayNumber(dateKey);
  const take = (scope, perDay, salt) => {
    const pool = QUIZ.filter((q) => q.scope === scope);
    const perm = seededShuffle(pool, salt);
    // walk keeps going past the cycle end instead of
    // resetting, so the leftover questions rotate in on
    // later cycles instead of never showing. one cycle
    // spans less than the pool, so still no repeat in it
    const start = ((n * perDay) % perm.length + perm.length) % perm.length;
    return Array.from({ length: perDay }, (_, i) => perm[(start + i) % perm.length]);
  };
  const block = [
    ...take("bd", QUIZ_BD_PER_DAY, "quiz-bd"),
    ...take("global", QUIZ_PER_DAY - QUIZ_BD_PER_DAY, "quiz-global"),
  ];
  // category rotation: spread categories through the day
  // so no two neighbours share a category when avoidable.
  // the set itself is unchanged, only the running order
  const shuffled = seededShuffle(block, "quiz-order:" + dateKey);
  const out = [];
  const pool = [...shuffled];
  while (pool.length) {
    const lastCat = out.length ? out[out.length - 1].cat.en : "";
    // pick from the biggest remaining category that is
    // not the previous one, so a dominant category
    // (bangladesh x3) still spreads through the day
    const counts = {};
    for (const q of pool) counts[q.cat.en] = (counts[q.cat.en] || 0) + 1;
    let idx = -1;
    let bestCount = -1;
    pool.forEach((q, i) => {
      if (q.cat.en !== lastCat && counts[q.cat.en] > bestCount) {
        bestCount = counts[q.cat.en];
        idx = i;
      }
    });
    if (idx < 0) idx = 0;
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export const GROUP_COLORS = ["yellow", "green", "blue", "purple"];
export const GROUP_SQUARES = { yellow: "🟨", green: "🟩", blue: "🟦", purple: "🟪" };

// 4 categories, 4 words each, no word twice on the board.
// categories are bilingual, so en and bn get the same board.
export function groupsBoardForDate(dateKey) {
  const rand = rngFromSeed("groups:" + dateKey);
  // 2 global + 2 bangladesh groups every day
  const order = [
    ...seededShuffle(GROUP_CATEGORIES.filter((c) => c.scope === "global"), rand).slice(0, 12),
    ...seededShuffle(GROUP_CATEGORIES.filter((c) => c.scope === "bd"), rand).slice(0, 12),
  ];
  const wanted = { global: 2, bd: 2 };
  const used = new Set();
  const picked = [];
  for (const cat of order) {
    if (picked.length === 4) break;
    if (picked.filter((p) => p.cat.scope === cat.scope).length >= wanted[cat.scope]) continue;
    // near-duplicate categories (bd sweets vs sweets) would
    // make grouping ambiguous, keep them off the same board
    const overlap = picked.some((p) => p.cat.name.en === cat.name.en
      || cat.words.en.filter((w) => p.cat.words.en.includes(w)).length >= 3);
    if (overlap) continue;
    const wordOrder = seededShuffle(cat.words.en.map((_, i) => i), rand);
    const chosen = [];
    for (const wi of wordOrder) {
      const enKey = normalizeGuess(cat.words.en[wi]);
      const bnKey = normalizeGuess(cat.words.bn[wi]);
      if (used.has(enKey) || used.has(bnKey)) continue;
      chosen.push(wi);
      if (chosen.length === 4) break;
    }
    if (chosen.length < 4) continue;
    for (const wi of chosen) {
      used.add(normalizeGuess(cat.words.en[wi]));
      used.add(normalizeGuess(cat.words.bn[wi]));
    }
    picked.push({ cat, wordIndexes: chosen });
  }
  // easiest group gets yellow, hardest gets purple
  picked.sort((a, b) => a.cat.tier - b.cat.tier);
  const groups = picked.map((p, gi) => ({
    id: p.cat.id,
    name: p.cat.name,
    scope: p.cat.scope,
    tier: p.cat.tier,
    color: GROUP_COLORS[gi],
    words: {
      en: p.wordIndexes.map((wi) => p.cat.words.en[wi]),
      bn: p.wordIndexes.map((wi) => p.cat.words.bn[wi]),
    },
    tileIds: p.wordIndexes.map((wi) => p.cat.id + ":" + wi),
  }));
  const tiles = seededShuffle(
    groups.flatMap((group, gi) => group.tileIds.map((tileId, wi) => ({
      id: tileId,
      group: gi,
      word: { en: group.words.en[wi], bn: group.words.bn[wi] },
    }))),
    rand,
  );
  return { date: dateKey, groups, tiles };
}
export function evaluateGroupsGuess(board, tileIds) {
  const byId = new Map(board.tiles.map((t) => [t.id, t]));
  const counts = [0, 0, 0, 0];
  for (const id of tileIds) {
    const tile = byId.get(id);
    if (tile) counts[tile.group]++;
  }
  const best = Math.max(...counts);
  return {
    correct: tileIds.length === 4 && best === 4,
    group: best === 4 ? counts.indexOf(4) : -1,
    oneAway: best === 3,
    counts,
  };
}
export function groupsShareGrid(board, guesses) {
  const byId = new Map(board.tiles.map((t) => [t.id, t]));
  return guesses.map((guess) => guess
    .map((id) => GROUP_SQUARES[board.groups[byId.get(id)?.group]?.color] || "⬜")
    .join("")).join("\n");
}

// streak: finish all 3 dailies to count the day.
// one missed day per week is covered by a free freeze.
export function applyDailyCompletion(streak, dateKey) {
  const prev = streak && typeof streak === "object" ? streak : {};
  const count = Number(prev.count) || 0;
  const last = prev.lastDate || "";
  const freezeWeek = prev.freezeWeek || "";
  if (last === dateKey) return { count: Math.max(count, 1), lastDate: dateKey, freezeWeek };
  if (!last) return { count: 1, lastDate: dateKey, freezeWeek };
  const gap = dayNumber(dateKey) - dayNumber(last);
  if (gap === 1) return { count: count + 1, lastDate: dateKey, freezeWeek };
  if (gap === 2) {
    const missedWeek = weekKey(addDays(dateKey, -1));
    if (freezeWeek !== missedWeek) {
      return { count: count + 1, lastDate: dateKey, freezeWeek: missedWeek };
    }
  }
  return { count: 1, lastDate: dateKey, freezeWeek };
}
export function effectiveStreak(streak, dateKey) {
  const prev = streak && typeof streak === "object" ? streak : {};
  const count = Number(prev.count) || 0;
  const last = prev.lastDate || "";
  const freezeWeek = prev.freezeWeek || "";
  const freezeAvailable = freezeWeek !== weekKey(dateKey);
  if (!last || !count) return { count: 0, frozen: false, freezeAvailable };
  const gap = dayNumber(dateKey) - dayNumber(last);
  if (gap <= 1) return { count, frozen: false, freezeAvailable };
  if (gap === 2 && freezeWeek !== weekKey(addDays(dateKey, -1))) {
    return { count, frozen: true, freezeAvailable: true };
  }
  return { count: 0, frozen: false, freezeAvailable };
}

// streak badges at 3, 7 and 14 days
export const STREAK_MILESTONES = [3, 7, 14];
export function streakBadge(count) {
  let badge = 0;
  for (const m of STREAK_MILESTONES) if (count >= m) badge = m;
  return badge;
}
export function nextStreakMilestone(count) {
  return STREAK_MILESTONES.find((m) => count < m) || 0;
}

export function wyrPercent(a, b) {
  const total = (Number(a) || 0) + (Number(b) || 0);
  if (!total) return { aPct: 0, bPct: 0, total: 0 };
  const aPct = Math.round(((Number(a) || 0) / total) * 100);
  return { aPct, bPct: 100 - aPct, total };
}
// daily score buckets for the real percentile. score is
// quiz*10 + riddle points + 50 for groups, max about 250.
// percentile is only shown with enough real finishes,
// never invented: below the floor it returns null
export const DAILY_PCT_MIN = 20;
export function dailyBucketForScore(score) {
  const n = Number(score) || 0;
  return n >= 200 ? 4 : n >= 150 ? 3 : n >= 100 ? 2 : n >= 50 ? 1 : 0;
}
export function dailyPercentile(counts, bucket) {
  if (!counts) return null;
  const rows = [0, 1, 2, 3, 4].map((i) => Math.max(0, Number(counts["b" + i]) || 0));
  const total = rows.reduce((a, b) => a + b, 0);
  if (total < DAILY_PCT_MIN) return null;
  const below = rows.slice(0, bucket).reduce((a, b) => a + b, 0);
  const pct = Math.round(((below + rows[bucket] / 2) / total) * 100);
  return { pct: Math.max(1, Math.min(99, pct)), total };
}
// dhaka is utc+6 all year, so next midnight is plain maths
export function msToNextDhakaDay(now = new Date()) {
  const dhaka = new Date(now.getTime() + 6 * 3600000);
  const next = Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), dhaka.getUTCDate() + 1);
  return Math.max(0, next - 6 * 3600000 - now.getTime());
}
export function checkHigherLower(current, challenger, choice) {
  if (!current || !challenger || current.value === challenger.value) return false;
  return choice === "higher"
    ? challenger.value > current.value
    : challenger.value < current.value;
}
export function pickChallenger(current, rand = Math.random, avoidIds = [], scope = "all") {
  const pick = (wantScope) => HIGHER_LOWER_ITEMS.filter((item) => {
    if (wantScope !== "all" && item.scope !== wantScope) return false;
    if (item.metric !== current.metric || item.id === current.id) return false;
    if (avoidIds.includes(item.id)) return false;
    const ratio = Math.max(item.value, current.value) / Math.min(item.value, current.value);
    return ratio >= 1.08;
  });
  // a scope with too few of this metric falls back to all,
  // so the run never dead-ends on a missing challenger
  let options = pick(scope);
  if (!options.length && scope !== "all") options = pick("all");
  if (!options.length) {
    // small metric pool ran dry (cricket wickets has 5):
    // still dodge equal values, and let the oldest recent
    // item back in first instead of repeating a fresh one
    const same = HIGHER_LOWER_ITEMS.filter((item) =>
      item.metric === current.metric && item.id !== current.id && item.value !== current.value);
    for (let keep = avoidIds.length; keep >= 0 && !options.length; keep--) {
      const blocked = keep ? avoidIds.slice(-keep) : [];
      options = same.filter((item) => !blocked.includes(item.id));
    }
  }
  if (!options.length) return null;
  return options[Math.floor(rand() * options.length)];
}

// daily word. bangla tiles are akshara (grapheme
// clusters), so conjuncts and kar signs never split.
// intl.segmenter does the splitting; the fallback keeps
// combining marks glued to their base letter
export function graphemes(text) {
  const clean = String(text || "").normalize("NFC").trim();
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const seg = new Intl.Segmenter("bn", { granularity: "grapheme" });
    return [...seg.segment(clean)].map((part) => part.segment);
  }
  return clean.match(/[^\u09be-\u09cc\u09cd\u0981-\u0983\u09c1-\u09c4\u09d7][\u09be-\u09cc\u09cd\u0981-\u0983\u09c1-\u09c4\u09d7]*/g) || [...clean];
}
export function dailyWordForDate(dateKey, lang) {
  const pool = lang === "bn" ? DAILY_WORDS.bn : DAILY_WORDS.en;
  return pool[cyclePick(pool.length, dateKey, "daily-word-" + (lang === "bn" ? "bn" : "en"))];
}
// wordle-style marks, duplicate aware: exact first,
// then present counts only what is left unmatched
export function scoreWordGuess(guessTiles, answerTiles) {
  const marks = guessTiles.map(() => "absent");
  const left = {};
  answerTiles.forEach((tile, i) => {
    if (guessTiles[i] === tile) marks[i] = "exact";
    else left[tile] = (left[tile] || 0) + 1;
  });
  guessTiles.forEach((tile, i) => {
    if (marks[i] === "exact") return;
    if (left[tile] > 0) { marks[i] = "present"; left[tile]--; }
  });
  return marks;
}
export const WORD_MARKS = { exact: "🟩", present: "🟨", absent: "⬜" };

// impostor vs bots. scripted, no ai: honest bots give
// real clues, the impostor hides behind a vague one.
// difficulty moves how sharp the bots vote
export function createBotRound(rand = Math.random, difficulty = "normal", forceRole = "", avoidWordId = "") {
  // never the same secret word two rounds in a row
  const pool = BOT_WORDS.filter((w) => w.id !== avoidWordId);
  const word = pool[Math.floor(rand() * pool.length)] || BOT_WORDS[0];
  const youImpostor = forceRole === "impostor" ? true
    : forceRole === "honest" ? false : rand() < 0.35;
  const impostorBot = youImpostor ? -1 : Math.floor(rand() * BOT_PLAYERS.length);
  const clueOrder = seededShuffle([0, 1, 2], rand);
  const vagueOrder = seededShuffle([0, 1], rand);
  const bots = BOT_PLAYERS.map((bot, i) => {
    const isImpostor = i === impostorBot;
    const clueIdx = isImpostor
      ? vagueOrder[0]
      : clueOrder[i % clueOrder.length];
    return {
      ...bot,
      isImpostor,
      clue: isImpostor
        ? { en: word.vague.en[clueIdx], bn: word.vague.bn[clueIdx] }
        : { en: word.clues.en[clueIdx], bn: word.clues.bn[clueIdx] },
      // how suspicious the clue reads, 0 clean to 2 vague
      suspicion: isImpostor ? (difficulty === "hard" ? 1 : 2) : (difficulty === "easy" ? 0 : (i % 3 === 0 ? 1 : 0)),
    };
  });
  return { word, youImpostor, impostorBot, bots, difficulty };
}
// bots vote: mostly at the most suspicious clue, with
// difficulty deciding how often they get fooled. when
// you are the impostor, your clue quality is the tell
export function botVotes(round, yourSuspicion = 1, rand = Math.random) {
  const accuracy = { easy: 0.85, normal: 0.7, hard: 0.55 }[round.difficulty] || 0.7;
  return round.bots.map((bot) => {
    if (round.youImpostor) {
      // suspicion 0 blends in, 2 sticks out
      const pYou = [0.15, 0.45, 0.8][Math.max(0, Math.min(2, yourSuspicion))] * (round.difficulty === "easy" ? 1.1 : round.difficulty === "hard" ? 0.85 : 1);
      if (rand() < Math.min(0.92, pYou)) return "you";
      const others = round.bots.filter((b) => b.id !== bot.id);
      return others[Math.floor(rand() * others.length)].id;
    }
    if (bot.isImpostor) {
      const others = round.bots.filter((b) => b.id !== bot.id);
      return others[Math.floor(rand() * others.length)].id;
    }
    if (rand() < accuracy) return round.bots[round.impostorBot].id;
    const others = round.bots.filter((b) => b.id !== bot.id && !b.isImpostor);
    return others.length && rand() < 0.8
      ? others[Math.floor(rand() * others.length)].id : "you";
  });
}

// weekly same-phone league: daily scores by name
export function leagueStandings(league, week) {
  const rows = (league && league[week]) || [];
  return [...rows]
    .map((row) => ({
      name: row.name,
      total: Object.values(row.days || {}).reduce((a, b) => a + (Number(b) || 0), 0),
      days: Object.keys(row.days || {}).length,
    }))
    .sort((a, b) => b.total - a.total || b.days - a.days);
}
export function leagueAddScore(league, week, name, dateKey, score) {
  const next = { ...(league || {}) };
  const rows = [...(next[week] || [])];
  const clean = String(name || "").trim().slice(0, 24);
  if (!clean) return next;
  const at = rows.findIndex((r) => r.name.toLowerCase() === clean.toLowerCase());
  if (at >= 0) {
    rows[at] = { ...rows[at], days: { ...(rows[at].days || {}), [dateKey]: Math.max(0, Math.round(score) || 0) } };
  } else {
    rows.push({ name: clean, days: { [dateKey]: Math.max(0, Math.round(score) || 0) } });
  }
  next[week] = rows.slice(0, 24);
  return next;
}

// share card text wrapping, plain and testable
export function wrapCardLines(text, maxChars = 26) {
  const out = [];
  for (const raw of String(text || "").split("\n")) {
    let line = raw;
    while (line.length > maxChars) {
      let cut = line.lastIndexOf(" ", maxChars);
      if (cut < 8) cut = maxChars;
      out.push(line.slice(0, cut).trim());
      line = line.slice(cut).trim();
    }
    out.push(line);
  }
  return out.filter((l, i) => l || i === 0);
}

// block yard pieces, cells are [row, col] from top-left
export const BLOCK_PIECES = [
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 1], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
];
export function emptyBlockGrid(size = 8) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}
export function canPlaceBlock(grid, cells, row, col) {
  return cells.every(([dr, dc]) => {
    const r = row + dr;
    const c = col + dc;
    return r >= 0 && c >= 0 && r < grid.length && c < grid[0].length && !grid[r][c];
  });
}
export function placeBlock(grid, cells, row, col, color = 1) {
  if (!canPlaceBlock(grid, cells, row, col)) return null;
  const next = grid.map((r) => [...r]);
  for (const [dr, dc] of cells) next[row + dr][col + dc] = color;
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < next.length; r++) {
    if (next[r].every((v) => v)) fullRows.push(r);
  }
  for (let c = 0; c < next[0].length; c++) {
    if (next.every((r) => r[c])) fullCols.push(c);
  }
  for (const r of fullRows) next[r].fill(0);
  for (const c of fullCols) for (const rowArr of next) rowArr[c] = 0;
  const lines = fullRows.length + fullCols.length;
  return {
    grid: next,
    lines,
    points: cells.length + lines * 10 + (lines > 1 ? (lines - 1) * 10 : 0),
  };
}
export function blockGameOver(grid, piecesCells) {
  return !piecesCells.some((cells) => {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[0].length; c++) {
        if (canPlaceBlock(grid, cells, r, c)) return true;
      }
    }
    return false;
  });
}
export function randomBlockPiece(rand = Math.random) {
  // smaller pieces a bit more often, keeps runs going
  const pool = [...BLOCK_PIECES, ...BLOCK_PIECES.slice(0, 10)];
  const cells = pool[Math.floor(rand() * pool.length)];
  return { cells, color: 1 + Math.floor(rand() * 4), used: false };
}

// merge, 2048 style
export function emptyMergeGrid() {
  return Array.from({ length: 4 }, () => Array(4).fill(0));
}
function slideLine(line) {
  const tiles = line.filter((v) => v);
  const out = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      gained += tiles[i] * 2;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { line: out, gained };
}
export function moveMerge(grid, dir) {
  const next = emptyMergeGrid();
  let gained = 0;
  for (let i = 0; i < 4; i++) {
    let line;
    if (dir === "left") line = [...grid[i]];
    else if (dir === "right") line = [...grid[i]].reverse();
    else if (dir === "up") line = grid.map((r) => r[i]);
    else line = grid.map((r) => r[i]).reverse();
    const slid = slideLine(line);
    gained += slid.gained;
    const placed = (dir === "right" || dir === "down") ? [...slid.line].reverse() : slid.line;
    for (let j = 0; j < 4; j++) {
      if (dir === "left" || dir === "right") next[i][j] = placed[j];
      else next[j][i] = placed[j];
    }
  }
  const moved = JSON.stringify(next) !== JSON.stringify(grid);
  return { grid: next, gained, moved, won: next.flat().some((v) => v >= 2048) };
}
export function spawnMergeTile(grid, rand = Math.random) {
  const empty = [];
  grid.forEach((row, r) => row.forEach((v, c) => { if (!v) empty.push([r, c]); }));
  if (!empty.length) return grid;
  const next = grid.map((r) => [...r]);
  const [r, c] = empty[Math.floor(rand() * empty.length)];
  next[r][c] = rand() < 0.9 ? 2 : 4;
  return next;
}
export function mergeGameOver(grid) {
  if (grid.flat().some((v) => !v)) return false;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return false;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return false;
    }
  }
  return true;
}

// snake
export const SNAKE_SIZE = 18;
export function createSnakeState(rand = Math.random) {
  const mid = Math.floor(SNAKE_SIZE / 2);
  const state = {
    size: SNAKE_SIZE,
    snake: [{ x: mid, y: mid }, { x: mid - 1, y: mid }, { x: mid - 2, y: mid }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    dirQueue: [],
    food: { x: mid + 4, y: mid },
    score: 0,
    eaten: 0,
    over: false,
  };
  state.food = spawnSnakeFood(state, rand);
  return state;
}
export function spawnSnakeFood(state, rand = Math.random) {
  const taken = new Set(state.snake.map((s) => s.x + "," + s.y));
  const empty = [];
  for (let y = 0; y < state.size; y++) {
    for (let x = 0; x < state.size; x++) {
      if (!taken.has(x + "," + y)) empty.push({ x, y });
    }
  }
  return empty.length ? empty[Math.floor(rand() * empty.length)] : { x: -1, y: -1 };
}
export function setSnakeDirection(state, dir) {
  // buffer up to two turns, so a fast up-then-left swipe
  // pair both land instead of the second being dropped.
  // each turn is checked against the last queued one,
  // never against a stale heading, so no neck reversals
  const queue = Array.isArray(state.dirQueue) ? [...state.dirQueue] : [];
  const last = queue[queue.length - 1] || state.nextDir || state.dir;
  if (dir.x === last.x && dir.y === last.y) return state;
  if (state.snake.length > 1 && dir.x === -last.x && dir.y === -last.y) return state;
  if (queue.length >= 2) return state;
  queue.push(dir);
  return { ...state, dirQueue: queue, nextDir: queue[0] };
}
export function stepSnake(state, rand = Math.random) {
  if (state.over) return state;
  const queue = Array.isArray(state.dirQueue) ? [...state.dirQueue] : [];
  const dir = queue.length ? queue.shift() : state.nextDir;
  const head = { x: state.snake[0].x + dir.x, y: state.snake[0].y + dir.y };
  const eating = head.x === state.food.x && head.y === state.food.y;
  const body = eating ? state.snake : state.snake.slice(0, -1);
  const hitWall = head.x < 0 || head.y < 0 || head.x >= state.size || head.y >= state.size;
  const hitSelf = body.some((s) => s.x === head.x && s.y === head.y);
  if (hitWall || hitSelf) return { ...state, dir, dirQueue: [], nextDir: dir, over: true };
  const snake = [head, ...body];
  const next = {
    ...state,
    dir,
    dirQueue: queue,
    nextDir: queue[0] || dir,
    snake,
    score: state.score + (eating ? 10 : 0),
    eaten: state.eaten + (eating ? 1 : 0),
  };
  if (eating) next.food = spawnSnakeFood(next, rand);
  return next;
}
export function snakeSpeedMs(state) {
  return Math.max(80, 170 - Math.floor((state.eaten || 0) / 4) * 12);
}

// memory match
export function createMemoryDeck(rand = Math.random, pairs = 8) {
  const symbols = seededShuffle(MEMORY_SYMBOLS, rand).slice(0, Math.max(2, Math.min(MEMORY_SYMBOLS.length, pairs)));
  const cards = symbols.flatMap((symbol, pairId) => [
    { symbol, pairId, faceUp: false, matched: false },
    { symbol, pairId, faceUp: false, matched: false },
  ]);
  return seededShuffle(cards, rand);
}
export function flipMemory(cards, index) {
  const next = cards.map((c) => ({ ...c }));
  const card = next[index];
  if (!card || card.faceUp || card.matched) return { cards: next, result: "ignored" };
  const open = next.filter((c) => c.faceUp && !c.matched);
  if (open.length >= 2) return { cards: next, result: "ignored" };
  card.faceUp = true;
  if (!open.length) return { cards: next, result: "first" };
  if (open[0].pairId === card.pairId) {
    open[0].matched = true;
    card.matched = true;
    const done = next.every((c) => c.matched);
    return { cards: next, result: done ? "done" : "match" };
  }
  return { cards: next, result: "miss" };
}
export function closeMemoryMisses(cards) {
  return cards.map((c) => (c.matched ? c : { ...c, faceUp: false }));
}

// storage with a memory fallback, so node and private
// mode never crash the games
const memoryStore = new Map();
function storeGet(key, fallback) {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(key) : memoryStore.get(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function storeSet(key, value) {
  try {
    const raw = JSON.stringify(value);
    if (typeof localStorage !== "undefined") localStorage.setItem(key, raw);
    else memoryStore.set(key, raw);
  } catch { /* full or blocked, game still plays */ }
}

export function createSolo(ctx = {}) {
  const lang = () => (typeof ctx.lang === "function" ? ctx.lang() : ctx.lang) === "en" ? "en" : "bn";
  const esc = typeof ctx.esc === "function"
    ? ctx.esc
    : (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const cue = (name) => { try { ctx.cue && ctx.cue(name); } catch { /* no sound */ } };
  // same toggle as the cues, vibration obeys it too
  const soundOn = () => {
    if (typeof ctx.sound === "function") return !!ctx.sound();
    if (typeof ctx.sound === "boolean") return ctx.sound;
    try { return typeof localStorage === "undefined" || localStorage.getItem("pd_sound") !== "off"; }
    catch { return true; }
  };
  const toast = (msg) => { try { ctx.toast && ctx.toast(msg); } catch { /* ignore */ } };
  const L = (en, bn) => (lang() === "bn" ? bn : en);
  const fmt = (n) => formatSoloCount(n, lang());
  const fmtVal = (n) => formatSoloValue(n, lang());
  const text = (item) => esc(item ? (item[lang()] || item.en || item.bn || "") : "");
  const scopeLabel = (scope) => scope === "bd" ? L("Bangladesh", "বাংলাদেশ") : L("Global", "সারা বিশ্ব");

  let currentId = null;
  const externalNav = typeof ctx.openSolo === "function";
  let timers = [];
  let keyHandler = null;
  let quizDeadline = 0;
  let quizDeadlineKey = "";
  let memoryStartedAt = 0;

  // daily record, one per dhaka date
  function freshDaily(date) {
    return {
      date,
      groups: { selected: [], solved: [], mistakes: 0, guesses: [], status: "playing", msg: "" },
      riddle: { clues: 1, status: "playing", points: 0, wrong: 0, showChoices: false, deadChoices: [], msg: "" },
      quiz: { idx: 0, answers: [], status: "playing", timerOn: false },
    };
  }
  let daily = storeGet("pd_solo_daily", null);
  function ensureDaily() {
    const today = dateKeyDhaka();
    if (!daily || daily.date !== today) {
      daily = freshDaily(today);
      storeSet("pd_solo_daily", daily);
    }
    return daily;
  }
  ensureDaily();
  let streak = storeGet("pd_solo_streak", { count: 0, lastDate: "", freezeWeek: "" });
  let best = storeGet("pd_solo_best", {});
  let wyrLocal = storeGet("pd_solo_wyr", {});
  // make it yours, per solo game, saved on this phone
  const TWEAKS = {
    "daily-groups": { key: "mistakes", label: ["Mistakes allowed", "কয়টা ভুল চলবে"], def: 4,
      options: [[3, "3 · hard", "৩ · কঠিন"], [4, "4", "৪"], [6, "6 · chill", "৬ · আরাম"]] },
    "daily-riddle": { key: "startClues", label: ["Clues at start", "শুরুতে ক্লু"], def: 1,
      options: [[1, "1", "১"], [2, "2", "২"]] },
    "daily-quiz": { key: "timerSecs", label: ["Timer per question", "প্রতি প্রশ্নে সময়"], def: 15,
      options: [[0, "Off", "বন্ধ"], [10, "10s", "১০ সেকেন্ড"], [15, "15s", "১৫ সেকেন্ড"], [30, "30s", "৩০ সেকেন্ড"]] },
    "wyr": { key: "roundLen", label: ["Round length", "রাউন্ড কত লম্বা"], def: 10,
      options: [[5, "5 picks", "৫টা"], [10, "10 picks", "১০টা"], [0, "Endless", "শেষ নাই"]] },
    "higher-lower": { key: "scope", label: ["Numbers from", "সংখ্যা কোথাকার"], def: "all",
      options: [["all", "All", "সব"], ["bd", "Bangladesh", "বাংলাদেশ"], ["global", "Global", "সারা বিশ্ব"]] },
    "block-yard": { key: "tray", label: ["Pieces in tray", "ট্রেতে পিস"], def: 3,
      options: [[3, "3", "৩"], [2, "2 · hard", "২ · কঠিন"]] },
    "snake": { key: "speed", label: ["Speed", "গতি"], def: "normal",
      options: [["calm", "Calm", "ধীরে"], ["normal", "Normal", "সাধারণ"], ["fast", "Fast", "ঝটপট"]] },
    "merge": { key: "target", label: ["Target tile", "লক্ষ্য টাইল"], def: 2048,
      options: [[1024, "1024", "১০২৪"], [2048, "2048", "২০৪৮"], [4096, "4096", "৪০৯৬"]] },
    "memory": { key: "pairs", label: ["Pairs", "জোড়া"], def: 8,
      options: [[6, "6 · easy", "৬ · সহজ"], [8, "8", "৮"], [12, "12 · hard", "১২ · কঠিন"]] },
    "impostor-bots": { key: "difficulty", label: ["Bot sharpness", "বট কত চালাক"], def: "normal",
      options: [["easy", "Easy", "সহজ"], ["normal", "Normal", "সাধারণ"], ["hard", "Hard", "কঠিন"]] },
    "daily-word": { key: "tries", label: ["Tries", "কয়বার চেষ্টা"], def: 6,
      options: [[6, "6", "৬"], [8, "8 · chill", "৮ · আরাম"]] },
  };
  let soloCfg = storeGet("pd_solo_cfg", {});
  let showTweak = "";
  function tweakVal(id) {
    const t = TWEAKS[id];
    if (!t) return null;
    const v = (soloCfg[id] || {})[t.key];
    return t.options.some(([o]) => String(o) === String(v)) ? v : t.def;
  }
  function tweakPanel(game) {
    const t = TWEAKS[game.id];
    if (!t || showTweak !== game.id) return "";
    const cur = tweakVal(game.id);
    return `<div class="solo-tweak"><strong>${esc(L("Make it yours", "নিজের মতো সাজাও"))}</strong>
      <span>${esc(L(t.label[0], t.label[1]))}</span>
      <div class="solo-btnrow">${t.options.map(([v, en, bn]) =>
        `<button type="button" class="solo-pill ${String(cur) === String(v) ? "solo-pill-on" : ""}"
          data-act="solo:tweak" data-v="${esc(game.id)}:${esc(v)}">${esc(L(en, bn))}</button>`).join("")}
      </div></div>`;
  }

  let celebrated = storeGet("pd_solo_milestone", "");
  let dailyCounted = "";
  function saveDaily() {
    storeSet("pd_solo_daily", daily);
    const done = dailyDone();
    // funnel: daily 3 finished, once per day per phone
    if (done.count === 3 && dailyCounted !== daily.date) {
      dailyCounted = daily.date;
      try { ctx.onDailyDone && ctx.onDailyDone(daily.date); } catch {}
    }
    if (done.count === 3) {
      streak = applyDailyCompletion(streak, daily.date);
      storeSet("pd_solo_streak", streak);
      const badge = streakBadge(streak.count);
      if (badge && streak.count === badge && celebrated !== daily.date + ":" + badge) {
        celebrated = daily.date + ":" + badge;
        storeSet("pd_solo_milestone", celebrated);
        cue("daily");
        toast(L(`${badge}-day streak badge earned!`, `${fmt(badge)} দিনের ধারার ব্যাজ পেয়ে গেছো!`));
      }
    }
  }
  function dailyScore() {
    ensureDaily();
    return quizScore() * 10 + (daily.riddle.points || 0) + (daily.groups.status === "won" ? 50 : 0);
  }
  function dailyDone() {
    ensureDaily();
    const done = {
      "daily-groups": daily.groups.status !== "playing",
      "daily-riddle": daily.riddle.status !== "playing",
      "daily-quiz": daily.quiz.status !== "playing",
    };
    return { done, count: Object.values(done).filter(Boolean).length };
  }
  function dailyStatus() {
    const { done, count } = dailyDone();
    const eff = effectiveStreak(streak, daily.date);
    return {
      date: daily.date,
      done,
      count,
      total: 3,
      allDone: count === 3,
      streak: eff.count,
      frozen: eff.frozen,
      freezeAvailable: eff.freezeAvailable,
      badge: streakBadge(eff.count),
      nextMilestone: nextStreakMilestone(eff.count),
    };
  }
  // real percentile from score buckets. submit once per
  // day (flag only set when the write lands), read after
  // that. no rules pasted = null = nothing shown
  let dailyPct = storeGet("pd_daily_pct", null);
  let dailyPctTried = "";
  let dailyPctBusy = false;
  function ensureDailyPercentile() {
    const status = dailyStatus();
    if (!status.allDone || typeof ctx.dailyBucket !== "function") return;
    const key = status.date;
    if (dailyPctTried === key || dailyPctBusy) return;
    const bucket = dailyBucketForScore(dailyScore());
    let submitted = false;
    try { submitted = localStorage.getItem("pd_daily_bucket") === status.date; } catch {}
    dailyPctBusy = true;
    Promise.resolve()
      .then(() => ctx.dailyBucket(status.date, bucket, !submitted))
      .then((counts) => {
        // null or too thin yet: leave tried unset, so a
        // later render retries instead of giving up today
        if (!counts) return;
        if (!submitted) {
          try { localStorage.setItem("pd_daily_bucket", status.date); } catch {}
        }
        const found = dailyPercentile(counts, bucket);
        dailyPct = found ? { date: status.date, ...found } : null;
        storeSet("pd_daily_pct", dailyPct);
        if (found) { dailyPctTried = key; rerender(); }
      }).catch(() => { /* retry on a later render */ })
      .finally(() => { dailyPctBusy = false; });
  }
  function dailyCountdownText() {
    const ms = msToNextDhakaDay();
    const totalSecs = Math.floor(ms / 1000);
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const sec = totalSecs % 60;
    const pad = (n) => String(n).padStart(2, "0");
    const raw = h + ":" + pad(m) + ":" + pad(sec);
    return lang() === "bn"
      ? raw.replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])
      : raw;
  }
  let dailyTick = 0;
  function startDailyTick() {
    if (typeof document === "undefined" || dailyTick) return;
    dailyTick = setInterval(() => {
      const el = document.querySelector("[data-daily-countdown]");
      if (!el) { clearInterval(dailyTick); dailyTick = 0; return; }
      el.textContent = dailyCountdownText();
      if (msToNextDhakaDay() < 1000) rerender();
    }, 1000);
  }
  function dailyEndHtml(status) {
    if (!status.allDone) return "";
    ensureDailyPercentile();
    startDailyTick();
    const next = addDays(status.date, 1);
    const pct = dailyPct && dailyPct.date === status.date ? dailyPct : null;
    const marks = DAILY_IDS.map((id) => status.done[id] ? "🟩" : "⬜").join("");
    return `<div class="solo-daily-end" role="status">
      <p class="solo-daily-end-big">${esc(L("All 3 done today!", "আজকের ৩টাই শেষ!"))}</p>
      <p class="solo-sharegrid" aria-hidden="true">${marks}</p>
      <p>${esc(L(`Score ${fmt(dailyScore())} pts · Streak ${fmt(status.streak)} days`,
        `স্কোর ${fmt(dailyScore())} পয়েন্ট · ধারা ${fmt(status.streak)} দিন`))}
      ${status.freezeAvailable
        ? " · " + esc(L("1 free freeze this week", "এই সপ্তাহে ১টা ফ্রি ফ্রিজ"))
        : " · " + esc(L("Freeze used this week", "এই সপ্তাহের ফ্রিজ শেষ"))}</p>
      ${pct ? `<p class="solo-daily-pct">${esc(L(
        `Better than ${fmt(pct.pct)}% of today's ${fmt(pct.total)} finishers`,
        `আজ শেষ করা ${fmt(pct.total)} জনের মধ্যে ${fmt(pct.pct)}%-এর চেয়ে ভালো`))}</p>` : ""}
      <p>${esc(L("Come back tomorrow", "কাল আবার এসো"))} · ${esc(next)}
        · ${esc(L("new Daily 3 in", "নতুন আজকের ৩টা আসবে"))}
        <strong data-daily-countdown>${esc(dailyCountdownText())}</strong></p>
      <button type="button" class="solo-btn solo-btn-coral solo-share-loud" data-act="solo:share" data-v="daily">${esc(L("Share today's grid", "আজকের গ্রিড শেয়ার করো"))}</button>
      <button type="button" class="solo-btn solo-btn-paper" data-act="solo:shareCard" data-v="daily">${esc(L("PNG card", "ছবির কার্ড"))}</button>
    </div>`;
  }
  let league = storeGet("pd_solo_league", {});
  function leagueHtml(status) {
    const week = weekKey(daily.date);
    const rows = leagueStandings(league, week);
    const table = rows.length ? `<ol class="solo-league">${rows.map((row, i) => `
      <li><span>${fmt(i + 1)}</span><strong>${esc(row.name)}</strong>
      <span>${fmt(row.total)} ${esc(L("pts", "পয়েন্ট"))} · ${fmt(row.days)} ${esc(L("days", "দিন"))}</span></li>`).join("")}</ol>` : "";
    const entry = status.allDone ? `
      <div class="solo-field">
        <label for="solo-league-name">${esc(L("Add today's score", "আজকের স্কোর যোগ করো"))} (${fmt(dailyScore())} ${esc(L("pts", "পয়েন্ট"))})</label>
        <input id="solo-league-name" class="solo-input" type="text" maxlength="24" autocomplete="off"
          placeholder="${esc(L("Your name", "তোমার নাম"))}">
      </div>
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:league:add">${esc(L("Add to league", "লিগে যোগ করো"))}</button></div>`
      : `<p class="solo-note">${esc(L("Finish today's Daily 3, then add your score here. Same phone, friends take turns.", "আজকের ৩টা শেষ করে স্কোর যোগ করো। একই ফোনে বন্ধুরা পালা করে খেলতে পারে।"))}</p>`;
    return `<h3 class="solo-section">${esc(L("This week's league", "এই সপ্তাহের লিগ"))}</h3>${table}${entry}`;
  }
  function saveBest() { storeSet("pd_solo_best", best); }
  function bumpBest(key, value) {
    if (value > (best[key] || 0)) { best[key] = value; saveBest(); }
  }

  // anytime run state, kept so a refresh does not wipe a run
  const runs = storeGet("pd_solo_runs", {});
  function saveRuns() {
    storeSet("pd_solo_runs", {
      block: blockState, merge: mergeState, memory: memoryState,
      higher: higherState, snake: snakeState ? { ...snakeState, status: snakeState.status === "playing" ? "paused" : snakeState.status } : null,
    });
  }

  // wyr order is per phone per day, seed stored so a
  // refresh keeps it. no seed meant hashing "undefined",
  // so every phone got the same order every day
  function freshWyrSeed() {
    return "wyr:" + dateKeyDhaka() + ":" + Date.now().toString(36)
      + ":" + Math.floor(Math.random() * 1e9).toString(36);
  }
  function wyrSaved() {
    const saved = storeGet("pd_solo_wyr_seed", null);
    return saved && saved.date === dateKeyDhaka() && saved.seed ? saved : null;
  }
  function wyrSeed() {
    const saved = wyrSaved();
    if (saved) return saved.seed;
    const seed = freshWyrSeed();
    storeSet("pd_solo_wyr_seed", { date: dateKeyDhaka(), seed, pos: 0, roundPos: 0 });
    return seed;
  }
  // the seed alone is not enough: without the position a
  // reload replayed today's questions from the start
  function saveWyrPos() {
    const saved = wyrSaved();
    if (saved) storeSet("pd_solo_wyr_seed", { ...saved, pos: wyrState.pos, roundPos: wyrState.roundPos || 0 });
  }
  function reshuffleWyr(avoidIdx) {
    const seed = freshWyrSeed();
    storeSet("pd_solo_wyr_seed", { date: dateKeyDhaka(), seed, pos: 0, roundPos: 0 });
    const order = seededShuffle(WYR.map((_, i) => i), seed);
    // not the one just voted on, straight again
    if (order.length > 1 && order[0] === avoidIdx) {
      const swap = 1 + Math.floor(Math.random() * (order.length - 1));
      [order[0], order[swap]] = [order[swap], order[0]];
    }
    return order;
  }
  const wyrStart = wyrSaved();
  let wyrState = {
    order: seededShuffle(WYR.map((_, i) => i), wyrSeed()),
    pos: WYR.length ? Math.max(0, Number(wyrStart?.pos) || 0) % WYR.length : 0,
    roundPos: Math.max(0, Number(wyrStart?.roundPos) || 0),
    picked: "", counts: null, source: "", pending: false,
  };
  let botState = null;
  let wordStore = storeGet("pd_solo_word", null);
  function wordState() {
    ensureDaily();
    if (!wordStore || wordStore.date !== daily.date) {
      wordStore = { date: daily.date, bn: { guesses: [], status: "playing" }, en: { guesses: [], status: "playing" } };
      storeSet("pd_solo_word", wordStore);
    }
    return wordStore[lang()];
  }
  let customStore = storeGet("pd_solo_custom", { riddles: [], quiz: [] });
  if (!Array.isArray(customStore.riddles)) customStore.riddles = [];
  if (!Array.isArray(customStore.quiz)) customStore.quiz = [];
  let customPlay = null;
  let customMsg = "";
  let higherState = runs.higher && runs.higher.current ? runs.higher : null;
  if (!higherState) {
    const scope = tweakVal("higher-lower");
    const pool = HIGHER_LOWER_ITEMS.filter((x) => scope === "all" || x.scope === scope);
    const first = pool[Math.floor(Math.random() * pool.length)] || HIGHER_LOWER_ITEMS[0];
    higherState = { current: first, challenger: pickChallenger(first, Math.random, [], scope), score: 0, status: "playing", reveal: null, recent: [first.id] };
  }
  let blockState = runs.block && Array.isArray(runs.block.grid) ? runs.block : null;
  if (!blockState) {
    blockState = {
      grid: emptyBlockGrid(), tray: [randomBlockPiece(), randomBlockPiece(), randomBlockPiece()],
      selected: -1, score: 0, status: "playing", cursor: { r: 0, c: 0 }, msg: "",
    };
  }
  let snakeState = runs.snake && Array.isArray(runs.snake.snake)
    ? { ...runs.snake, status: runs.snake.status === "over" ? "over" : "paused" }
    : { ...createSnakeState(), status: "ready" };
  let mergeState = runs.merge && Array.isArray(runs.merge.grid) ? runs.merge : null;
  if (!mergeState) {
    let grid = spawnMergeTile(spawnMergeTile(emptyMergeGrid()));
    mergeState = { grid, score: 0, status: "playing", won: false, keepGoing: false };
  }
  let memoryState = runs.memory && Array.isArray(runs.memory.cards) ? runs.memory : null;
  if (!memoryState) {
    memoryState = { cards: createMemoryDeck(), moves: 0, status: "playing", elapsed: 0 };
  }

  function gameById(id) { return SOLO_GAMES.find((g) => g.id === id); }

  function rerender() {
    unmount();
    if (typeof ctx.rerender === "function") ctx.rerender();
  }
  function openGame(id) {
    if (externalNav) ctx.openSolo(id);
    else { currentId = id; rerender(); }
  }
  function backToShelf() {
    unmount();
    if (externalNav) ctx.openSolo(null);
    else { currentId = null; rerender(); }
  }

  function siteUrl() {
    if (typeof ctx.siteUrl === "function") return ctx.siteUrl();
    if (typeof location !== "undefined" && location.origin) return location.origin + location.pathname;
    return "https://shehjadnoor.github.io/party-door/";
  }
  // share text builders, spoiler free. every share
  // carries the site link so a forwarded card recruits
  function shareTextRaw(kind) {
    ensureDaily();
    const bn = lang() === "bn";
    const head = bn ? `PartyDoor একা খেলো · ${daily.date}` : `PartyDoor Solo · ${daily.date}`;
    if (kind === "groups") {
      const board = groupsBoardForDate(daily.date);
      const grid = groupsShareGrid(board, daily.groups.guesses);
      const line = daily.groups.status === "won"
        ? (bn ? `আজকের গ্রুপ মিলিয়ে ফেলেছি, ভুল ${fmt(daily.groups.mistakes)}টা` : `Solved Daily Groups, ${daily.groups.mistakes} mistakes`)
        : (bn ? "আজকের গ্রুপে হেরে গেছি" : "Daily Groups beat me today");
      return `${head}\n${line}\n${grid}`;
    }
    if (kind === "riddle") {
      const line = daily.riddle.status === "solved"
        ? (bn ? `একটা ধাঁধা: ${fmt(daily.riddle.clues)} ক্লুতে ধরেছি, ${fmt(daily.riddle.points)} পয়েন্ট` : `Daily Riddle: solved in ${daily.riddle.clues} clues, ${daily.riddle.points} pts`)
        : (bn ? "একটা ধাঁধা আজ আমাকে হারিয়েছে" : "The Daily Riddle beat me today");
      return `${head}\n${line}`;
    }
    if (kind === "quiz") {
      const score = quizScore();
      return `${head}\n${bn ? `আজকের কুইজ: ${fmt(score)}/${fmt(10)}` : `Daily Quiz: ${score}/10`}`;
    }
    if (kind === "higher") {
      return bn ? `PartyDoor কোনটা বেশি: টানা ${fmt(higherState.score)}টা ঠিক!` : `PartyDoor Higher or Lower: ${higherState.score} in a row!`;
    }
    if (kind === "block") {
      return bn ? `PartyDoor ব্লক বসাও: ${fmt(blockState.score)} পয়েন্ট` : `PartyDoor Block Yard: ${blockState.score} pts`;
    }
    if (kind === "snake") {
      return bn ? `PartyDoor সাপের দৌড়: ${fmt(snakeState.score)} পয়েন্ট` : `PartyDoor Snake Run: ${snakeState.score} pts`;
    }
    if (kind === "merge") {
      return bn ? `PartyDoor মিলাও: ${fmt(mergeState.score)} পয়েন্ট` : `PartyDoor Merge: ${mergeState.score} pts`;
    }
    if (kind === "memory") {
      return bn ? `PartyDoor জোড়া মেলাও: ${fmt(memoryState.moves)} চালে শেষ` : `PartyDoor Memory Match: done in ${memoryState.moves} moves`;
    }
    if (kind === "word") {
      const st = wordState();
      const grid = st.guesses.map((g) => g.marks.map((m) => WORD_MARKS[m]).join("")).join("\n");
      const line = st.status === "won"
        ? (bn ? `আজকের শব্দ ${fmt(st.guesses.length)} চেষ্টায় ধরে ফেলেছি` : `Daily Word solved in ${st.guesses.length} tries`)
        : (bn ? "আজকের শব্দটা আমাকে হারিয়েছে" : "The Daily Word beat me today");
      return `${head}\n${line}\n${grid}`;
    }
    if (kind === "bots") {
      const line = botState && botState.won
        ? (bn ? "বটদের মাঝে ফাঁকিবাজকে ধরে ফেলেছি!" : "Caught the impostor among the bots!")
        : (bn ? "বটদের ফাঁকিবাজটা পালিয়ে গেল" : "The bot impostor got away");
      return `${head}\n${line}`;
    }
    // whole daily card, spoiler free grid first
    const status = dailyStatus();
    const marks = DAILY_IDS.map((id) => status.done[id] ? "🟩" : "⬜").join("");
    const quizLine = daily.quiz.status !== "playing" ? ` · ${bn ? "কুইজ" : "Quiz"} ${fmt(quizScore())}/${fmt(10)}` : "";
    const grid = daily.groups.guesses && daily.groups.guesses.length
      ? "\n" + groupsShareGrid(groupsBoardForDate(daily.date), daily.groups.guesses) : "";
    const pct = dailyPct && dailyPct.date === daily.date ? dailyPct : null;
    const pctLine = pct
      ? "\n" + (bn ? `আজ শেষ করা ${fmt(pct.total)} জনের মধ্যে ${fmt(pct.pct)}%-এর চেয়ে ভালো`
        : `Better than ${fmt(pct.pct)}% of today's ${fmt(pct.total)} finishers`) : "";
    return `${head}\n${marks} ${fmt(status.count)}/${fmt(3)}${quizLine}${grid}\n${bn ? `স্কোর ${fmt(dailyScore())} · ধারা ${fmt(status.streak)} দিন` : `Score ${fmt(dailyScore())} · Streak ${status.streak} days`}${pctLine}`;
  }
  function shareTextFor(kind) {
    const raw = shareTextRaw(kind);
    const url = siteUrl();
    return url && !raw.includes(url) ? raw + "\n" + url : raw;
  }
  // poster png card, same look as the party result card
  async function makeSoloCard(kind) {
    if (typeof document === "undefined") return null;
    try {
      await Promise.all([
        document.fonts.load("190px Anton"),
        document.fonts.load("700 46px 'Hind Siliguri'"),
        document.fonts.load("800 52px 'Hind Siliguri'"),
      ]);
    } catch {}
    const canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 1350;
    const c = canvas.getContext("2d");
    c.fillStyle = "#1d3fe0"; c.fillRect(0, 0, 1080, 1350);
    c.fillStyle = "#ffc531"; c.fillRect(756, 72, 252, 252);
    c.fillStyle = "#101e6e"; c.fillRect(828, 108, 108, 216);
    c.fillStyle = "#ff5a4e";
    c.beginPath(); c.moveTo(882, 108); c.lineTo(936, 324); c.lineTo(882, 324); c.closePath(); c.fill();
    c.fillStyle = "#fff7e8";
    c.beginPath(); c.arc(920, 208, 10, 0, 7); c.fill();
    c.textAlign = "left";
    c.font = "190px Anton, 'Archivo Black', Arial, sans-serif";
    c.fillStyle = "#fff7e8"; c.fillText("PARTY", 64, 252);
    c.fillStyle = "#ffc531"; c.fillText("DOOR", 64, 428);
    const doorW = c.measureText("DOOR").width;
    c.fillStyle = "#ff5a4e"; c.fillText(".", 64 + doorW, 428);
    // wrap by measured pixels, not character count, so the
    // bn head stays on one line and grid rows never rewrap.
    // then shrink the step so every line fits, no dropped rows
    const maxW = 944;
    const lines = [];
    shareTextRaw(kind).split("\n").forEach((raw, rawIdx) => {
      const head = rawIdx === 0;
      c.font = (head ? "800 52px" : "700 46px") + " 'Hind Siliguri', system-ui, sans-serif";
      let line = "";
      const push = () => { if (line) lines.push({ text: line, head }); line = ""; };
      for (const word of raw.split(" ")) {
        if (!word) continue;
        if (c.measureText(word).width > maxW) {
          push();
          let chunk = "";
          for (const g of graphemes(word)) {
            if (chunk && c.measureText(chunk + g).width > maxW) {
              lines.push({ text: chunk, head });
              chunk = g;
            } else chunk += g;
          }
          line = chunk;
        } else if (!line || c.measureText(line + " " + word).width <= maxW) {
          line = line ? line + " " + word : word;
        } else {
          push();
          line = word;
        }
      }
      push();
    });
    const step = Math.min(74, Math.floor(630 / Math.max(1, lines.length)));
    const scale = step / 74;
    let y = 580;
    for (const line of lines) {
      const px = Math.max(20, Math.floor((line.head ? 52 : 46) * scale));
      c.font = (line.head ? "800 " : "700 ") + px + "px 'Hind Siliguri', system-ui, sans-serif";
      c.fillStyle = line.head ? "#ffc531" : "#fff7e8";
      c.fillText(line.text, 68, y);
      y += step;
    }
    c.font = "700 40px 'Hind Siliguri', system-ui, sans-serif";
    c.fillStyle = "#c9d2ff";
    c.fillText(siteUrl().replace(/^https?:\/\//, ""), 68, 1278);
    return canvas;
  }
  async function shareCardFile(kind) {
    const canvas = await makeSoloCard(kind);
    if (!canvas || !canvas.toBlob) return false;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return false;
    const file = new File([blob], "partydoor-solo.png", { type: "image/png" });
    if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: shareTextFor(kind) });
      return true;
    }
    return false;
  }
  async function downloadCard(kind) {
    const canvas = await makeSoloCard(kind);
    if (!canvas) { toast(L("Card not available here", "এখানে কার্ড হবে না")); return; }
    const a = document.createElement("a");
    a.download = "partydoor-solo.png";
    a.href = canvas.toDataURL("image/png");
    a.click();
  }
  async function doShare(kind) {
    const value = shareTextFor(kind);
    try {
      // png card + text first; apps that refuse files
      // (messenger on some phones) get the text + link
      if (await shareCardFile(kind)) return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    if (typeof ctx.shareText === "function") { ctx.shareText(value); return; }
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ text: value }).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value).then(() => toast(L("Copied — paste it anywhere", "কপি হয়েছে — যেখানে খুশি পেস্ট করো"))).catch(() => {});
    } else {
      toast(value);
    }
  }
  function doInvite() {
    if (typeof ctx.invite === "function") ctx.invite();
    else toast(L("Open PartyDoor with friends", "বন্ধুদের নিয়ে PartyDoor খোলো"));
  }
  function resultActions(kind) {
    return `<div class="solo-btnrow">
      <button type="button" class="solo-btn solo-btn-coral" data-act="solo:share" data-v="${esc(kind)}">${esc(L("Share result", "রেজাল্ট শেয়ার করো"))}</button>
      <button type="button" class="solo-btn solo-btn-paper" data-act="solo:shareCard" data-v="${esc(kind)}">${esc(L("PNG card", "ছবির কার্ড"))}</button>
      <button type="button" class="solo-btn solo-btn-paper" data-act="solo:invite">${esc(L("Invite friends", "বন্ধুদের ডাকো"))}</button>
    </div>`;
  }
  function header(game) {
    const h = helpFor(game.id);
    let firstTime = false;
    try { firstTime = h && !localStorage.getItem("pd_seen_" + game.id); } catch {}
    return `<div class="solo-head">
      <button type="button" class="solo-pill" data-act="solo:shelf">← ${esc(L("Solo games", "একা খেলো"))}</button>
      <span class="solo-tag ${game.kind === "daily" ? "solo-tag-solid" : ""}">${esc(game.kind === "daily" ? L("Daily", "আজকের") : L("Anytime", "যেকোনো সময়"))} · ${fmt(game.mins)} ${esc(L("min", "মিনিট"))}</span>
      <button type="button" class="help-btn" data-act="helpOpen" data-v="${esc(game.id)}" aria-label="${esc(L("How to play", "কীভাবে খেলবা"))}">?</button>
      <button type="button" class="solo-pill" data-act="solo:tweakOpen" data-v="${esc(game.id)}">${esc(L("Make it yours", "নিজের মতো সাজাও"))}</button>
    </div>
    <h2 class="solo-title">${text(game.name)}</h2>
    <p class="solo-sub">${text(game.sub)}</p>
    ${firstTime ? `<p class="hint-line">${esc(lang() === "bn" ? h.hint.bn : h.hint.en)}</p>` : ""}
    ${tweakPanel(game)}`;
  }
  function bestLine(key, labelEn, labelBn) {
    if (!best[key]) return "";
    return `<span class="solo-best">${esc(L(labelEn, labelBn))} ${fmt(best[key])}</span>`;
  }

  function renderShelf() {
    ensureDaily();
    if (!externalNav && currentId) return renderGame(currentId);
    const status = dailyStatus();
    const dailyRows = SOLO_GAMES.filter((g) => g.kind === "daily").map((g) => `
      <div class="game-row-wrap"><button type="button" class="solo-row ${status.done[g.id] ? "solo-row-done" : ""}" data-act="solo:open" data-v="${esc(g.id)}">
        <span class="solo-mark solo-mark-${esc(g.tone)}">${esc(/^\d+$/.test(g.mark) ? fmt(Number(g.mark)) : g.mark)}</span>
        <span class="solo-row-main">
          <strong>${text(g.name)}</strong>
          <small>${text(g.sub)}</small>
        </span>
        <span class="solo-row-side">${status.done[g.id]
          ? `<span class="solo-done">✓ ${esc(L("Done", "শেষ"))}</span>`
          : `${fmt(g.mins)} ${esc(L("min", "মিনিট"))}`}</span>
      </button><button type="button" class="help-btn" data-act="helpOpen" data-v="${esc(g.id)}" aria-label="${esc(L("How to play", "কীভাবে খেলবা"))}">?</button></div>`).join("");
    const anytimeCards = SOLO_GAMES.filter((g) => g.kind === "anytime").map((g) => `
      <div class="solo-card-wrap"><button type="button" class="solo-card" data-act="solo:open" data-v="${esc(g.id)}">
        <span class="solo-mark solo-mark-${esc(g.tone)}">${esc(g.mark)}</span>
        <strong>${text(g.name)}</strong>
        <small>${text(g.sub)}</small>
        ${g.id === "block-yard" ? bestLine("block", "Best", "সেরা") : ""}
        ${g.id === "snake" ? bestLine("snake", "Best", "সেরা") : ""}
        ${g.id === "merge" ? bestLine("merge", "Best", "সেরা") : ""}
        ${g.id === "higher-lower" ? bestLine("higher", "Best run", "সেরা ধারা") : ""}
        ${g.id === "memory" && best.memoryMoves ? `<span class="solo-best">${esc(L("Best", "সেরা"))} ${fmt(best.memoryMoves)} ${esc(L("moves", "চাল"))}</span>` : ""}
      </button><button type="button" class="help-btn solo-card-help" data-act="helpOpen" data-v="${esc(g.id)}" aria-label="${esc(L("How to play", "কীভাবে খেলবা"))}">?</button></div>`).join("");
    return `<section class="solo-root">
      <div class="solo-hero">
        <h2 class="solo-hero-title">${esc(L("Solo", "একা খেলো"))}<span class="solo-dot">.</span></h2>
        <p>${esc(L("Bored alone? Daily puzzles plus quick games, no room code needed.", "একা বোর লাগছে? আজকের পাজল আর ঝটপট গেম, রুম কোড লাগবে না।"))}</p>
        <p class="solo-streak-line">${esc(status.allDone
          ? status.streak > 0
            ? L(`${status.streak} days in a row! Today is done, come back tomorrow.`,
                `টানা ${fmt(status.streak)} দিন! আজকেরটা শেষ, কাল আবার এসো।`)
            : L("Today is done, come back tomorrow.", "আজকেরটা শেষ, কাল আবার এসো।")
          : status.streak > 0
            ? L(`You have played ${status.streak} ${status.streak === 1 ? "day" : "days"} in a row. Finish today's 3 to keep it going.`,
                `তুমি টানা ${fmt(status.streak)} দিন খেলছো। আজকের ৩টা শেষ করলেই ধারাটা থাকবে।`)
            : L("Finish today's 3 and your streak starts.",
                "আজকের ৩টা শেষ করলেই তোমার ধারা শুরু হবে।"))}${status.frozen
          ? " " + esc(L("You missed a day, but this week's one free pass saved the streak.",
              "একদিন বাদ গেছে, তবু ধারা আছে — এই সপ্তাহের একটা ছাড় কাজে লেগেছে।"))
          : status.streak > 0 && status.freezeAvailable && !status.allDone
            ? " " + esc(L("Miss one day this week and the streak still survives.",
                "এই সপ্তাহে একদিন বাদ গেলেও ধারা ভাঙবে না।"))
            : ""}</p>
        <div class="solo-daily-progress">
          <span class="daily-dots" role="img" aria-label="${esc(L(`Today ${status.count} of 3 done`, `আজকের ${fmt(status.count)}/৩ শেষ`))}">${DAILY_IDS.map((id) => `<i class="${status.done[id] ? "done" : ""}">${status.done[id] ? "✓" : ""}</i>`).join("")}</span>
          <span>${esc(L(`Today ${status.count}/3 done`, `আজকের ${fmt(status.count)}/৩ শেষ`))}</span>
          ${status.badge ? `<span class="solo-chip solo-chip-badge">★ ${fmt(status.badge)} ${esc(L("day badge", "দিনের ব্যাজ"))}</span>` : ""}
          ${status.nextMilestone && !status.badge ? `<span class="solo-chip">${esc(L(`Next badge at ${status.nextMilestone} days`, `পরের ব্যাজ ${fmt(status.nextMilestone)} দিনে`))}</span>` : ""}
        </div>
      </div>
      ${status.allDone && status.badge && status.streak === status.badge
        ? `<p class="solo-msg solo-milestone" role="status">★ ${esc(L(`${status.badge}-day streak! Badge earned. Keep it going tomorrow.`, `${fmt(status.badge)} দিনের ধারা! ব্যাজ পেয়ে গেছো। কালও চালিয়ে যাও।`))}</p>` : ""}
      <h3 class="solo-section">${esc(L("Daily 3", "আজকের ৩টা"))}</h3>
      <p class="solo-note">${esc(L("Same puzzles for everyone today. Finish all 3 to keep the streak.", "আজ সবার জন্য একই পাজল। ধারা ধরে রাখতে ৩টাই শেষ করো।"))}</p>
      <div class="solo-rows">${dailyRows}</div>
      ${status.allDone ? dailyEndHtml(status)
        : status.count ? `<div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:share" data-v="daily">${esc(L("Share today's card", "আজকের কার্ড শেয়ার করো"))}</button></div>` : ""}
      ${leagueHtml(status)}
      <h3 class="solo-section">${esc(L("Anytime", "যেকোনো সময়"))}</h3>
      <div class="solo-grid">${anytimeCards}</div>
      <div class="solo-btnrow">
        <button type="button" class="solo-btn solo-btn-paper" data-act="solo:invite">${esc(L("Play with friends instead", "বরং বন্ধুদের সাথে খেলো"))}</button>
        <button type="button" class="solo-btn solo-btn-ghost" data-act="solo:home">${esc(L("Home", "হোম"))}</button>
      </div>
    </section>`;
  }

  function renderGroups() {
    ensureDaily();
    const board = groupsBoardForDate(daily.date);
    const state = daily.groups;
    const solvedSet = new Set(state.solved);
    const remaining = board.tiles.filter((t) => !solvedSet.has(t.group));
    const order = state.order && state.order.length === remaining.length
      ? state.order.map((id) => remaining.find((t) => t.id === id)).filter(Boolean)
      : remaining;
    const tiles = order.length === remaining.length ? order : remaining;
    const solvedHtml = board.groups
      .filter((g, gi) => solvedSet.has(gi) || state.status === "lost")
      .map((g) => `<div class="solo-group solo-group-${esc(g.color)}">
          <strong>${text(g.name)} <span class="solo-scope">${esc(scopeLabel(g.scope))}</span></strong>
          <span>${g.words[lang()].map((w) => esc(w)).join(" · ")}</span>
        </div>`).join("");
    const mistakesLeft = Math.max(0, Number(tweakVal("daily-groups")) - state.mistakes);
    let body = "";
    if (state.status === "playing") {
      body = `
        <div class="solo-meta-row">
          <span>${esc(L("Pick 4 that belong together", "একসাথে যায় এমন ৪টা বেছে নাও"))}</span>
          <span class="solo-lives" aria-label="${esc(L("Mistakes left", "ভুল বাকি"))}">${"●".repeat(mistakesLeft)}${"○".repeat(state.mistakes)}</span>
        </div>
        ${state.msg ? `<p class="solo-msg" role="status">${esc(state.msg)}</p>` : ""}
        <div class="solo-wordgrid">
          ${tiles.map((tile) => `<button type="button" class="solo-word ${state.selected.includes(tile.id) ? "solo-word-sel" : ""}"
            data-act="solo:groups:toggle" data-v="${esc(tile.id)}" aria-pressed="${state.selected.includes(tile.id)}">${text(tile.word)}</button>`).join("")}
        </div>
        <div class="solo-btnrow solo-groups-actions">
          <button type="button" class="solo-btn solo-btn-ghost" data-act="solo:groups:shuffle">${esc(L("Shuffle", "এলোমেলো করো"))}</button>
          <button type="button" class="solo-btn solo-btn-ghost" data-act="solo:groups:clear" ${state.selected.length ? "" : "disabled"}>${esc(L("Clear", "মুছে দাও"))}</button>
          <button type="button" class="solo-btn solo-btn-coral" data-act="solo:groups:submit" ${state.selected.length === 4 ? "" : "disabled"}>${esc(L("Submit", "জমা দাও"))} (${fmt(state.selected.length)}/${fmt(4)})</button>
        </div>`;
    } else {
      body = `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${state.status === "won"
          ? esc(L("All 4 groups found!", "৪টা গ্রুপই পেয়ে গেছো!"))
          : esc(L("Out of mistakes. Here are the groups.", "ভুল শেষ। গ্রুপগুলো এই যে।"))}</p>
        <pre class="solo-sharegrid">${esc(groupsShareGrid(board, state.guesses))}</pre>
        ${resultActions("groups")}
      </div>`;
    }
    return `<section class="solo-root">${header(gameById("daily-groups"))}
      <div class="solo-groups-solved">${solvedHtml}</div>${body}</section>`;
  }

  function riddlePoints() {
    const base = [100, 60, 30][daily.riddle.clues - 1] || 30;
    return Math.max(10, base - daily.riddle.wrong * 10);
  }
  function renderRiddle() {
    ensureDaily();
    const riddle = riddleForDate(daily.date);
    const state = daily.riddle;
    const clues = riddle.clues[lang()].slice(0, state.clues)
      .map((clue, i) => `<li><span>${fmt(i + 1)}</span>${esc(clue)}</li>`).join("");
    let body = "";
    if (state.status === "playing") {
      const choices = state.showChoices ? `
        <div class="solo-options">
          ${riddleChoicesForDate(daily.date).map((choice) => `
            <button type="button" class="solo-option" data-act="solo:riddle:choice" data-v="${esc(choice.id)}"
              ${state.deadChoices.includes(choice.id) ? "disabled" : ""}>${text(choice.answer)}</button>`).join("")}
        </div>` : "";
      body = `
        <p class="solo-note"><span class="solo-scope">${esc(scopeLabel(riddle.scope))}</span> ${esc(L("Guess early for more points.", "আগে ধরতে পারলে বেশি পয়েন্ট।"))} ${esc(L("Worth", "এখন পাবে"))} ${fmt(riddlePoints())} ${esc(L("pts", "পয়েন্ট"))}</p>
        ${state.msg ? `<p class="solo-msg" role="status">${esc(state.msg)}</p>` : ""}
        <div class="solo-field">
          <label for="solo-riddle-input">${esc(L("Your guess", "তোমার আন্দাজ"))}</label>
          <input id="solo-riddle-input" class="solo-input" type="text" autocomplete="off"
            placeholder="${esc(L("Type here…", "এখানে লেখো…"))}">
        </div>
        <div class="solo-btnrow">
          <button type="button" class="solo-btn solo-btn-coral" data-act="solo:riddle:guess">${esc(L("Guess", "আন্দাজ করো"))}</button>
          ${state.clues < 3 ? `<button type="button" class="solo-btn solo-btn-marigold" data-act="solo:riddle:clue">${esc(L("Next clue", "পরের ক্লু"))}</button>` : ""}
          ${!state.showChoices ? `<button type="button" class="solo-btn solo-btn-ghost" data-act="solo:riddle:choices">${esc(L("Show choices", "অপশন দেখাও"))}</button>` : ""}
          <button type="button" class="solo-btn solo-btn-ghost" data-act="solo:riddle:giveup">${esc(L("Give up", "ছেড়ে দাও"))}</button>
        </div>${choices}`;
    } else {
      body = `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${state.status === "solved"
          ? `${esc(L("Got it!", "ধরে ফেলেছো!"))} +${fmt(state.points)} ${esc(L("pts", "পয়েন্ট"))}`
          : esc(L("The answer was hiding here.", "উত্তরটা এখানেই লুকিয়ে ছিল।"))}</p>
        <p class="solo-answer">${text(riddle.answer)} <span class="solo-scope">${esc(scopeLabel(riddle.scope))}</span></p>
        ${resultActions("riddle")}
      </div>`;
    }
    return `<section class="solo-root">${header(gameById("daily-riddle"))}
      <ol class="solo-clues">${clues}</ol>${body}</section>`;
  }

  function quizScore() {
    const questions = quizForDate(daily.date);
    return daily.quiz.answers.reduce((sum, answer, i) =>
      sum + (questions[i] && answer === questions[i].answer ? 1 : 0), 0);
  }
  function renderQuiz() {
    ensureDaily();
    const questions = quizForDate(daily.date);
    const state = daily.quiz;
    if (state.status !== "playing") {
      const review = questions.map((q, i) => {
        const right = state.answers[i] === q.answer;
        return `<li class="${right ? "solo-review-right" : "solo-review-wrong"}">
          <span>${right ? "✓" : "✕"}</span>
          <span>${esc(q.q[lang()])}<small>${esc(L("Answer", "উত্তর"))}: ${esc(q.options[lang()][q.answer])} · ${esc(scopeLabel(q.scope))}</small></span>
        </li>`;
      }).join("");
      return `<section class="solo-root">${header(gameById("daily-quiz"))}
        <div class="solo-result solo-reveal">
          <p class="solo-score-big">${fmt(quizScore())}<small>/${fmt(10)}</small></p>
          <p>${esc(L("Come back tomorrow for 10 new ones.", "কাল আবার এসো, নতুন ১০টা থাকবে।"))}</p>
          ${resultActions("quiz")}
        </div>
        <ol class="solo-review">${review}</ol></section>`;
    }
    const q = questions[state.idx];
    const answered = state.answers.length > state.idx;
    const picked = answered ? state.answers[state.idx] : -2;
    const options = q.options[lang()].map((option, i) => {
      let cls = "solo-option";
      if (answered && i === q.answer) cls += " solo-option-right";
      else if (answered && i === picked) cls += " solo-option-wrong";
      return `<button type="button" class="${cls}" data-act="solo:quiz:answer" data-v="${i}" ${answered ? "disabled" : ""}>
        <span class="solo-option-key">${fmt(i + 1)}</span>${esc(option)}</button>`;
    }).join("");
    return `<section class="solo-root">${header(gameById("daily-quiz"))}
      <div class="solo-meta-row">
        <span>${esc(L("Question", "প্রশ্ন"))} ${fmt(state.idx + 1)}/${fmt(10)} · ${text(q.cat)} · <span class="solo-scope">${esc(scopeLabel(q.scope))}</span></span>
        <span>${esc(L("Score", "স্কোর"))} ${fmt(quizScore())}</span>
      </div>
      <div class="solo-progress"><span style="width:${(state.idx / 10) * 100}%"></span></div>
      <p class="solo-note">${esc(L("Today's mix", "আজকের মিশ্রণ"))}: ${[...new Set(questions.map((x) => x.cat[lang()]))].map((c) => `<span class="solo-scope">${esc(c)}</span>`).join(" ")}</p>
      <div class="solo-meta-row">
        ${Number(tweakVal("daily-quiz")) ? `<span class="solo-qtime" data-solo-qtime>${fmt(Number(tweakVal("daily-quiz")))}</span>` : ""}
      </div>
      <p class="solo-prompt">${esc(q.q[lang()])}</p>
      <div class="solo-options">${options}</div>
      ${answered ? `<p class="solo-msg" role="status">${picked === q.answer
        ? esc(L("Correct!", "ঠিক!"))
        : picked === -1 ? esc(L("Time up.", "সময় শেষ।")) : esc(L("Not quite.", "হলো না।"))}</p>
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:quiz:next">
        ${esc(state.idx === 9 ? L("See result", "রেজাল্ট দেখো") : L("Next", "পরেরটা"))} →</button></div>` : ""}
    </section>`;
  }

  function renderWyr() {
    const item = WYR[wyrState.order[wyrState.pos % wyrState.order.length]];
    let reveal = "";
    if (wyrState.picked) {
      if (wyrState.pending) {
        reveal = `<p class="solo-msg">${esc(L("Counting votes…", "ভোট গুনছি…"))}</p>`;
      } else if (wyrState.counts) {
        const pct = wyrPercent(wyrState.counts.a, wyrState.counts.b);
        const label = wyrState.source === "everyone"
          ? L(`everyone's votes · ${fmt(pct.total)} votes`, `সবার ভোট · ${fmt(pct.total)} ভোট`)
          : L(`on this phone only for now · ${fmt(pct.total)} votes`, `আপাতত এই ফোনের ভোটই · ${fmt(pct.total)} ভোট`);
        reveal = `<div class="solo-split">
          <div class="solo-bar-row"><span>${text(item.a)}</span><strong>${fmt(pct.aPct)}%</strong></div>
          <div class="solo-bar"><span style="width:${pct.aPct}%"></span></div>
          <div class="solo-bar-row"><span>${text(item.b)}</span><strong>${fmt(pct.bPct)}%</strong></div>
          <div class="solo-bar solo-bar-b"><span style="width:${pct.bPct}%"></span></div>
          <p class="solo-note">${esc(label)}</p>
        </div>`;
      }
    }
    const pickBtn = (side) => `<button type="button"
      class="solo-option solo-wyr-option ${wyrState.picked === side ? "solo-option-sel" : ""}"
      data-act="solo:wyr:pick" data-v="${side}" ${wyrState.picked ? "disabled" : ""}>
      <span class="solo-option-key">${side.toUpperCase()}</span>${text(item[side])}</button>`;
    return `<section class="solo-root">${header(gameById("wyr"))}
      <p class="solo-note"><span class="solo-scope">${esc(scopeLabel(item.scope))}</span></p>
      <p class="solo-prompt">${esc(L("Would you rather…", "তুমি কোনটা বেছে নেবে…"))}</p>
      <div class="solo-options">${pickBtn("a")}${pickBtn("b")}</div>
      ${reveal}
      <div class="solo-btnrow">
        ${wyrState.picked
          ? `<button type="button" class="solo-btn solo-btn-coral" data-act="solo:wyr:next">${esc(L("Next one", "পরেরটা"))} →</button>`
          : `<button type="button" class="solo-btn solo-btn-ghost" data-act="solo:wyr:next">${esc(L("Skip", "স্কিপ"))}</button>`}
      </div>
      <p class="solo-note">${Number(tweakVal("wyr")) ? esc(L("Pick " + ((wyrState.roundPos || 0) + 1) + " of " + tweakVal("wyr"), fmt((wyrState.roundPos || 0) + 1) + " / " + fmt(Number(tweakVal("wyr"))) + " নম্বর পিক")) + " · " : ""}${esc(L("The split only shows real votes, never made-up numbers.", "ভাগটা শুধু আসল ভোটই দেখায়, বানানো সংখ্যা না।"))}</p></section>`;
  }

  function hlCard(item, showValue) {
    return `<div class="solo-hl-card">
      <span class="solo-scope">${esc(scopeLabel(item.scope))}</span>
      <strong>${text(item.name)}</strong>
      ${showValue
        ? `<span class="solo-hl-value">${fmtVal(item.value)} <small>${text(item.unit)}</small></span>`
        : `<span class="solo-hl-value solo-hl-hidden">?</span>
           <small>${text(item.unit)}</small>`}
      ${item.asOf ? `<small class="solo-asof">${esc(L("figures as of", "হিসাব"))} ${esc(lang() === "bn" ? String(item.asOf).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : item.asOf)}</small>` : ""}
    </div>`;
  }
  function renderHigher() {
    const s = higherState;
    let body = "";
    if (s.status === "reveal" || s.status === "over") {
      const a = s.reveal.from;
      const b = s.reveal.item;
      const max = Math.max(a.value, b.value);
      const bar = (item) => `<div class="solo-bar-row"><span>${text(item.name)}</span><strong>${fmtVal(item.value)}</strong></div>
        <div class="solo-bar"><span style="width:${Math.max(4, Math.round((item.value / max) * 100))}%"></span></div>`;
      body = `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${s.reveal.correct
          ? esc(L("Right!", "ঠিক!"))
          : esc(L("Wrong way. Run over.", "উল্টো হলো। ধারা শেষ।"))}</p>
        ${bar(a)}${bar(b)}
        <p class="solo-note">${text(b.unit)} · ${esc(L("rounded figures", "গোল করে দেওয়া হিসাব"))}${b.asOf ? ` · ${esc(L("as of", "হিসাব"))} ${esc(lang() === "bn" ? String(b.asOf).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]) : b.asOf)}` : ""}</p>
        ${s.status === "over"
          ? `${resultActions("higher")}
             <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:hl:restart">${esc(L("Play again", "আবার খেলো"))}</button></div>`
          : `<div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:hl:next">${esc(L("Keep going", "চালিয়ে যাও"))} →</button></div>`}
      </div>`;
    } else {
      body = `
        ${hlCard(s.current, true)}
        <p class="solo-vs">${esc(L("Is this higher or lower?", "এটা বেশি নাকি কম?"))}</p>
        ${hlCard(s.challenger, false)}
        <div class="solo-btnrow">
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:hl:guess" data-v="higher">↑ ${esc(L("Higher", "বেশি"))}</button>
          <button type="button" class="solo-btn solo-btn-paper" data-act="solo:hl:guess" data-v="lower">↓ ${esc(L("Lower", "কম"))}</button>
        </div>`;
    }
    return `<section class="solo-root">${header(gameById("higher-lower"))}
      <div class="solo-meta-row">
        <span>${esc(L("Run", "ধারা"))} <strong>${fmt(s.score)}</strong></span>
        ${bestLine("higher", "Best run", "সেরা ধারা")}
      </div>${body}</section>`;
  }

  function piecePreview(piece) {
    const rows = Math.max(...piece.cells.map((c) => c[0])) + 1;
    const cols = Math.max(...piece.cells.map((c) => c[1])) + 1;
    let cells = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const filled = piece.cells.some(([pr, pc]) => pr === r && pc === c);
        cells += `<span class="${filled ? "solo-mini solo-cell-" + piece.color : "solo-mini solo-mini-empty"}"></span>`;
      }
    }
    return `<span class="solo-piece-grid" style="grid-template-columns:repeat(${cols},14px)">${cells}</span>`;
  }
  function renderBlock() {
    const s = blockState;
    const board = s.grid.map((row, r) => row.map((value, c) => `
      <button type="button" class="solo-cell ${value ? "solo-cell-" + value : ""} ${s.cursor.r === r && s.cursor.c === c ? "solo-cell-cursor" : ""}"
        data-act="solo:block:cell" data-v="${r},${c}" aria-label="${fmt(r + 1)}, ${fmt(c + 1)}"></button>`).join("")).join("");
    const tray = s.tray.map((piece, i) => `
      <button type="button" class="solo-tray-piece ${s.selected === i ? "solo-tray-sel" : ""}"
        data-act="solo:block:piece" data-v="${i}" ${piece.used ? "disabled" : ""}
        aria-pressed="${s.selected === i}">${piece.used ? `<span class="solo-tray-used">✓</span>` : piecePreview(piece)}</button>`).join("");
    return `<section class="solo-root">${header(gameById("block-yard"))}
      <div class="solo-meta-row">
        <span>${esc(L("Score", "স্কোর"))} <strong>${fmt(s.score)}</strong></span>
        ${bestLine("block", "Best", "সেরা")}
        <button type="button" class="solo-pill" data-act="solo:block:pause">${esc(s.status === "paused" ? L("Resume", "আবার শুরু") : L("Pause", "থামাও"))}</button>
      </div>
      <p class="solo-note">${esc(L("Tap a piece, then tap its top-left corner on the board. Fill a full row or column to clear it.", "একটা ব্লক বেছে নাও, তারপর বোর্ডে তার ওপরের-বামের কোণায় ট্যাপ করো। পুরো সারি বা কলাম ভরলেই মুছে যাবে।"))}</p>
      ${s.msg ? `<p class="solo-msg" role="status">${esc(s.msg)}</p>` : ""}
      <div class="solo-block-wrap">
        <div class="solo-block-board" role="grid">${board}</div>
        ${s.status === "paused" ? `<div class="solo-overlay"><p>${esc(L("Paused", "থামানো আছে"))}</p>
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:block:pause">${esc(L("Resume", "আবার শুরু"))}</button></div>` : ""}
        ${s.status === "over" ? `<div class="solo-overlay"><p>${esc(L("No piece fits. Game over.", "কোনো ব্লকই বসছে না। খেলা শেষ।"))}</p>
          <p class="solo-score-big">${fmt(s.score)}</p>
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:block:restart">${esc(L("Play again", "আবার খেলো"))}</button></div>` : ""}
      </div>
      <div class="solo-tray">${tray}</div>
      ${s.status === "over" ? resultActions("block") : ""}
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-ghost" data-act="solo:block:restart">${esc(L("New game", "নতুন খেলা"))}</button></div>
    </section>`;
  }

  function renderSnake() {
    const s = snakeState;
    return `<section class="solo-root">${header(gameById("snake"))}
      <div class="solo-meta-row">
        <span>${esc(L("Score", "স্কোর"))} <strong data-solo-snake-score>${fmt(s.score)}</strong></span>
        ${bestLine("snake", "Best", "সেরা")}
        ${s.status === "playing" || s.status === "paused"
          ? `<button type="button" class="solo-pill" data-act="solo:snake:pause">${esc(s.status === "playing" ? L("Pause", "থামাও") : L("Resume", "আবার শুরু"))}</button>` : ""}
      </div>
      <div class="solo-canvas-wrap">
        <canvas class="solo-canvas" data-solo-snake width="360" height="360" aria-label="${esc(L("Snake board", "সাপের বোর্ড"))}"></canvas>
        ${s.status !== "playing" ? `<div class="solo-overlay">
          <p>${s.status === "over" ? esc(L("Game over.", "খেলা শেষ।")) : s.status === "paused" ? esc(L("Paused", "থামানো আছে")) : `<span class="solo-touch-hint">${esc(L("Swipe on the board to turn.", "বোর্ডে সোয়াইপ করলেই ঘুরবে।"))}</span><span class="solo-keys-hint">${esc(L("Arrow keys or WASD to turn.", "অ্যারো কি বা WASD দিয়ে ঘোরাও।"))}</span>`}</p>
          ${s.status === "over" ? `<p class="solo-score-big">${fmt(s.score)}</p>` : ""}
          <button type="button" class="solo-btn solo-btn-marigold" data-act="${s.status === "over" ? "solo:snake:restart" : "solo:snake:start"}">
            ${esc(s.status === "over" ? L("Play again", "আবার খেলো") : s.status === "paused" ? L("Resume", "আবার শুরু") : L("Start", "শুরু করো"))}</button>
        </div>` : ""}
      </div>
      <div class="solo-dpad" aria-label="${esc(L("Direction pad", "দিকের প্যাড"))}">
        <span></span><button type="button" data-act="solo:snake:dir" data-v="up" aria-label="${esc(L("Up", "ওপরে"))}">↑</button><span></span>
        <button type="button" data-act="solo:snake:dir" data-v="left" aria-label="${esc(L("Left", "বামে"))}">←</button>
        <button type="button" data-act="solo:snake:dir" data-v="down" aria-label="${esc(L("Down", "নিচে"))}">↓</button>
        <button type="button" data-act="solo:snake:dir" data-v="right" aria-label="${esc(L("Right", "ডানে"))}">→</button>
      </div>
      ${s.status === "over" ? resultActions("snake") : ""}
    </section>`;
  }

  function renderMerge() {
    const s = mergeState;
    const tiles = s.grid.flatMap((row) => row.map((value) => `
      <div class="solo-merge-tile ${value ? "solo-merge-" + Math.min(value, 2048) : "solo-merge-empty"}">${value ? fmt(value) : ""}</div>`)).join("");
    return `<section class="solo-root">${header(gameById("merge"))}
      <div class="solo-meta-row">
        <span>${esc(L("Score", "স্কোর"))} <strong>${fmt(s.score)}</strong></span>
        ${bestLine("merge", "Best", "সেরা")}
        <button type="button" class="solo-pill" data-act="solo:merge:pause">${esc(s.status === "paused" ? L("Resume", "আবার শুরু") : L("Pause", "থামাও"))}</button>
      </div>
      <p class="solo-note"><span class="solo-touch-hint">${esc(L("Swipe the board. Same numbers merge.", "বোর্ডে সোয়াইপ করো। একই সংখ্যা মিলে যাবে।"))}</span><span class="solo-keys-hint">${esc(L("Arrow keys or WASD. Same numbers merge.", "অ্যারো কি বা WASD। একই সংখ্যা মিলে যাবে।"))}</span></p>
      <div class="solo-merge-wrap" data-solo-merge>
        <div class="solo-merge-board">${tiles}</div>
        ${s.status === "paused" ? `<div class="solo-overlay"><p>${esc(L("Paused", "থামানো আছে"))}</p>
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:merge:pause">${esc(L("Resume", "আবার শুরু"))}</button></div>` : ""}
        ${s.won && !s.keepGoing ? `<div class="solo-overlay"><p>${esc(L("You made " + tweakVal("merge") + "!", fmt(Number(tweakVal("merge"))) + " বানিয়ে ফেলেছো!"))}</p>
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:merge:continue">${esc(L("Keep going", "চালিয়ে যাও"))}</button></div>` : ""}
        ${s.status === "over" ? `<div class="solo-overlay"><p>${esc(L("No moves left.", "আর কোনো চাল নেই।"))}</p>
          <p class="solo-score-big">${fmt(s.score)}</p>
          <button type="button" class="solo-btn solo-btn-marigold" data-act="solo:merge:restart">${esc(L("Play again", "আবার খেলো"))}</button></div>` : ""}
      </div>
      <div class="solo-dpad">
        <span></span><button type="button" data-act="solo:merge:move" data-v="up" aria-label="${esc(L("Up", "ওপরে"))}">↑</button><span></span>
        <button type="button" data-act="solo:merge:move" data-v="left" aria-label="${esc(L("Left", "বামে"))}">←</button>
        <button type="button" data-act="solo:merge:move" data-v="down" aria-label="${esc(L("Down", "নিচে"))}">↓</button>
        <button type="button" data-act="solo:merge:move" data-v="right" aria-label="${esc(L("Right", "ডানে"))}">→</button>
      </div>
      ${s.status === "over" ? resultActions("merge") : ""}
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-ghost" data-act="solo:merge:restart">${esc(L("New game", "নতুন খেলা"))}</button></div>
    </section>`;
  }

  function renderMemory() {
    const s = memoryState;
    const cards = s.cards.map((card, i) => `
      <button type="button" class="solo-memory-card ${card.faceUp || card.matched ? "solo-memory-open solo-memory-c" + (card.pairId % 4) : ""} ${card.matched ? "solo-memory-matched" : ""}"
        data-act="solo:memory:flip" data-v="${i}" aria-label="${esc(L("Card", "কার্ড"))} ${fmt(i + 1)}">
        ${card.faceUp || card.matched ? esc(card.symbol) : "?"}</button>`).join("");
    return `<section class="solo-root">${header(gameById("memory"))}
      <div class="solo-meta-row">
        <span>${esc(L("Moves", "চাল"))} <strong>${fmt(s.moves)}</strong></span>
        <span>${esc(L("Time", "সময়"))} <strong data-solo-memory-time>${fmt(s.elapsed)}${esc(L("s", " সেকেন্ড"))}</strong></span>
        ${best.memoryMoves ? `<span class="solo-best">${esc(L("Best", "সেরা"))} ${fmt(best.memoryMoves)} ${esc(L("moves", "চাল"))}</span>` : ""}
      </div>
      <div class="solo-memory-board">${cards}</div>
      ${s.status === "done" ? `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${esc(L("All pairs found!", "সব জোড়া পেয়ে গেছো!"))}</p>
        <p>${fmt(s.moves)} ${esc(L("moves", "চাল"))} · ${fmt(s.elapsed)}${esc(L("s", " সেকেন্ড"))}</p>
        ${resultActions("memory")}
      </div>` : ""}
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-ghost" data-act="solo:memory:restart">${esc(L("New game", "নতুন খেলা"))}</button></div>
    </section>`;
  }

  function botClueOptions(round) {
    const w = round.word;
    const other = BOT_WORDS.find((x) => x.id !== w.id && x.cat.en === w.cat.en) || BOT_WORDS[0];
    const mk = (clue, suspicion) => ({ clue, suspicion });
    const options = round.youImpostor
      ? [mk({ en: w.vague.en[0], bn: w.vague.bn[0] }, 1),
         mk({ en: w.vague.en[1], bn: w.vague.bn[1] }, 1),
         mk({ en: other.clues.en[0], bn: other.clues.bn[0] }, 2),
         mk({ en: other.clues.en[1], bn: other.clues.bn[1] }, 2)]
      : [mk({ en: w.clues.en[0], bn: w.clues.bn[0] }, 0),
         mk({ en: w.clues.en[1], bn: w.clues.bn[1] }, 0),
         mk({ en: w.vague.en[0], bn: w.vague.bn[0] }, 1),
         mk({ en: other.clues.en[0], bn: other.clues.bn[0] }, 2)];
    return seededShuffle(options, "bot-clues:" + w.id + ":" + Date.now());
  }
  function startBots() {
    const round = createBotRound(Math.random, String(tweakVal("impostor-bots") || "normal"), "", storeGet("pd_solo_bot_last", ""));
    storeSet("pd_solo_bot_last", round.word.id);
    botState = { phase: "card", round, options: botClueOptions(round), yourClue: null, votes: null, yourVote: "", won: false };
  }
  function renderBots() {
    const game = gameById("impostor-bots");
    if (!botState) {
      return `<section class="solo-root">${header(game)}
        <p class="solo-note">${esc(L("You and 5 bots get a secret word. One of you does not know it. Give a clue, read theirs, then vote the faker out.", "তুমি আর ৫ বট একটা গোপন শব্দ পাবে। একজন সেটা জানবে না। ক্লু দাও, ওদেরটা পড়ো, তারপর ফাঁকিবাজকে ভোটে বের করো।"))}</p>
        ${best.botsWins ? `<p class="solo-best">${esc(L("Rounds won", "জেতা রাউন্ড"))} ${fmt(best.botsWins)}</p>` : ""}
        <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:bots:start">${esc(L("Start round", "রাউন্ড শুরু করো"))}</button></div>
      </section>`;
    }
    const st = botState;
    const round = st.round;
    let body = "";
    if (st.phase === "card") {
      body = `<div class="solo-result solo-reveal">
        <p class="solo-note">${esc(L("Category", "বিষয়"))}: <strong>${text(round.word.cat)}</strong></p>
        ${round.youImpostor
          ? `<p class="solo-result-big">${esc(L("You are the impostor!", "তুমিই ফাঁকিবাজ!"))}</p>
             <p>${esc(L("You do not know the word. Blend in with a safe clue.", "তুমি শব্দটা জানো না। নিরাপদ ক্লু দিয়ে মিশে যাও।"))}</p>`
          : `<p class="solo-note">${esc(L("Your secret word", "তোমার গোপন শব্দ"))}</p>
             <p class="solo-answer">${text(round.word.word)}</p>`}
        <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:bots:clues">${esc(L("Give my clue", "আমার ক্লু দিই"))}</button></div>
      </div>`;
    } else if (st.phase === "clues") {
      body = `<p class="solo-prompt">${esc(L("Pick your clue", "তোমার ক্লুটা বেছে নাও"))}</p>
        <div class="solo-options">${st.options.map((opt, i) => `
          <button type="button" class="solo-option" data-act="solo:bots:clue" data-v="${i}">${text(opt.clue)}</button>`).join("")}
        </div>
        <p class="solo-note">${esc(L("Too vague looks fake. Too specific helps the impostor.", "বেশি ঘোলাটে হলে ফাঁকিবাজ মনে হবে। বেশি স্পষ্ট হলে ফাঁকিবাজ সুবিধা পাবে।"))}</p>`;
    } else if (st.phase === "vote") {
      const rows = round.bots.map((bot) => `
        <div class="solo-bot-row">
          <strong>${text(bot.name)}</strong>
          <span>“${text(bot.clue)}”</span>
          ${round.youImpostor ? "" : `<button type="button" class="solo-pill" data-act="solo:bots:vote" data-v="${esc(bot.id)}">${esc(L("Vote", "ভোট"))}</button>`}
        </div>`).join("");
      body = `<p class="solo-prompt">${esc(L("Everyone's clues", "সবার ক্লু"))}</p>
        <div class="solo-bot-row solo-bot-you"><strong>${esc(L("You", "তুমি"))}</strong><span>“${text(st.yourClue.clue)}”</span></div>
        ${rows}
        ${round.youImpostor
          ? `<p class="solo-note">${esc(L("The bots are deciding who looks fake…", "বটরা ঠিক করছে কাকে ফাঁকিবাজ মনে হচ্ছে…"))}</p>
             <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:bots:reveal">${esc(L("See the vote", "ভোট দেখো"))}</button></div>`
          : `<p class="solo-note">${esc(L("Tap Vote on who you think is faking.", "যাকে ফাঁকিবাজ মনে হয় তার পাশে ভোট চাপো।"))}</p>`}`;
    } else {
      const tally = {};
      for (const v of [...(st.votes || []), ...(st.yourVote ? [st.yourVote] : [])]) tally[v] = (tally[v] || 0) + 1;
      const nameOf = (id) => id === "you" ? L("You", "তুমি") : text((round.bots.find((b) => b.id === id) || {}).name);
      const voteLines = round.bots.map((bot, i) => `
        <li><strong>${text(bot.name)}</strong> ${esc(L("voted", "ভোট দিল"))} ${esc(nameOf(st.votes[i]))}
        <small>${bot.isImpostor ? esc(L("the impostor deflecting", "ফাঁকিবাজটা ঘুরিয়ে দিল")) : esc(L("judged the clues", "ক্লু দেখে বিচার করল"))}</small></li>`).join("");
      body = `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${st.won
          ? esc(round.youImpostor ? L("You fooled the bots!", "বটদের ঠকিয়ে দিলে!") : L("Impostor caught!", "ফাঁকিবাজ ধরা পড়ল!"))
          : esc(round.youImpostor ? L("The bots caught you.", "বটরা তোমাকে ধরে ফেলল।") : L("The impostor escaped.", "ফাঁকিবাজটা পালিয়ে গেল।"))}</p>
        <p>${esc(L("The word was", "শব্দটা ছিল"))} <strong>${text(round.word.word)}</strong> · ${esc(L("Impostor", "ফাঁকিবাজ"))}: <strong>${esc(round.youImpostor ? L("You", "তুমি") : nameOf(round.bots[round.impostorBot].id))}</strong></p>
        <p class="solo-note">${esc(L("Votes", "ভোট"))}: ${Object.entries(tally).map(([id, n]) => `${esc(nameOf(id))} ${fmt(n)}`).join(" · ")}</p>
        <ol class="solo-review">${voteLines}</ol>
        ${resultActions("bots")}
        <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:bots:start">${esc(L("Play again", "আবার খেলো"))}</button></div>
      </div>`;
    }
    return `<section class="solo-root">${header(game)}${body}</section>`;
  }

  function renderWord() {
    const game = gameById("daily-word");
    const st = wordState();
    const answer = dailyWordForDate(daily.date, lang());
    const answerTiles = graphemes(answer);
    const tries = Number(tweakVal("daily-word")) || 6;
    const rows = [];
    for (let r = 0; r < tries; r++) {
      const guess = st.guesses[r];
      const tiles = answerTiles.map((_, i) => guess
        ? `<span class="solo-wordtile solo-wordtile-${guess.marks[i]}">${esc(guess.tiles[i] || "")}</span>`
        : `<span class="solo-wordtile"></span>`).join("");
      rows.push(`<div class="solo-wordrow">${tiles}</div>`);
    }
    const used = {};
    for (const g of st.guesses) g.tiles.forEach((tile, i) => {
      const rank = { absent: 0, present: 1, exact: 2 };
      if (!used[tile] || rank[g.marks[i]] > rank[used[tile]]) used[tile] = g.marks[i];
    });
    const usedChips = Object.entries(used).map(([tile, mark]) =>
      `<span class="solo-usedchip solo-wordtile-${mark}">${esc(tile)}</span>`).join("");
    let body = "";
    if (st.status === "playing") {
      body = `<div class="solo-field">
          <label for="solo-word-input">${esc(lang() === "bn"
            ? `তোমার আন্দাজ (${fmt(answerTiles.length)} অক্ষর)`
            : `Your guess (${answerTiles.length} letters)`)}</label>
          <input id="solo-word-input" class="solo-input" type="text" autocomplete="off"
            placeholder="${esc(lang() === "bn" ? "শব্দটা লেখো…" : "Type a word…")}">
        </div>
        ${st.msg ? `<p class="solo-msg" role="status">${esc(st.msg)}</p>` : ""}
        <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-coral" data-act="solo:word:guess">${esc(L("Guess", "আন্দাজ করো"))}</button></div>
        <p class="solo-note">${esc(lang() === "bn"
          ? "সবুজ মানে ঠিক জায়গায়, হলুদ মানে শব্দে আছে কিন্তু অন্য জায়গায়। যেকোনো ৩ অক্ষরের শব্দই চলবে।"
          : "Green is the right spot, yellow is in the word elsewhere. Any 5-letter guess counts.")}</p>`;
    } else {
      body = `<div class="solo-result solo-reveal">
        <p class="solo-result-big">${st.status === "won"
          ? esc(L("Got it!", "ধরে ফেলেছো!"))
          : esc(L("Out of tries.", "চেষ্টা শেষ।"))}</p>
        <p class="solo-answer">${esc(answer)}</p>
        ${resultActions("word")}
      </div>`;
    }
    // input first: under the board it hid behind the
    // sticky guess button at load on phones
    return st.status === "playing"
      ? `<section class="solo-root">${header(game)}${body}
        <div class="solo-wordboard">${rows.join("")}</div>
        ${usedChips ? `<div class="solo-usedchips">${usedChips}</div>` : ""}</section>`
      : `<section class="solo-root">${header(game)}
        <div class="solo-wordboard">${rows.join("")}</div>
        ${usedChips ? `<div class="solo-usedchips">${usedChips}</div>` : ""}
        ${body}</section>`;
  }

  function renderCustom() {
    const game = gameById("custom");
    if (customPlay) {
      const item = customPlay.kind === "riddle"
        ? customStore.riddles.find((r) => r.id === customPlay.id)
        : customStore.quiz.find((q) => q.id === customPlay.id);
      if (!item) customPlay = null;
      else {
        const body = customPlay.done
          ? `<div class="solo-result solo-reveal"><p class="solo-result-big">${esc(customPlay.msg)}</p>
             <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:custom:back">${esc(L("Back to my list", "আমার তালিকায় ফিরো"))}</button></div></div>`
          : customPlay.kind === "riddle"
            ? `<p class="solo-prompt">${esc(item.clue)}</p>
               <div class="solo-field"><label for="solo-custom-input">${esc(L("Your guess", "তোমার আন্দাজ"))}</label>
               <input id="solo-custom-input" class="solo-input" type="text" autocomplete="off"></div>
               ${customPlay.msg ? `<p class="solo-msg">${esc(customPlay.msg)}</p>` : ""}
               <div class="solo-btnrow">
                 <button type="button" class="solo-btn solo-btn-coral" data-act="solo:custom:guess">${esc(L("Guess", "আন্দাজ করো"))}</button>
                 <button type="button" class="solo-btn solo-btn-ghost" data-act="solo:custom:back">${esc(L("Back", "ফিরো"))}</button>
               </div>`
            : `<p class="solo-prompt">${esc(item.q)}</p>
               <div class="solo-options">${customPlay.options.map((opt, i) => `
                 <button type="button" class="solo-option" data-act="solo:custom:answer" data-v="${i}">${esc(opt)}</button>`).join("")}
               </div>
               <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-ghost" data-act="solo:custom:back">${esc(L("Back", "ফিরো"))}</button></div>`;
        return `<section class="solo-root">${header(game)}${body}</section>`;
      }
    }
    const riddleRows = customStore.riddles.map((r) => `
      <div class="solo-bot-row"><span>${esc(r.clue)}</span>
        <button type="button" class="solo-pill" data-act="solo:custom:playRiddle" data-v="${esc(r.id)}">${esc(L("Play", "খেলো"))}</button>
        <button type="button" class="solo-pill" data-act="solo:custom:delRiddle" data-v="${esc(r.id)}" aria-label="${esc(L("Delete", "মুছে দাও"))}">✕</button>
      </div>`).join("");
    const quizRows = customStore.quiz.map((q) => `
      <div class="solo-bot-row"><span>${esc(q.q)}</span>
        <button type="button" class="solo-pill" data-act="solo:custom:playQuiz" data-v="${esc(q.id)}">${esc(L("Play", "খেলো"))}</button>
        <button type="button" class="solo-pill" data-act="solo:custom:delQuiz" data-v="${esc(q.id)}" aria-label="${esc(L("Delete", "মুছে দাও"))}">✕</button>
      </div>`).join("");
    const field = (id, label, ph) => `<div class="solo-field"><label for="${id}">${esc(label)}</label>
      <input id="${id}" class="solo-input" type="text" maxlength="140" autocomplete="off" placeholder="${esc(ph)}"></div>`;
    return `<section class="solo-root">${header(game)}
      <p class="solo-note">${esc(L("Saved only on this phone. Make inside-joke riddles and quiz questions for friends.", "শুধু এই ফোনেই সেভ থাকে। বন্ধুদের জন্য ভেতরের মজার ধাঁধা আর কুইজ বানাও।"))}</p>
      ${customMsg ? `<p class="solo-msg" role="status">${esc(customMsg)}</p>` : ""}
      <h3 class="solo-section">${esc(L("New riddle", "নতুন ধাঁধা"))}</h3>
      ${field("solo-custom-clue", L("Clue", "ক্লু"), L("It rings but has no mouth…", "বাজে কিন্তু মুখ নেই…"))}
      ${field("solo-custom-answer", L("Answer", "উত্তর"), L("Bell", "ঘণ্টা"))}
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:custom:addRiddle">${esc(L("Save riddle", "ধাঁধা সেভ করো"))}</button></div>
      ${riddleRows}
      <h3 class="solo-section">${esc(L("New quiz question", "নতুন কুইজ প্রশ্ন"))}</h3>
      ${field("solo-custom-q", L("Question", "প্রশ্ন"), L("Who eats the most biryani?", "বিরিয়ানি সবচেয়ে বেশি খায় কে?"))}
      ${field("solo-custom-correct", L("Correct answer", "সঠিক উত্তর"), "")}
      ${field("solo-custom-wrong1", L("Wrong option 1", "ভুল অপশন ১"), "")}
      ${field("solo-custom-wrong2", L("Wrong option 2", "ভুল অপশন ২"), "")}
      ${field("solo-custom-wrong3", L("Wrong option 3", "ভুল অপশন ৩"), "")}
      <div class="solo-btnrow"><button type="button" class="solo-btn solo-btn-marigold" data-act="solo:custom:addQuiz">${esc(L("Save question", "প্রশ্ন সেভ করো"))}</button></div>
      ${quizRows}
    </section>`;
  }

  function renderGame(id) {
    ensureDaily();
    currentId = id;
    switch (id) {
      case "daily-groups": return renderGroups();
      case "daily-riddle": return renderRiddle();
      case "daily-quiz": return renderQuiz();
      case "wyr": return renderWyr();
      case "higher-lower": return renderHigher();
      case "block-yard": return renderBlock();
      case "snake": return renderSnake();
      case "merge": return renderMerge();
      case "memory": return renderMemory();
      case "impostor-bots": return renderBots();
      case "daily-word": return renderWord();
      case "custom": return renderCustom();
      default:
        currentId = null;
        return renderShelf();
    }
  }

  // actions
  function handle(rawAct, el) {
    const act = String(rawAct || "").replace(/^solo:/, "");
    const v = el && el.dataset ? el.dataset.v : undefined;
    ensureDaily();

    if (act === "open") { openGame(v); return true; }
    if (act === "shelf") { backToShelf(); return true; }
    if (act === "home") {
      currentId = null;
      if (typeof ctx.goHome === "function") ctx.goHome();
      else rerender();
      return true;
    }
    if (act === "share") { doShare(v || "daily"); return true; }
    if (act === "shareCard") { downloadCard(v || "daily"); return true; }
    if (act === "invite") { doInvite(); return true; }
    if (act === "league:add") {
      const input = typeof document !== "undefined" ? document.querySelector("#solo-league-name") : null;
      const name = input ? input.value : "";
      if (!name.trim()) { toast(L("Write your name first", "আগে নামটা লেখো")); return true; }
      league = leagueAddScore(league, weekKey(daily.date), name, daily.date, dailyScore());
      storeSet("pd_solo_league", league);
      cue("win");
      rerender();
      return true;
    }

    if (act === "tweakOpen") { showTweak = showTweak === v ? "" : v; rerender(); return true; }
    if (act === "tweak") {
      const [id, raw] = String(v || "").split(":");
      const t = TWEAKS[id];
      if (!t) return true;
      const opt = t.options.find(([o]) => String(o) === raw);
      if (!opt) return true;
      soloCfg[id] = { ...(soloCfg[id] || {}), [t.key]: opt[0] };
      storeSet("pd_solo_cfg", soloCfg);
      // apply right away where a fresh start makes sense
      if (id === "memory") {
        memoryState = { cards: createMemoryDeck(Math.random, Number(tweakVal("memory"))), moves: 0, status: "playing", elapsed: 0 };
        memoryStartedAt = 0; saveRuns();
      }
      if (id === "daily-riddle" && daily.riddle.status === "playing") {
        daily.riddle.clues = Math.max(daily.riddle.clues, Number(tweakVal("daily-riddle")));
        saveDaily();
      }
      if (id === "higher-lower") {
        const pool = HIGHER_LOWER_ITEMS.filter((x) => tweakVal("higher-lower") === "all" || x.scope === tweakVal("higher-lower"));
        const first = pool[Math.floor(Math.random() * pool.length)] || HIGHER_LOWER_ITEMS[0];
        higherState = { current: first, challenger: pickChallenger(first, Math.random, [], tweakVal("higher-lower")), score: 0, status: "playing", reveal: null, recent: [first.id] };
        saveRuns();
      }
      rerender();
      return true;
    }

    if (act.startsWith("groups:")) {
      const state = daily.groups;
      if (state.status !== "playing") return true;
      const board = groupsBoardForDate(daily.date);
      if (act === "groups:toggle") {
        if (state.selected.includes(v)) state.selected = state.selected.filter((id) => id !== v);
        else if (state.selected.length < 4) state.selected = [...state.selected, v];
        state.msg = "";
      } else if (act === "groups:clear") {
        state.selected = [];
      } else if (act === "groups:shuffle") {
        const solvedSet = new Set(state.solved);
        const remaining = board.tiles.filter((t) => !solvedSet.has(t.group)).map((t) => t.id);
        state.order = seededShuffle(remaining, "shuffle:" + Date.now());
      } else if (act === "groups:submit") {
        if (state.selected.length !== 4) return true;
        const guess = [...state.selected];
        const result = evaluateGroupsGuess(board, guess);
        state.guesses = [...state.guesses, guess];
        state.selected = [];
        delete state.order;
        if (result.correct) {
          state.solved = [...state.solved, result.group];
          state.msg = "";
          if (state.solved.length === 4) { state.status = "won"; cue("win"); }
          else cue("reveal");
        } else {
          state.mistakes++;
          cue("error");
          state.msg = result.oneAway
            ? L("One away…", "একটা দূরে…")
            : L("Not a group.", "এটা গ্রুপ না।");
          if (state.mistakes >= Number(tweakVal("daily-groups"))) { state.status = "lost"; state.msg = ""; }
        }
      } else return false;
      saveDaily();
      rerender();
      return true;
    }

    if (act.startsWith("riddle:")) {
      const state = daily.riddle;
      if (state.status !== "playing") return true;
      const riddle = riddleForDate(daily.date);
      if (act === "riddle:clue") {
        state.clues = Math.min(3, state.clues + 1);
        state.msg = "";
      } else if (act === "riddle:choices") {
        state.showChoices = true;
      } else if (act === "riddle:guess") {
        const input = typeof document !== "undefined" ? document.querySelector("#solo-riddle-input") : null;
        const guess = input ? input.value : "";
        if (!guess.trim()) { toast(L("Type a guess first", "আগে আন্দাজ লেখো")); return true; }
        if (riddleGuessMatches(guess, riddle)) {
          state.status = "solved";
          state.points = riddlePoints();
          cue("win");
        } else {
          state.wrong++;
          state.msg = L("Not it. Try again, or open a clue.", "হলো না। আবার চেষ্টা করো, বা ক্লু খোলো।");
          cue("error");
        }
      } else if (act === "riddle:choice") {
        if (v === riddle.id) {
          state.status = "solved";
          state.points = riddlePoints();
          cue("win");
        } else {
          state.wrong++;
          state.deadChoices = [...state.deadChoices, v];
          state.msg = L("That one is out.", "ওটা বাদ।");
          cue("error");
        }
      } else if (act === "riddle:giveup") {
        state.status = "gaveup";
        state.points = 0;
        cue("reveal");
      } else return false;
      saveDaily();
      rerender();
      return true;
    }

    if (act.startsWith("quiz:")) {
      const state = daily.quiz;
      if (act === "quiz:timer") {
        state.timerOn = !state.timerOn;
        saveDaily();
        rerender();
        return true;
      }
      if (state.status !== "playing") return true;
      if (act === "quiz:answer") {
        if (state.answers.length > state.idx) return true;
        const picked = Number(v);
        state.answers = [...state.answers, picked];
        const q = quizForDate(daily.date)[state.idx];
        cue(picked === q.answer ? "reveal" : "error");
      } else if (act === "quiz:next") {
        if (state.idx >= 9) {
          state.status = "done";
          if (quizScore() > 0) cue("win");
        } else {
          state.idx++;
        }
      } else return false;
      saveDaily();
      rerender();
      return true;
    }

    if (act.startsWith("wyr:")) {
      const item = WYR[wyrState.order[wyrState.pos % wyrState.order.length]];
      if (act === "wyr:pick") {
        if (wyrState.picked) return true;
        wyrState.picked = v === "b" ? "b" : "a";
        const local = wyrLocal[item.id] || { a: 0, b: 0 };
        local[wyrState.picked]++;
        wyrLocal[item.id] = local;
        storeSet("pd_solo_wyr", wyrLocal);
        if (typeof ctx.voteWyr === "function") {
          wyrState.pending = true;
          wyrState.counts = null;
          const votedItemId = item.id;
          const votedPos = wyrState.pos;
          rerender();
          // real aggregate counts only. if the call fails or
          // returns nothing, fall back to this phone's votes.
          Promise.resolve()
            .then(() => ctx.voteWyr(item.id, wyrState.picked))
            .then((counts) => {
              // a slow vote must not land on the next question
              if (wyrState.pos !== votedPos || WYR[wyrState.order[wyrState.pos % wyrState.order.length]].id !== votedItemId) return;
              if (counts && Number.isFinite(Number(counts.a)) && Number.isFinite(Number(counts.b))) {
                wyrState.counts = { a: Number(counts.a), b: Number(counts.b) };
                wyrState.source = "everyone";
              } else {
                wyrState.counts = { ...wyrLocal[item.id] };
                wyrState.source = "phone";
              }
            })
            .catch(() => {
              if (wyrState.pos !== votedPos) return;
              wyrState.counts = { ...wyrLocal[item.id] };
              wyrState.source = "phone";
            })
            .finally(() => {
              wyrState.pending = false;
              if (currentId === "wyr") rerender();
            });
          return true;
        }
        wyrState.counts = { ...local };
        wyrState.source = "phone";
        rerender();
        return true;
      }
      if (act === "wyr:next") {
        const lastIdx = wyrState.order[wyrState.pos % wyrState.order.length];
        wyrState.pos++;
        wyrState.roundPos = (wyrState.roundPos || 0) + 1;
        if (Number(tweakVal("wyr")) && wyrState.roundPos >= Number(tweakVal("wyr"))) {
          wyrState.roundPos = 0;
          wyrState.order = reshuffleWyr(lastIdx);
          wyrState.pos = 0;
        }
        if (wyrState.pos >= wyrState.order.length) {
          wyrState.order = reshuffleWyr(lastIdx);
          wyrState.pos = 0;
        }
        wyrState.picked = "";
        wyrState.counts = null;
        wyrState.source = "";
        saveWyrPos();
        rerender();
        return true;
      }
      return false;
    }

    if (act.startsWith("hl:")) {
      const s = higherState;
      if (act === "hl:guess") {
        if (s.status !== "playing") return true;
        const correct = checkHigherLower(s.current, s.challenger, v);
        s.reveal = { from: s.current, item: s.challenger, correct };
        if (correct) {
          s.score++;
          bumpBest("higher", s.score);
          s.status = "reveal";
          cue("reveal");
        } else {
          s.status = "over";
          cue("error");
        }
      } else if (act === "hl:next") {
        // only from a correct guess reveal, else nothing
        // to carry forward (and reveal may not exist)
        if (s.status !== "reveal" || !s.reveal || !s.reveal.item) return true;
        s.current = s.reveal.item;
        s.recent = [...(s.recent || []), s.current.id].slice(-6);
        s.challenger = pickChallenger(s.current, Math.random, s.recent, tweakVal("higher-lower"));
        s.reveal = null;
        s.status = "playing";
      } else if (act === "hl:restart") {
        const scope = tweakVal("higher-lower");
        const pool = HIGHER_LOWER_ITEMS.filter((x) => scope === "all" || x.scope === scope);
        const first = pool[Math.floor(Math.random() * pool.length)] || HIGHER_LOWER_ITEMS[0];
        higherState = { current: first, challenger: pickChallenger(first, Math.random, [], scope), score: 0, status: "playing", reveal: null, recent: [first.id] };
      } else return false;
      saveRuns();
      rerender();
      return true;
    }

    if (act.startsWith("block:")) {
      const s = blockState;
      if (act === "block:restart") {
        blockState = {
          grid: emptyBlockGrid(),
          tray: Array.from({ length: Number(tweakVal("block-yard")) || 3 }, () => randomBlockPiece()),
          selected: -1, score: 0, status: "playing", cursor: { r: 0, c: 0 }, msg: "",
        };
      } else if (act === "block:pause") {
        if (s.status === "playing") s.status = "paused";
        else if (s.status === "paused") s.status = "playing";
      } else if (act === "block:piece") {
        s.selected = s.selected === Number(v) ? -1 : Number(v);
        s.msg = "";
      } else if (act === "block:cell") {
        const [r, c] = String(v).split(",").map(Number);
        s.cursor = { r, c };
        if (s.status !== "playing") { rerender(); return true; }
        if (s.selected < 0 || !s.tray[s.selected] || s.tray[s.selected].used) {
          s.msg = L("Pick a piece first.", "আগে একটা ব্লক বেছে নাও।");
          cue("error");
        } else {
          const piece = s.tray[s.selected];
          const placed = placeBlock(s.grid, piece.cells, r, c, piece.color);
          if (!placed) {
            s.msg = L("It does not fit there.", "ওখানে বসবে না।");
            cue("error");
          } else {
            s.grid = placed.grid;
            s.score += placed.points;
            bumpBest("block", s.score);
            piece.used = true;
            s.selected = -1;
            s.msg = placed.lines
              ? L(`${placed.lines} line${placed.lines > 1 ? "s" : ""} cleared!`, `${fmt(placed.lines)} লাইন মুছে গেছে!`)
              : "";
            if (placed.lines) cue("reveal");
            if (s.tray.every((p) => p.used)) {
              s.tray = Array.from({ length: Number(tweakVal("block-yard")) || 3 }, () => randomBlockPiece());
            }
            const left = s.tray.filter((p) => !p.used).map((p) => p.cells);
            if (blockGameOver(s.grid, left)) {
              s.status = "over";
              cue("error");
            }
          }
        }
      } else return false;
      saveRuns();
      rerender();
      return true;
    }

    if (act.startsWith("snake:")) {
      const s = snakeState;
      if (act === "snake:dir") {
        const dirs = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
        if (dirs[v]) {
          const next = setSnakeDirection(s, dirs[v]);
          if (next !== s && soundOn() && typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
          snakeState = { ...next, status: s.status };
        }
        return true;
      }
      if (act === "snake:start") {
        snakeState = { ...s, status: "playing" };
      } else if (act === "snake:pause") {
        snakeState = { ...s, status: s.status === "playing" ? "paused" : s.status === "over" ? "over" : "playing" };
      } else if (act === "snake:restart") {
        snakeState = { ...createSnakeState(), status: "playing" };
      } else return false;
      saveRuns();
      rerender();
      return true;
    }

    if (act.startsWith("merge:")) {
      const s = mergeState;
      if (act === "merge:restart") {
        mergeState = {
          grid: spawnMergeTile(spawnMergeTile(emptyMergeGrid())),
          score: 0, status: "playing", won: false, keepGoing: false,
        };
      } else if (act === "merge:pause") {
        if (s.status === "playing") s.status = "paused";
        else if (s.status === "paused") s.status = "playing";
      } else if (act === "merge:continue") {
        s.keepGoing = true;
      } else if (act === "merge:move") {
        if (s.status !== "playing" || (s.won && !s.keepGoing)) return true;
        const moved = moveMerge(s.grid, v);
        // wall swipe: stay quiet, repeated error cues
        // just buzz at the player for nothing
        if (!moved.moved) return true;
        s.grid = spawnMergeTile(moved.grid);
        s.score += moved.gained;
        bumpBest("merge", s.score);
        if (s.grid.flat().some((v) => v >= Number(tweakVal("merge"))) && !s.won) { s.won = true; cue("win"); }
        else if (moved.gained) cue("correct");
        if (mergeGameOver(s.grid)) { s.status = "over"; cue("error"); }
      } else return false;
      saveRuns();
      rerender();
      return true;
    }

    if (act.startsWith("memory:")) {
      const s = memoryState;
      if (act === "memory:restart") {
        memoryState = { cards: createMemoryDeck(Math.random, Number(tweakVal("memory"))), moves: 0, status: "playing", elapsed: 0 };
        memoryStartedAt = 0;
      } else if (act === "memory:flip") {
        if (s.status !== "playing") return true;
        if (!memoryStartedAt) memoryStartedAt = Date.now() - s.elapsed * 1000;
        const flipped = flipMemory(s.cards, Number(v));
        if (flipped.result === "ignored") return true;
        s.cards = flipped.cards;
        if (flipped.result === "match" || flipped.result === "done") cue("reveal");
        if (flipped.result === "match" || flipped.result === "miss" || flipped.result === "done") {
          s.moves++;
        }
        if (flipped.result === "done") {
          s.status = "done";
          s.elapsed = Math.round((Date.now() - memoryStartedAt) / 1000);
          if (!best.memoryMoves || s.moves < best.memoryMoves) {
            best.memoryMoves = s.moves;
            best.memoryTime = s.elapsed;
            saveBest();
          }
          cue("win");
        }
        saveRuns();
        rerender();
        if (flipped.result === "miss") {
          const timer = setTimeout(() => {
            memoryState.cards = closeMemoryMisses(memoryState.cards);
            saveRuns();
            if (currentId === "memory") rerender();
          }, 750);
          timers.push(timer);
        }
        return true;
      } else return false;
      saveRuns();
      rerender();
      return true;
    }

    if (act.startsWith("bots:")) {
      if (act === "bots:start") { startBots(); rerender(); return true; }
      if (!botState) return true;
      const st = botState;
      // phase guards: a stray or double tap must not
      // rewind a result or count a win twice
      if (act === "bots:clues") {
        if (st.phase !== "card") return true;
        st.phase = "clues";
      } else if (act === "bots:clue") {
        if (st.phase !== "clues") return true;
        st.yourClue = st.options[Number(v)] || st.options[0];
        st.phase = "vote";
      } else if (act === "bots:vote" || act === "bots:reveal") {
        if (st.phase !== "vote") return true;
        if (act === "bots:vote" && (st.round.youImpostor
          || !st.round.bots.some((b) => b.id === v))) return true;
        if (act === "bots:reveal" && !st.round.youImpostor) return true;
        st.yourVote = act === "bots:vote" ? v : "";
        st.votes = botVotes(st.round, st.yourClue ? st.yourClue.suspicion : 1);
        const tally = {};
        for (const vote of [...st.votes, ...(st.yourVote ? [st.yourVote] : [])]) tally[vote] = (tally[vote] || 0) + 1;
        const top = Math.max(...Object.values(tally));
        const leaders = Object.keys(tally).filter((id) => tally[id] === top);
        if (st.round.youImpostor) {
          st.won = !(leaders.length === 1 && leaders[0] === "you");
        } else {
          const impostorId = st.round.bots[st.round.impostorBot].id;
          st.won = leaders.length === 1 && leaders[0] === impostorId;
        }
        st.phase = "result";
        if (st.won) { best.botsWins = (best.botsWins || 0) + 1; saveBest(); cue("win"); }
        else cue("error");
      } else return false;
      rerender();
      return true;
    }

    if (act.startsWith("word:")) {
      if (act !== "word:guess") return false;
      const st = wordState();
      if (st.status !== "playing") return true;
      const input = typeof document !== "undefined" ? document.querySelector("#solo-word-input") : null;
      const raw = (input ? input.value : (v || "")).trim();
      const answer = dailyWordForDate(daily.date, lang());
      const answerTiles = graphemes(answer);
      const guessTiles = lang() === "bn" ? graphemes(raw) : [...raw.toLowerCase()];
      if (guessTiles.length !== answerTiles.length) {
        st.msg = lang() === "bn"
          ? `${fmt(answerTiles.length)} অক্ষরের শব্দ লাগবে`
          : `Needs ${answerTiles.length} letters`;
        toast(st.msg);
        rerender();
        return true;
      }
      if (lang() === "en" && !/^[a-z]+$/.test(raw.toLowerCase())) {
        st.msg = "Letters only";
        rerender();
        return true;
      }
      const marks = scoreWordGuess(guessTiles, answerTiles);
      st.guesses = [...st.guesses, { text: raw, tiles: guessTiles, marks }];
      st.msg = "";
      if (marks.every((m) => m === "exact")) { st.status = "won"; cue("win"); }
      else if (st.guesses.length >= (Number(tweakVal("daily-word")) || 6)) { st.status = "lost"; cue("error"); }
      storeSet("pd_solo_word", wordStore);
      rerender();
      return true;
    }

    if (act.startsWith("custom:")) {
      const read = (id) => {
        const el = typeof document !== "undefined" ? document.querySelector("#" + id) : null;
        return el ? el.value.trim() : "";
      };
      const saveCustom = () => storeSet("pd_solo_custom", customStore);
      if (act === "custom:addRiddle") {
        const clue = read("solo-custom-clue");
        const answer = read("solo-custom-answer");
        if (!clue || !answer) { customMsg = L("Write a clue and an answer first.", "আগে ক্লু আর উত্তর লেখো।"); }
        else {
          customStore.riddles = [...customStore.riddles, { id: "r" + Date.now().toString(36), clue: clue.slice(0, 140), answer: answer.slice(0, 80) }].slice(-50);
          saveCustom();
          customMsg = L("Riddle saved on this phone.", "ধাঁধা এই ফোনে সেভ হয়েছে।");
        }
      } else if (act === "custom:addQuiz") {
        const q = read("solo-custom-q");
        const correct = read("solo-custom-correct");
        const wrongs = [read("solo-custom-wrong1"), read("solo-custom-wrong2"), read("solo-custom-wrong3")].filter(Boolean);
        if (!q || !correct || wrongs.length < 3) { customMsg = L("Fill the question, correct answer and 3 wrong options.", "প্রশ্ন, সঠিক উত্তর আর ৩টা ভুল অপশন লেখো।"); }
        else if (new Set([correct, ...wrongs].map((x) => x.toLowerCase())).size !== 4) { customMsg = L("Options must all be different.", "অপশনগুলো সব আলাদা হতে হবে।"); }
        else {
          customStore.quiz = [...customStore.quiz, { id: "q" + Date.now().toString(36), q: q.slice(0, 140), correct: correct.slice(0, 80), wrongs: wrongs.map((x) => x.slice(0, 80)) }].slice(-50);
          saveCustom();
          customMsg = L("Question saved on this phone.", "প্রশ্ন এই ফোনে সেভ হয়েছে।");
        }
      } else if (act === "custom:delRiddle") {
        customStore.riddles = customStore.riddles.filter((r) => r.id !== v);
        saveCustom();      } else if (act === "custom:delQuiz") {
        customStore.quiz = customStore.quiz.filter((q) => q.id !== v);
        saveCustom();      } else if (act === "custom:playRiddle") {
        customPlay = { kind: "riddle", id: v, msg: "", done: false };
      } else if (act === "custom:playQuiz") {
        const item = customStore.quiz.find((q) => q.id === v);
        if (!item) return true;
        customPlay = { kind: "quiz", id: v, msg: "", done: false,
          options: seededShuffle([item.correct, ...item.wrongs], "custom:" + Date.now()) };
      } else if (act === "custom:guess") {
        const item = customStore.riddles.find((r) => r.id === (customPlay && customPlay.id));
        const input = typeof document !== "undefined" ? document.querySelector("#solo-custom-input") : null;
        const guess = input ? input.value : (v || "");
        if (!item || !guess.trim()) { toast(L("Type a guess first", "আগে আন্দাজ লেখো")); return true; }
        if (normalizeGuess(guess) === normalizeGuess(item.answer)) {
          customPlay.done = true;
          customPlay.msg = L("Got it! Answer: ", "ধরে ফেলেছো! উত্তর: ") + item.answer;
          cue("win");
        } else {
          customPlay.msg = L("Not it. Try again.", "হলো না। আবার চেষ্টা করো।");
          cue("error");
        }
      } else if (act === "custom:answer") {
        const item = customStore.quiz.find((q) => q.id === (customPlay && customPlay.id));
        if (!item) return true;
        const picked = customPlay.options[Number(v)];
        customPlay.done = true;
        customPlay.msg = picked === item.correct
          ? L("Correct!", "ঠিক!")
          : L("Not quite. Answer: ", "হলো না। উত্তর: ") + item.correct;
        cue(picked === item.correct ? "win" : "error");
      } else if (act === "custom:back") {
        customPlay = null;
      } else return false;
      rerender();
      return true;
    }

    return false;
  }

  // mount and cleanup
  let rafId = 0;
  let mountToken = 0;
  function unmount() {
    mountToken++;
    if (rafId && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(rafId);
    rafId = 0;
    for (const timer of timers) {
      clearInterval(timer);
      clearTimeout(timer);
    }
    timers = [];
    if (keyHandler && typeof document !== "undefined") {
      document.removeEventListener("keydown", keyHandler);
    }
    keyHandler = null;
  }
  function every(ms, fn) {
    const timer = setInterval(fn, ms);
    timers.push(timer);
    return timer;
  }
  // prevSnake + alpha let the body glide between grid
  // steps instead of jumping cell to cell
  let prevSnake = null;
  function drawSnake(alpha = 1) {
    if (typeof document === "undefined") return;
    const canvas = document.querySelector("[data-solo-snake]");
    if (!canvas || !canvas.getContext) return;
    // crisp on retina phones, sized to the real board
    const cssSize = canvas.clientWidth || 360;
    const dpr = Math.min(3, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    const px = Math.round(cssSize * dpr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
    const context = canvas.getContext("2d");
    const s = snakeState;
    const cell = canvas.width / s.size;
    context.fillStyle = "#16299e";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "rgba(255,247,232,0.14)";
    for (let y = 0; y < s.size; y++) {
      for (let x = 0; x < s.size; x++) {
        context.beginPath();
        context.arc(x * cell + cell / 2, y * cell + cell / 2, Math.max(1.4, cell * 0.07), 0, Math.PI * 2);
        context.fill();
      }
    }
    context.fillStyle = "#ff5a4e";
    context.beginPath();
    context.arc(s.food.x * cell + cell / 2, s.food.y * cell + cell / 2, cell * 0.38, 0, Math.PI * 2);
    context.fill();
    const prev = prevSnake && prevSnake.length ? prevSnake : s.snake;
    const pos = s.snake.map((part, i) => {
      const from = prev[Math.min(i, prev.length - 1)] || part;
      // a turn can put prev two cells away after growth;
      // only glide one cell, never slide across the board
      const gx = Math.abs(part.x - from.x) <= 1 ? from.x + (part.x - from.x) * alpha : part.x;
      const gy = Math.abs(part.y - from.y) <= 1 ? from.y + (part.y - from.y) * alpha : part.y;
      return { x: gx, y: gy };
    });
    // body as one rounded ribbon, head on top
    context.lineCap = "round";
    context.lineJoin = "round";
    for (let i = pos.length - 1; i > 0; i--) {
      context.strokeStyle = i % 2 ? "#fff7e8" : "#ffc531";
      context.lineWidth = cell * 0.78;
      context.beginPath();
      context.moveTo(pos[i].x * cell + cell / 2, pos[i].y * cell + cell / 2);
      context.lineTo(pos[i - 1].x * cell + cell / 2, pos[i - 1].y * cell + cell / 2);
      context.stroke();
    }
    if (pos.length) {
      context.fillStyle = "#ffc531";
      context.beginPath();
      context.arc(pos[0].x * cell + cell / 2, pos[0].y * cell + cell / 2, cell * 0.46, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#101e6e";
      context.lineWidth = Math.max(2, cell * 0.09);
      context.stroke();
    }
    const scoreEl = document.querySelector("[data-solo-snake-score]");
    if (scoreEl) scoreEl.textContent = fmt(s.score);
  }
  // fire on finger move, not finger lift: the turn lands
  // the moment the swipe crosses ~18px, and the anchor
  // resets so a second swipe in the same touch queues too
  function attachSwipe(selector, onDir) {
    if (typeof document === "undefined") return;
    const el = document.querySelector(selector);
    if (!el || el.dataset.soloBound) return;
    el.dataset.soloBound = "1";
    let anchor = null;
    el.addEventListener("pointerdown", (event) => {
      anchor = { x: event.clientX, y: event.clientY, id: event.pointerId };
      try { el.setPointerCapture(event.pointerId); } catch { /* fine */ }
    });
    el.addEventListener("pointermove", (event) => {
      if (!anchor || event.pointerId !== anchor.id) return;
      const dx = event.clientX - anchor.x;
      const dy = event.clientY - anchor.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      event.preventDefault();
      onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
      anchor = { x: event.clientX, y: event.clientY, id: event.pointerId };
    }, { passive: false });
    const end = () => { anchor = null; };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }
  function mount(id) {
    unmount();
    if (id) currentId = id;
    if (typeof document === "undefined") return;
    const dirs = {
      ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
      w: "up", s: "down", a: "left", d: "right",
      W: "up", S: "down", A: "left", D: "right",
    };
    keyHandler = (event) => {
      const tag = event.target && event.target.tagName;
      if (currentId === "daily-riddle" && event.key === "Enter" && tag === "INPUT") {
        handle("solo:riddle:guess", null);
        return;
      }
      if (currentId === "daily-word" && event.key === "Enter" && tag === "INPUT") {
        handle("solo:word:guess", null);
        return;
      }
      if (currentId === "custom" && event.key === "Enter" && tag === "INPUT" && customPlay) {
        handle("solo:custom:guess", null);
        return;
      }
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (currentId === "snake") {
        if (event.key === " ") { event.preventDefault(); handle("solo:snake:pause", null); }
        else if (dirs[event.key]) { event.preventDefault(); handle("solo:snake:dir", { dataset: { v: dirs[event.key] } }); }
      } else if (currentId === "merge" && dirs[event.key]) {
        event.preventDefault();
        handle("solo:merge:move", { dataset: { v: dirs[event.key] } });
      } else if (currentId === "block-yard") {
        const s = blockState;
        if (dirs[event.key]) {
          event.preventDefault();
          const d = dirs[event.key];
          s.cursor = {
            r: Math.max(0, Math.min(7, s.cursor.r + (d === "down" ? 1 : d === "up" ? -1 : 0))),
            c: Math.max(0, Math.min(7, s.cursor.c + (d === "right" ? 1 : d === "left" ? -1 : 0))),
          };
          rerender();
        } else if (event.key === "Enter") {
          handle("solo:block:cell", { dataset: { v: s.cursor.r + "," + s.cursor.c } });
        } else if (["1", "2", "3"].includes(event.key)) {
          handle("solo:block:piece", { dataset: { v: String(Number(event.key) - 1) } });
        }
      } else if (currentId === "daily-quiz" && ["1", "2", "3", "4"].includes(event.key)) {
        handle("solo:quiz:answer", { dataset: { v: String(Number(event.key) - 1) } });
      }
    };
    document.addEventListener("keydown", keyHandler);

    if (currentId === "snake") {
      drawSnake();
      attachSwipe("[data-solo-snake]", (dir) => handle("solo:snake:dir", { dataset: { v: dir } }));
      if (snakeState.status === "playing") {
        // animation frame loop: logic steps on its clock,
        // drawing glides between steps at screen refresh
        const stepMs = () => snakeSpeedMs(snakeState) * ({ calm: 1.5, normal: 1, fast: 0.65 }[tweakVal("snake")] || 1);
        let lastStep = performance.now();
        prevSnake = snakeState.snake;
        const token = mountToken;
        const frame = (now) => {
          if (token !== mountToken || currentId !== "snake" || snakeState.status !== "playing") return;
          let guard = 0;
          while (now - lastStep >= stepMs() && guard++ < 4) {
            lastStep += stepMs();
            prevSnake = snakeState.snake;
            const before = snakeState.score;
            snakeState = { ...stepSnake(snakeState), status: "playing" };
            if (snakeState.score > before) { bumpBest("snake", snakeState.score); }
            if (snakeState.over) {
              snakeState = { ...snakeState, status: "over" };
              bumpBest("snake", snakeState.score);
              cue("error");
              saveRuns();
              drawSnake(1);
              rerender();
              return;
            }
          }
          if (now - lastStep >= stepMs()) lastStep = now;
          drawSnake(Math.min(1, (now - lastStep) / stepMs()));
          rafId = requestAnimationFrame(frame);
        };
        rafId = requestAnimationFrame(frame);
      }
    }
    if (currentId === "merge") {
      attachSwipe("[data-solo-merge]", (dir) => handle("solo:merge:move", { dataset: { v: dir } }));
    }
    if (currentId === "daily-quiz") {
      const state = daily.quiz;
      const secs = Number(tweakVal("daily-quiz"));
      if (secs && state.status === "playing" && state.answers.length <= state.idx) {
        // remounts (toast, poll) must not restart the clock:
        // only a new question or a new timer setting does
        const key = daily.date + ":" + state.idx + ":" + secs;
        if (key !== quizDeadlineKey) {
          quizDeadlineKey = key;
          quizDeadline = Date.now() + secs * 1000;
        }
        const tick = () => {
          const left = Math.max(0, Math.ceil((quizDeadline - Date.now()) / 1000));
          const el = document.querySelector("[data-solo-qtime]");
          if (el) el.textContent = fmt(left);
          if (left <= 0 && daily.quiz.answers.length <= daily.quiz.idx) {
            daily.quiz.answers = [...daily.quiz.answers, -1];
            cue("error");
            saveDaily();
            rerender();
          }
        };
        tick();
        if (daily.quiz.answers.length <= daily.quiz.idx) every(200, tick);
      }
    }
    if (currentId === "memory") {
      // left mid-miss and came back: close the pair again
      const open = memoryState.cards.filter((c) => c.faceUp && !c.matched);
      if (open.length >= 2) {
        const timer = setTimeout(() => {
          memoryState.cards = closeMemoryMisses(memoryState.cards);
          saveRuns();
          if (currentId === "memory") rerender();
        }, 600);
        timers.push(timer);
      }
    }
    if (currentId === "memory" && memoryState.status === "playing" && memoryStartedAt) {
      every(500, () => {
        memoryState.elapsed = Math.round((Date.now() - memoryStartedAt) / 1000);
        const el = document.querySelector("[data-solo-memory-time]");
        if (el) el.textContent = fmt(memoryState.elapsed) + L("s", " সেকেন্ড");
      });
    }
  }

  return { renderShelf, renderGame, handle, mount, unmount, dailyStatus, dailyScore, shareTextFor };
}
