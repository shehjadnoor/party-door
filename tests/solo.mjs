// solo tests: node tests/solo.mjs
import assert from "node:assert/strict";
import {
  SOLO_GAMES, createSolo, groupsBoardForDate, evaluateGroupsGuess, groupsShareGrid,
  riddleForDate, riddleChoicesForDate, riddleGuessMatches, quizForDate, quizCycleDays,
  applyDailyCompletion, effectiveStreak, addDays, weekKey, dateKeyDhaka,
  emptyBlockGrid, canPlaceBlock, placeBlock, blockGameOver, randomBlockPiece,
  moveMerge, spawnMergeTile, mergeGameOver, emptyMergeGrid,
  createSnakeState, stepSnake, setSnakeDirection, snakeSpeedMs,
  createMemoryDeck, flipMemory, closeMemoryMisses,
  checkHigherLower, pickChallenger, wyrPercent, rngFromSeed,
  streakBadge, nextStreakMilestone, graphemes, dailyWordForDate, scoreWordGuess,
  dailyBucketForScore, dailyPercentile, msToNextDhakaDay,
  createBotRound, botVotes, leagueStandings, leagueAddScore, wrapCardLines,
} from "../js/solo.js";
import * as soloContent from "../js/solo-content.js";
import { setSoloContent, setSoloHelp } from "../js/solo.js";
import { helpFor } from "../js/help.js";
setSoloContent(soloContent);
setSoloHelp(helpFor);
const {
  GROUP_CATEGORIES, RIDDLES, QUIZ, WYR,
  HIGHER_LOWER_ITEMS, HIGHER_LOWER_PAIRS, SOLO_CONTENT_COUNTS,
  BOT_PLAYERS, BOT_WORDS, DAILY_WORDS,
} = soloContent;
import { readFileSync } from "node:fs";

let passed = 0;
const pendingChecks = [];
function check(name, fn) {
  const result = fn();
  if (result && typeof result.then === "function") {
    pendingChecks.push(result.then(() => { passed++; console.log("ok - " + name); }));
  } else {
    passed++;
    console.log("ok - " + name);
  }
}

// content pools
check("pool sizes", () => {
  assert.ok(GROUP_CATEGORIES.length >= 60, "categories " + GROUP_CATEGORIES.length);
  assert.ok(RIDDLES.length >= 90, "riddles " + RIDDLES.length);
  assert.ok(QUIZ.length >= 300, "quiz " + QUIZ.length);
  assert.ok(WYR.length >= 60, "wyr " + WYR.length);
  assert.ok(HIGHER_LOWER_PAIRS.length >= 80, "hl pairs " + HIGHER_LOWER_PAIRS.length);
  for (const cat of GROUP_CATEGORIES) {
    assert.ok(cat.words.en.length >= 8 && cat.words.bn.length >= 8, cat.id);
    assert.equal(cat.words.en.length, cat.words.bn.length, cat.id);
    assert.ok(cat.name.en && cat.name.bn && cat.scope, cat.id);
  }
  assert.ok(GROUP_CATEGORIES.some((c) => c.scope === "bd"));
  assert.ok(GROUP_CATEGORIES.some((c) => c.scope === "global"));
  assert.ok(QUIZ.some((q) => q.scope === "bd") && QUIZ.some((q) => q.scope === "global"));
  assert.ok(RIDDLES.some((r) => r.scope === "bd") && RIDDLES.some((r) => r.scope === "global"));
  assert.ok(WYR.some((w) => w.scope === "bd") && WYR.some((w) => w.scope === "global"));
  console.log("   counts", SOLO_CONTENT_COUNTS);
});

check("games list shape", () => {
  assert.equal(SOLO_GAMES.length, 12);
  assert.equal(SOLO_GAMES.filter((g) => g.kind === "daily").length, 3);
  assert.equal(SOLO_GAMES.filter((g) => g.kind === "anytime").length, 9);
  for (const g of SOLO_GAMES) {
    assert.ok(g.id && g.name.en && g.name.bn && g.sub.en && g.sub.bn && g.mins && g.tone, g.id);
  }
});

// daily determinism and validity
check("seeded daily determinism", () => {
  const a = groupsBoardForDate("2026-12-22");
  const b = groupsBoardForDate("2026-12-22");
  assert.deepEqual(a, b);
  assert.equal(riddleForDate("2026-12-22").id, riddleForDate("2026-12-22").id);
  assert.deepEqual(
    quizForDate("2026-12-22").map((q) => q.id),
    quizForDate("2026-12-22").map((q) => q.id),
  );
  const other = groupsBoardForDate("2026-12-23");
  assert.notDeepEqual(a.tiles.map((t) => t.id), other.tiles.map((t) => t.id));
});

check("groups boards valid for 365 days", () => {
  for (let i = 0; i < 365; i++) {
    const date = addDays("2026-01-01", i);
    const board = groupsBoardForDate(date);
    assert.equal(board.groups.length, 4, date);
    assert.equal(board.tiles.length, 16, date);
    const en = board.tiles.map((t) => t.word.en.toLowerCase());
    const bn = board.tiles.map((t) => t.word.bn);
    assert.equal(new Set(en).size, 16, date + " en dup");
    assert.equal(new Set(bn).size, 16, date + " bn dup");
    assert.equal(new Set(board.groups.map((g) => g.id)).size, 4, date);
    assert.equal(board.groups.filter((g) => g.scope === "bd").length, 2, date + " bd mix");
    assert.equal(board.groups.filter((g) => g.scope === "global").length, 2, date + " global mix");
    for (const group of board.groups) {
      assert.equal(group.words.en.length, 4, date);
      assert.equal(group.words.bn.length, 4, date);
      const result = evaluateGroupsGuess(board, group.tileIds);
      assert.ok(result.correct, date + " " + group.id);
    }
    // three from one group plus one other is one away
    const guess = [...board.groups[0].tileIds.slice(0, 3), board.groups[1].tileIds[0]];
    const near = evaluateGroupsGuess(board, guess);
    assert.equal(near.correct, false);
    assert.equal(near.oneAway, true);
    const grid = groupsShareGrid(board, [board.groups[0].tileIds, guess]);
    assert.equal(grid.split("\n").length, 2);
    assert.ok([...grid.split("\n")[0]].length >= 4);
  }
});

check("riddle pool and fuzzy guesses", () => {
  for (const riddle of RIDDLES) {
    assert.equal(riddle.clues.en.length, 3, riddle.id);
    assert.equal(riddle.clues.bn.length, 3, riddle.id);
    assert.ok(riddle.answer.en && riddle.answer.bn, riddle.id);
  }
  const umbrella = RIDDLES.find((r) => r.id === "umbrella");
  assert.ok(riddleGuessMatches("umbrella", umbrella));
  assert.ok(riddleGuessMatches("Umbrela", umbrella));
  assert.ok(riddleGuessMatches("ছাতা", umbrella));
  assert.ok(!riddleGuessMatches("banana", umbrella));
  assert.ok(!riddleGuessMatches("", umbrella));
  const choices = riddleChoicesForDate("2026-12-22");
  assert.equal(choices.length, 4);
  assert.ok(choices.some((c) => c.id === riddleForDate("2026-12-22").id));
  // no repeat until the pool runs out
  const seen = new Set();
  for (let i = 0; i < RIDDLES.length; i++) {
    seen.add(riddleForDate(addDays("2026-01-01", i)).id);
  }
  assert.equal(seen.size, RIDDLES.length);
});

check("quiz pool and cycle", () => {
  for (const q of QUIZ) {
    assert.equal(q.options.en.length, 4, q.id);
    assert.equal(q.options.bn.length, 4, q.id);
    assert.equal(new Set(q.options.en.map((s) => s.toLowerCase())).size, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.q.en && q.q.bn && q.cat.en && q.cat.bn, q.id);
  }
  const days = quizCycleDays();
  assert.ok(days >= 80, "quiz cycle " + days);
  assert.equal(QUIZ.filter((q) => q.scope === "bd").length, 243); // 8 self-answer district rows removed
  assert.equal(QUIZ.filter((q) => q.scope === "global").length, 579);
  // no duplicate questions in either language
  assert.equal(new Set(QUIZ.map((q) => q.q.en.toLowerCase())).size, QUIZ.length);
  assert.equal(new Set(QUIZ.map((q) => q.q.bn)).size, QUIZ.length);
  assert.equal(new Set(QUIZ.map((q) => q.id)).size, QUIZ.length);
  const seen = new Set();
  for (let i = 0; i < days; i++) {
    const questions = quizForDate(addDays("2026-01-01", i));
    assert.equal(questions.length, 10);
    assert.equal(questions.filter((q) => q.scope === "bd").length, 3, "bd mix");
    assert.equal(questions.filter((q) => q.scope === "global").length, 7, "global mix");
    assert.equal(new Set(questions.map((q) => q.id)).size, 10);
    for (const q of questions) {
      assert.ok(!seen.has(q.id), "repeat inside cycle " + q.id);
      seen.add(q.id);
    }
  }
  // category rotation: neighbours rarely share a category
  for (let i = 0; i < days; i++) {
    const questions = quizForDate(addDays("2026-01-01", i));
    let sameNeighbours = 0;
    for (let j = 1; j < questions.length; j++) {
      if (questions[j].cat.en === questions[j - 1].cat.en) sameNeighbours++;
    }
    assert.ok(sameNeighbours <= 2, "category neighbours day " + i + ": " + sameNeighbours);
    assert.ok(new Set(questions.map((q) => q.cat.en)).size >= 4, "category mix day " + i);
  }
  console.log("   quiz buffer days before any repeat:", days);
});

check("date helpers", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(weekKey("2026-12-22"), "2026-12-21");
  assert.match(dateKeyDhaka(new Date("2026-12-22T00:00:00Z")), /^\d{4}-\d{2}-\d{2}$/);
});

// streak and freeze
check("streak and freeze logic", () => {
  let s = applyDailyCompletion(null, "2026-12-21");
  assert.equal(s.count, 1);
  s = applyDailyCompletion(s, "2026-12-22");
  assert.equal(s.count, 2);
  // same day again does not double count
  s = applyDailyCompletion(s, "2026-12-22");
  assert.equal(s.count, 2);
  // miss one day, freeze covers it
  s = applyDailyCompletion(s, "2026-12-24");
  assert.equal(s.count, 3);
  assert.equal(s.freezeWeek, weekKey("2026-12-23"));
  // miss another day in the same week, freeze already used
  const t = applyDailyCompletion(s, "2026-12-26");
  assert.equal(t.count, 1);
  // miss two days, reset
  const u = applyDailyCompletion({ count: 9, lastDate: "2026-12-20", freezeWeek: "" }, "2026-12-23");
  assert.equal(u.count, 1);
  // effective view while frozen
  const eff = effectiveStreak({ count: 5, lastDate: "2026-12-20", freezeWeek: "" }, "2026-12-22");
  assert.deepEqual([eff.count, eff.frozen], [5, true]);
  const dead = effectiveStreak({ count: 5, lastDate: "2026-12-18", freezeWeek: "" }, "2026-12-22");
  assert.equal(dead.count, 0);
});

// block yard
check("block placement, clear and game over", () => {
  const grid = emptyBlockGrid();
  assert.ok(canPlaceBlock(grid, [[0, 0], [0, 1]], 0, 0));
  assert.ok(!canPlaceBlock(grid, [[0, 0], [0, 1]], 0, 7));
  const placed = placeBlock(grid, [[0, 0], [0, 1]], 0, 0, 1);
  assert.equal(placed.grid[0][0], 1);
  assert.equal(placeBlock(placed.grid, [[0, 0]], 0, 0), null);
  // fill a row and a column at once
  const almost = emptyBlockGrid();
  for (let c = 1; c < 8; c++) almost[0][c] = 1;
  for (let r = 1; r < 8; r++) almost[r][0] = 2;
  const cleared = placeBlock(almost, [[0, 0]], 0, 0, 3);
  assert.equal(cleared.lines, 2);
  assert.ok(cleared.grid.flat().every((v) => v === 0));
  assert.ok(cleared.points > 20);
  const full = Array.from({ length: 8 }, () => Array(8).fill(1));
  full[7][7] = 0;
  assert.equal(blockGameOver(full, [[[0, 0], [0, 1]]]), true);
  assert.equal(blockGameOver(full, [[[0, 0]]]), false);
  const piece = randomBlockPiece(rngFromSeed("piece"));
  assert.ok(piece.cells.length >= 1 && piece.color >= 1);
});

// merge
check("merge logic", () => {
  const grid = [
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [4, 0, 4, 4],
    [2, 0, 0, 2],
  ];
  const left = moveMerge(grid, "left");
  assert.deepEqual(left.grid[0], [4, 4, 0, 0]);
  assert.deepEqual(left.grid[2], [8, 4, 0, 0]);
  assert.deepEqual(left.grid[3], [4, 0, 0, 0]);
  assert.equal(left.gained, 4 + 8 + 4);
  assert.ok(left.moved);
  const right = moveMerge(grid, "right");
  assert.deepEqual(right.grid[0], [0, 0, 4, 4]);
  const up = moveMerge([[2, 0, 0, 0], [2, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], "up");
  assert.equal(up.grid[0][0], 4);
  const stuck = moveMerge([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], "left");
  assert.equal(stuck.moved, false);
  assert.ok(mergeGameOver([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]));
  assert.ok(!mergeGameOver([[2, 2, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]));
  const spawned = spawnMergeTile(emptyMergeGrid(), rngFromSeed("spawn"));
  assert.equal(spawned.flat().filter(Boolean).length, 1);
  const won = moveMerge([[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], "left");
  assert.ok(won.won);
});

// snake
check("snake step, eat, walls, reverse", () => {
  let state = createSnakeState(rngFromSeed("snake"));
  assert.equal(state.snake.length, 3);
  const head = state.snake[0];
  state = { ...state, food: { x: head.x + 1, y: head.y } };
  const ate = stepSnake(state, rngFromSeed("food"));
  assert.equal(ate.snake.length, 4);
  assert.equal(ate.score, 10);
  assert.ok(!(ate.food.x === ate.snake[0].x && ate.food.y === ate.snake[0].y));
  // reverse is ignored
  const reversed = setSnakeDirection(ate, { x: -1, y: 0 });
  assert.deepEqual(reversed.nextDir, ate.nextDir);
  // wall death
  const atWall = { ...ate, snake: [{ x: 17, y: 5 }, { x: 16, y: 5 }], dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 }, food: { x: 0, y: 0 } };
  assert.ok(stepSnake(atWall).over);
  // self death
  const loop = {
    ...ate,
    snake: [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }, { x: 7, y: 5 }],
    dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 }, food: { x: 0, y: 0 },
  };
  assert.ok(stepSnake(loop).over);
  assert.ok(snakeSpeedMs({ eaten: 20 }) < snakeSpeedMs({ eaten: 0 }));
  assert.ok(snakeSpeedMs({ eaten: 500 }) >= 80);
});

// memory
check("memory deck and flips", () => {
  const deck = createMemoryDeck(rngFromSeed("memory"));
  assert.equal(deck.length, 16);
  const counts = {};
  for (const card of deck) counts[card.pairId] = (counts[card.pairId] || 0) + 1;
  assert.deepEqual(Object.values(counts).sort(), [2, 2, 2, 2, 2, 2, 2, 2]);
  const first = deck.findIndex((c) => c.pairId === 0);
  const second = deck.findIndex((c, i) => c.pairId === 0 && i !== first);
  const other = deck.findIndex((c) => c.pairId === 1);
  let result = flipMemory(deck, first);
  assert.equal(result.result, "first");
  result = flipMemory(result.cards, other);
  assert.equal(result.result, "miss");
  const closed = closeMemoryMisses(result.cards);
  assert.ok(closed.every((c) => !c.faceUp));
  result = flipMemory(closed, first);
  result = flipMemory(result.cards, second);
  assert.equal(result.result, "match");
  // finish a whole deck pair by pair
  let cards = createMemoryDeck(rngFromSeed("memory2"));
  for (let pairId = 0; pairId < 8; pairId++) {
    const indexes = cards.map((c, i) => [c, i]).filter(([c]) => c.pairId === pairId).map(([, i]) => i);
    cards = flipMemory(cards, indexes[0]).cards;
    const done = flipMemory(cards, indexes[1]);
    cards = done.cards;
    if (pairId === 7) assert.equal(done.result, "done");
  }
  assert.ok(cards.every((c) => c.matched));
});

// higher lower and wyr
check("higher lower pairs and guesses", () => {
  for (const pair of HIGHER_LOWER_PAIRS) {
    assert.equal(pair.a.metric, pair.b.metric);
    assert.notEqual(pair.a.value, pair.b.value);
    assert.ok(pair.a.name.en && pair.a.name.bn && pair.a.unit.en && pair.a.unit.bn);
  }
  const small = HIGHER_LOWER_ITEMS.find((i) => i.value === 8);
  const big = HIGHER_LOWER_ITEMS.find((i) => i.value === 64);
  assert.ok(checkHigherLower(small, big, "higher"));
  assert.ok(!checkHigherLower(small, big, "lower"));
  const challenger = pickChallenger(big, rngFromSeed("hl"), [big.id]);
  assert.equal(challenger.metric, big.metric);
  assert.notEqual(challenger.id, big.id);
});

check("wyr percent is honest maths", () => {
  assert.deepEqual(wyrPercent(0, 0), { aPct: 0, bPct: 0, total: 0 });
  const pct = wyrPercent(3, 1);
  assert.equal(pct.aPct + pct.bPct, 100);
  assert.equal(pct.aPct, 75);
  for (const item of WYR) assert.ok(item.a.en && item.a.bn && item.b.en && item.b.bn);
});

// ui smoke, no dom needed for render strings
check("createSolo renders every screen", () => {
  const solo = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {} });
  const shelf = solo.renderShelf();
  assert.ok(shelf.includes('data-act="solo:open"'));
  assert.ok(shelf.includes("Daily 3"));
  for (const game of SOLO_GAMES) {
    const html = solo.renderGame(game.id);
    assert.ok(html.includes("solo-root"), game.id);
    assert.ok(html.includes('data-act="solo:'), game.id);
  }
  const status = solo.dailyStatus();
  assert.equal(status.total, 3);
  assert.ok(status.date);
  solo.unmount();
});

check("wyr local votes are labelled on this phone", () => {
  const solo = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {} });
  solo.renderGame("wyr");
  assert.ok(solo.handle("solo:wyr:pick", { dataset: { v: "a" } }));
  const html = solo.renderGame("wyr");
  assert.ok(html.includes("on this phone"), html.slice(0, 400));
  assert.ok(html.includes("%"));
});

// repeats audit: reload must not replay today's wyr from
// the start, small hl pools must not repeat fresh items,
// bot rounds must not repeat the last secret word
check("no repeat on wyr reload, hl dry pool, or bot word", () => {
  const solo = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {} });
  solo.renderGame("wyr");
  solo.handle("solo:wyr:pick", { dataset: { v: "a" } });
  solo.handle("solo:wyr:next", { dataset: {} });
  const afterNext = solo.renderGame("wyr");
  const reopened = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {} });
  assert.equal(reopened.renderGame("wyr"), afterNext);

  const wickets = HIGHER_LOWER_ITEMS.filter((i) => i.metric === "cricket-wickets");
  const current = wickets[wickets.length - 1];
  const recent = [...wickets.slice(0, -1).map((i) => i.id), current.id];
  const challenger = pickChallenger(current, rngFromSeed("hl-dry"), recent, "all");
  assert.equal(challenger.id, wickets[0].id);
  assert.notEqual(challenger.value, current.value);

  const round = createBotRound(() => 0, "normal", "honest", BOT_WORDS[0].id);
  assert.notEqual(round.word.id, BOT_WORDS[0].id);
});

check("bangla shelf renders", () => {
  const solo = createSolo({ lang: () => "bn", cue() {}, toast() {}, rerender() {} });
  const shelf = solo.renderShelf();
  assert.ok(shelf.includes("একা খেলো"));
  assert.ok(shelf.includes("আজকের গ্রুপ"));
  // bangla digits in the streak chip
  assert.ok(/[০-৯]/.test(shelf));
});

// full daily playthrough through handle(), like the app does
check("daily playthrough completes and streaks", async () => {
  let shared = "";
  const solo = createSolo({
    lang: () => "en", cue() {}, toast() {}, rerender() {},
    shareText(t) { shared = t; },
  });
  const today = solo.dailyStatus().date;
  const board = groupsBoardForDate(today);
  solo.renderGame("daily-groups");
  for (const group of board.groups) {
    for (const tileId of group.tileIds) {
      solo.handle("solo:groups:toggle", { dataset: { v: tileId } });
    }
    solo.handle("solo:groups:submit", null);
  }
  assert.equal(solo.dailyStatus().done["daily-groups"], true);
  solo.renderGame("daily-riddle");
  solo.handle("solo:riddle:choices", null);
  solo.handle("solo:riddle:choice", { dataset: { v: riddleForDate(today).id } });
  assert.equal(solo.dailyStatus().done["daily-riddle"], true);
  solo.renderGame("daily-quiz");
  for (const q of quizForDate(today)) {
    solo.handle("solo:quiz:answer", { dataset: { v: String(q.answer) } });
    solo.handle("solo:quiz:next", null);
  }
  const status = solo.dailyStatus();
  assert.equal(status.allDone, true);
  assert.equal(status.count, 3);
  assert.ok(status.streak >= 1);
  solo.handle("solo:share", { dataset: { v: "daily" } });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(shared.includes("3/3"), shared);
  assert.ok(shared.includes("Quiz 10/10"), shared);
});

// remote wyr counts win over local, and are labelled as votes
{
  const solo = createSolo({
    lang: () => "en", cue() {}, toast() {}, rerender() {},
    voteWyr: async () => ({ a: 7, b: 3 }),
  });
  solo.renderGame("wyr");
  solo.handle("solo:wyr:pick", { dataset: { v: "a" } });
  await new Promise((resolve) => setTimeout(resolve, 20));
  const html = solo.renderGame("wyr");
  assert.ok(/everyone.*10 votes/.test(html), html.slice(0, 400));
  assert.ok(!html.includes("on this phone"));
  assert.ok(html.includes("70%"));
  passed++;
  console.log("ok - wyr remote votes labelled honestly");
}

// v13: two fast turns queue, third drops, no neck reverse
{
  let s = createSnakeState(rngFromSeed("queue"));
  s = setSnakeDirection(s, { x: 0, y: -1 });   // up
  s = setSnakeDirection(s, { x: -1, y: 0 });   // then left, legal vs up
  assert.equal(s.dirQueue.length, 2);
  const third = setSnakeDirection(s, { x: 0, y: 1 });
  assert.equal(third.dirQueue.length, 2, "queue caps at two");
  s = stepSnake(s);
  assert.deepEqual(s.dir, { x: 0, y: -1 });
  s = stepSnake(s);
  assert.deepEqual(s.dir, { x: -1, y: 0 }, "second queued turn lands");
  assert.equal(s.over, false);
  // reverse against queued heading is refused
  let r = createSnakeState(rngFromSeed("queue2"));
  r = setSnakeDirection(r, { x: 0, y: -1 });
  r = setSnakeDirection(r, { x: 0, y: 1 });
  assert.equal(r.dirQueue.length, 1);
  passed++;
  console.log("ok - snake turn queue buffers two, blocks reverse");
}

// wave 2: streak badges, share url, league
check("streak milestone badges", () => {
  assert.equal(streakBadge(0), 0);
  assert.equal(streakBadge(2), 0);
  assert.equal(streakBadge(3), 3);
  assert.equal(streakBadge(6), 3);
  assert.equal(streakBadge(7), 7);
  assert.equal(streakBadge(14), 14);
  assert.equal(streakBadge(40), 14);
  assert.equal(nextStreakMilestone(0), 3);
  assert.equal(nextStreakMilestone(3), 7);
  assert.equal(nextStreakMilestone(7), 14);
  assert.equal(nextStreakMilestone(14), 0);
  const solo = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {} });
  const status = solo.dailyStatus();
  assert.ok("badge" in status && "nextMilestone" in status);
  const shelf = solo.renderShelf();
  assert.ok(shelf.includes("Next badge at"), "next badge chip");
  assert.ok(shelf.includes("This week"), "league on shelf");
});

check("share text carries site url and card lines wrap", () => {
  const solo = createSolo({ lang: () => "en", cue() {}, toast() {}, rerender() {},
    siteUrl: () => "https://example.test/party-door/" });
  for (const kind of ["daily", "groups", "riddle", "quiz", "higher", "word", "bots"]) {
    assert.ok(solo.shareTextFor(kind).includes("https://example.test/party-door/"), kind);
  }
  const lines = wrapCardLines("one two three four five six seven\nshort", 12);
  assert.ok(lines.every((l) => l.length <= 12), lines.join("|"));
  assert.equal(lines[lines.length - 1], "short");
  // png card button sits beside share on results
  const html = solo.renderGame("daily-quiz");
  assert.ok(html.includes("solo-root"));
});

check("weekly league standings", () => {
  let league = {};
  league = leagueAddScore(league, "2026-12-21", "Arif", "2026-12-22", 180);
  league = leagueAddScore(league, "2026-12-21", "Sakib", "2026-12-22", 220);
  league = leagueAddScore(league, "2026-12-21", "arif", "2026-12-23", 150);
  // same name same day replaces, never double counts
  league = leagueAddScore(league, "2026-12-21", "Arif", "2026-12-23", 100);
  const rows = leagueStandings(league, "2026-12-21");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, "Arif");
  assert.equal(rows[0].total, 280);
  assert.equal(rows[0].days, 2);
  assert.equal(rows[1].total, 220);
  assert.deepEqual(leagueStandings(league, "2026-12-28"), []);
});

// wave 2: higher-lower new metrics and date stamps
check("higher lower cricket prices followers", () => {
  const metrics = new Set(HIGHER_LOWER_ITEMS.map((i) => i.metric));
  for (const m of ["cricket-runs", "cricket-wickets", "price-taka", "followers"]) {
    assert.ok(metrics.has(m), m);
    const items = HIGHER_LOWER_ITEMS.filter((i) => i.metric === m);
    assert.ok(items.length >= 5, m + " count");
    assert.ok(items.every((i) => i.asOf === "2026"), m + " date stamped");
    assert.ok(items.some((i) => i.scope === "bd"), m + " has bd item");
  }
  const bdItems = HIGHER_LOWER_ITEMS.filter((i) => i.scope === "bd");
  assert.ok(bdItems.length >= 45, "bd hl items " + bdItems.length);
  // scoped pick never dead-ends
  for (const item of HIGHER_LOWER_ITEMS) {
    const next = pickChallenger(item, rngFromSeed("hl-" + item.id), [item.id], "bd");
    assert.ok(next && next.metric === item.metric && next.id !== item.id, item.id);
  }
});

// wave 2: daily word akshara safety
check("daily word bangla akshara tiles", () => {
  assert.ok(DAILY_WORDS.bn.length >= 60);
  for (const word of DAILY_WORDS.bn) {
    assert.equal(graphemes(word).length, 3, word + " -> " + graphemes(word).join("|"));
  }
  for (const word of DAILY_WORDS.en) assert.equal(word.length, 5, word);
  // conjuncts and kar signs stay glued
  assert.deepEqual(graphemes("স্কুল"), ["স্কু", "ল"]);
  assert.deepEqual(graphemes("ক্ষমা"), ["ক্ষ", "মা"]);
  assert.deepEqual(graphemes("বন্ধু"), ["ব", "ন্ধু"]);
  assert.deepEqual(graphemes("কৃষক"), ["কৃ", "ষ", "ক"]);
  assert.equal(dailyWordForDate("2026-12-22", "bn"), dailyWordForDate("2026-12-22", "bn"));
  assert.equal(graphemes(dailyWordForDate("2026-12-22", "bn")).length, 3);
  // duplicate-aware marks
  assert.deepEqual(scoreWordGuess(["ক", "ল", "ম"], ["ক", "ম", "ল"]), ["exact", "present", "present"]);
  assert.deepEqual(scoreWordGuess(["a", "a", "b", "c", "d"], ["a", "b", "c", "d", "e"]),
    ["exact", "absent", "present", "present", "present"]);
  // play a full bn word through handle()
  const solo = createSolo({ lang: () => "bn", cue() {}, toast() {}, rerender() {} });
  const today = solo.dailyStatus().date;
  const answer = dailyWordForDate(today, "bn");
  solo.renderGame("daily-word");
  assert.ok(solo.handle("solo:word:guess", { dataset: { v: "কলম" } }));
  assert.ok(solo.handle("solo:word:guess", { dataset: { v: answer } }));
  const html = solo.renderGame("daily-word");
  assert.ok(html.includes("ধরে ফেলেছো"), "word won");
  assert.ok(html.includes('data-act="solo:shareCard"'), "png card button");
});

// wave 2: impostor vs bots logic
check("impostor vs bots rounds and votes", () => {
  assert.equal(BOT_PLAYERS.length, 5);
  assert.ok(BOT_WORDS.length >= 20);
  for (const w of BOT_WORDS) {
    assert.equal(w.clues.en.length, 3, w.id);
    assert.equal(w.clues.bn.length, 3, w.id);
    assert.equal(w.vague.en.length, 2, w.id);
    assert.ok(w.word.en && w.word.bn && w.cat.bn, w.id);
  }
  const honest = createBotRound(rngFromSeed("bots1"), "normal", "honest");
  assert.equal(honest.youImpostor, false);
  assert.equal(honest.bots.filter((b) => b.isImpostor).length, 1);
  const impostor = createBotRound(rngFromSeed("bots2"), "normal", "impostor");
  assert.equal(impostor.youImpostor, true);
  assert.equal(impostor.bots.filter((b) => b.isImpostor).length, 0);
  // a sticking-out clue draws more bot votes than a clean one
  let cleanVotes = 0;
  let vagueVotes = 0;
  for (let i = 0; i < 200; i++) {
    const round = createBotRound(rngFromSeed("sim" + i), "normal", "impostor");
    cleanVotes += botVotes(round, 0, rngFromSeed("v" + i)).filter((v) => v === "you").length;
    vagueVotes += botVotes(round, 2, rngFromSeed("v" + i)).filter((v) => v === "you").length;
  }
  assert.ok(vagueVotes > cleanVotes * 2, `vague ${vagueVotes} vs clean ${cleanVotes}`);
  // full flow through handle()
  const solo = createSolo({ lang: () => "bn", cue() {}, toast() {}, rerender() {} });
  solo.renderGame("impostor-bots");
  solo.handle("solo:bots:start", null);
  let html = solo.renderGame("impostor-bots");
  assert.ok(html.includes("solo:bots:clues"), "card phase");
  solo.handle("solo:bots:clues", null);
  html = solo.renderGame("impostor-bots");
  assert.ok(html.includes("solo:bots:clue"), "clue options");
  solo.handle("solo:bots:clue", { dataset: { v: "0" } });
  html = solo.renderGame("impostor-bots");
  assert.ok(html.includes("solo:bots:vote") || html.includes("solo:bots:reveal"), "vote phase");
  if (html.includes("solo:bots:vote")) solo.handle("solo:bots:vote", { dataset: { v: "rafi" } });
  else solo.handle("solo:bots:reveal", null);
  html = solo.renderGame("impostor-bots");
  assert.ok(html.includes("শব্দটা ছিল"), "result reveals word");
});

// wave 2: custom content renders, wyr wiring in app+transport
check("custom shelf and wyr aggregate wiring", () => {
  const solo = createSolo({ lang: () => "bn", cue() {}, toast() {}, rerender() {} });
  const html = solo.renderGame("custom");
  assert.ok(html.includes("নতুন ধাঁধা"));
  assert.ok(html.includes("নতুন কুইজ প্রশ্ন"));
  assert.ok(html.includes('data-act="solo:custom:addRiddle"'));
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.ok(app.includes("voteWyr:"), "app wires voteWyr");
  assert.ok(app.includes("dailyFunnel"), "results funnel wired");
  const transport = readFileSync(new URL("../js/transport.js", import.meta.url), "utf8");
  assert.ok(transport.includes("async voteWyr"), "transport voteWyr");
  assert.ok(transport.includes("currentDocument.updateTime"), "precondition retry");
  assert.ok(transport.includes("currentDocument.exists=false"), "create precondition");
  const setup = readFileSync(new URL("../SETUP_FIREBASE.md", import.meta.url), "utf8");
  assert.ok(setup.includes("match /wyr/{itemId}"), "wyr rules block");
  // quiz timer default is 15s in the tweak table
  const soloSrc = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  assert.ok(soloSrc.includes('"daily-quiz": { key: "timerSecs"'), "quiz tweak");
  assert.ok(/timerSecs[^}]*def: 15/.test(soloSrc), "quiz timer default 15");
});


// factual audit guards: no self-answer or stale facts creep back
check("factual audit guards", () => {
  // sylhet class: district must not answer itself as division
  for (const q of QUIZ) {
    const m = q.q.en.match(/^(.+) district is in which division\?$/);
    if (m) assert.notEqual(q.options.en[q.answer], m[1], q.q.en);
    assert.equal(new Set(q.options.en.map((x) => x.toLowerCase())).size, 4, q.q.en);
  }
  const au = QUIZ.find((q) => q.q.en.includes("symbol for Gold"));
  assert.equal(au.options.en[au.answer], "Au");
  assert.ok(!QUIZ.some((q) => q.options.en.includes("Lev")), "bulgaria lev is gone");
  assert.ok(!QUIZ.some((q) => q.q.en.includes("Hook shot")), "hook shot is basketball");
  const metrics = new Set(HIGHER_LOWER_PAIRS.map((pair) => pair.a.metric));
  for (const metric of ["cricket-runs", "cricket-wickets", "price-taka", "followers"]) {
    assert.ok(metrics.has(metric), metric + " pairs reachable");
  }
  assert.equal(new Set(RIDDLES.map((r) => r.answer.en.toLowerCase())).size, RIDDLES.length);
  assert.equal(new Set(DAILY_WORDS.bn).size, DAILY_WORDS.bn.length);
  assert.equal(new Set(WYR.map((w) => w.a.en + "|" + w.b.en)).size, WYR.length);
  // same emoji clue must not teach two answers
  const content = readFileSync(new URL("../js/content.js", import.meta.url), "utf8");
  // these clues once taught two different answers
  for (const clue of ["🥟🔥", "🕌🌙", "🥭👑"]) {
    const answers = [...content.matchAll(new RegExp('em\\("' + clue + '",\\s*"([^"]+)"', "g"))].map((m) => m[1]);
    assert.ok(answers.length >= 2 && new Set(answers).size === 1, clue + " " + answers);
  }
});


// v25 daily end: come back tomorrow, loud share, real pct only
check("daily end state + percentile honesty", async () => {
  assert.equal(dailyBucketForScore(260), 4);
  assert.equal(dailyPercentile({ b0: 1, b1: 1, b2: 1, b3: 1, b4: 1 }, 4), null);
  assert.ok(msToNextDhakaDay(new Date("2026-12-23T00:00:00Z")) > 0);
  // daily playthrough above finished today in this storage
  let calls = 0;
  const solo = createSolo({
    lang: () => "en", cue() {}, toast() {}, rerender() {},
    dailyBucket: async () => { calls++; return { b0: 10, b1: 10, b2: 10, b3: 5, b4: 5 }; },
  });
  assert.equal(solo.dailyStatus().allDone, true);
  let shelf = solo.renderShelf();
  assert.ok(shelf.includes("All 3 done today!"), shelf.slice(0, 600));
  assert.ok(shelf.includes("Come back tomorrow"));
  assert.ok(shelf.includes("data-daily-countdown"));
  assert.ok(shelf.includes("solo-share-loud"));
  await new Promise((r) => setTimeout(r, 20));
  shelf = solo.renderShelf();
  assert.ok(shelf.includes("Better than"), shelf.slice(0, 900));
  assert.ok(calls >= 1);
  // thin data: percentile disappears, nothing fake
  const thin = createSolo({
    lang: () => "bn", cue() {}, toast() {}, rerender() {},
    dailyBucket: async () => ({ b0: 1, b1: 1, b2: 1, b3: 0, b4: 0 }),
  });
  thin.renderShelf();
  await new Promise((r) => setTimeout(r, 20));
  const bnShelf = thin.renderShelf();
  assert.ok(bnShelf.includes("আজকের ৩টাই শেষ!"));
  assert.ok(bnShelf.includes("কাল আবার এসো"));
  assert.ok(!bnShelf.includes("চেয়ে ভালো"), bnShelf.slice(0, 900));
});

check("v27 shelf plain streak sentence and dots", () => {
  const solo = createSolo({ lang: () => "bn", cue() {}, toast() {}, rerender() {} });
  const shelf = solo.renderShelf();
  assert.ok(shelf.includes("solo-streak-line"), shelf.slice(0, 400));
  assert.ok(shelf.includes("daily-dots"));
  assert.ok(shelf.includes("আজকের"));
  assert.ok(!shelf.includes("solo-chips"));
  const src = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  assert.ok(src.includes("solo-row-done"));
});

await Promise.all(pendingChecks);
console.log(`\n${passed} solo checks passed`);
