// run: node tests/run.mjs
import { CONTENT } from "../js/content.js";
import { CUSTOM_GAMES, GAMES, NO_POINT_GAMES, applyAction, cleanConfig, deckInfo, gameById, minPlayers, newPlayer, newSession, setContent } from "../js/games.js";
setContent(CONTENT);
import { STRINGS } from "../js/i18n.js";
import {
  PACK_GAMES, checkActionSender, cleanPack, cleanPairDoc, cleanReveal, comebackTarget,
  compatibility, dayKey, escapeHtml, formatCode, formatCount, freshPresenceCount, guessMatches,
  isValidCode, makeRoomCode, pairCommitment, pairQuestionIndex, pairStreakNext, prevDayKey,
  chatUnread, cluesNear, parseCustomWords, parseSavedSession, pendingPlayers, pickSplit, roomExpired,
  sanitizeSessionNumbers, survivingClues, topVoted, uniqueName, validOneSession, verifyReveal,
} from "../js/logic.js";
import { DemoTransport, FirebaseTransport, adoptHandover, needsPrivate, publicSession } from "../js/transport.js";
import { HELP, helpFor } from "../js/help.js";
import { readFileSync } from "node:fs";

let pass = 0;
let fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log("ok -", name); }
  else { fail += 1; console.log("FAIL -", name); }
}

// room codes
check("code is 6 digits", /^\d{6}$/.test(makeRoomCode()));
check("code formats 3+3", formatCode("483920") === "483 920");
check("valid code with space", isValidCode("483 920"));
check("short code invalid", !isValidCode("4839"));
check("letters invalid", !isValidCode("abcdef"));

// names + xss
check("duplicate name gets number", uniqueName("Arif", [{ name: "Arif" }]) === "Arif 2");
check("name capped", uniqueName("x".repeat(40), []).length <= 18);
check("html escaped", escapeHtml("<script>") === "&lt;script&gt;");

// guessing + clues
check("guess loose match", guessMatches("cha stall", ["Cha Stall"]));
check("guess bangla match", guessMatches("রিকশা", ["রিকশা"]));
check("wrong guess no match", !guessMatches("bus", ["rickshaw"]));
const clues = [{ id: "1", text: "hot" }, { id: "2", text: "Hot" }, { id: "3", text: "sweet" }];
check("duplicate clues cancel", survivingClues(clues).length === 1);
check("top voted", topVoted({ a: "x", b: "x", c: "y" }).id === "x");
check("compatibility", compatibility(3, 4) === 75);
check("expired room", roomExpired({ expiresAt: Date.now() - 1 }));

// i18n completeness
const enKeys = Object.keys(STRINGS.en).sort();
const bnKeys = Object.keys(STRINGS.bn).sort();
check("en/bn ui keys match", JSON.stringify(enKeys) === JSON.stringify(bnKeys));
check("no empty ui strings", enKeys.every((k) => STRINGS.en[k] && STRINGS.bn[k]));

// content volume + shape
function bilingual(item) { return item && item.en && item.bn; }
check("faking bd 30+", CONTENT.faking.bd.length >= 30 && CONTENT.faking.bd.every(bilingual));
check("faking locations 30+", CONTENT.faking.locations.length >= 30);
check("faking numbers have alt", CONTENT.faking.numbers.every((n) => n.en && n.bn && n.altEn && n.altBn));
check("caption 30+", CONTENT.caption.length >= 30 && CONTENT.caption.every(bilingual));
check("lie 30+ with answers", CONTENT.lie.length >= 30 && CONTENT.lie.every((x) => bilingual(x.q) && bilingual(x.a)));
check("most likely 30+", CONTENT.mostLikely.length >= 30);
for (const deck of ["friends", "family", "cousin", "sweet", "flirty", "bold"]) {
  const d = CONTENT.truthDare[deck];
  check("truthdare " + deck, d.truth.length >= 20 && d.dare.length >= 20 && d.truth.every(bilingual));
}
check("secret missions 30+30", CONTENT.secretMissions.friends.length >= 30 && CONTENT.secretMissions.couple.length >= 30);
check("bomb 30+", CONTENT.bomb.length >= 30);
check("justone 40", CONTENT.justOne.length >= 40);
check("emoji 30 with alt", CONTENT.emoji.length >= 30 && CONTENT.emoji.every((e) => e.e && e.en && e.bn && Array.isArray(e.alt)));
check("knowme 30+", CONTENT.knowMe.length >= 30);
for (const deck of ["sweet", "funny", "flirty", "tenBut", "redFlag"]) {
  check("wouldrather " + deck, CONTENT.wouldRather[deck].length >= 25 &&
    CONTENT.wouldRather[deck].every((x) => bilingual(x.a) && bilingual(x.b)));
}
check("deep talk 30+", CONTENT.deepTalk.length >= 30);
check("who am i 24", CONTENT.whoAmI.length >= 24 && CONTENT.whoAmI.every((x) => bilingual(x) && bilingual(x.tag)));

// game catalogue coverage
check("18 games", GAMES.length === 18);
check("friends games exist", GAMES.filter((g) => g.paths.includes("friends")).length >= 10);
check("partner games exist", GAMES.filter((g) => g.paths.includes("partner")).length >= 7);
check("every game has how key", GAMES.every((g) => STRINGS.en[g.how] && STRINGS.bn[g.how]));

// engine: build a session and play rounds
function makeSession(gameId, path, count) {
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path, device: "separate", gameId, hostPlayer: host, code: "483920", maxPlayers: 8 });
  for (let i = 1; i < count; i++) {
    applyAction(s, { type: "join", playerId: "", player: newPlayer("P" + i, "🐼") });
  }
  applyAction(s, { type: "toConfig", playerId: host.id });
  applyAction(s, { type: "config", playerId: host.id, value: { rounds: 2 } });
  return s;
}

{
  const s = makeSession("faking", "friends", 4);
  check("faking secrets dealt", Object.keys(s.data.secrets).length === 4);
  const fakers = Object.values(s.data.secrets).filter((x) => x.faker);
  check("exactly one faker", fakers.length === 1);
  check("faker gets no word", fakers[0].text === null);
  const pub = publicSession(s);
  check("public state hides secrets", !pub.data.secrets);
  for (const p of s.players) applyAction(s, { type: "ready", playerId: p.id });
  check("faking moves to discuss", s.data.phase === "discuss");
  applyAction(s, { type: "toVote", playerId: s.hostId });
  for (const p of s.players) {
    const target = p.id === s.data.fakerId ? s.players.find((x) => x.id !== p.id).id : s.data.fakerId;
    applyAction(s, { type: "vote", playerId: p.id, value: target });
  }
  check("caught faker asks last guess", s.data.phase === "lastGuess" && s.data.caught);
  applyAction(s, { type: "lastGuess", playerId: s.data.fakerId, value: "wrong guess xyz" });
  check("faking round ends", s.data.phase === "roundEnd");
  const voter = s.players.find((p) => p.id !== s.data.fakerId);
  check("correct voters scored", voter.score === 100);
}

{
  const s = makeSession("knowme", "partner", 2);
  const [a, b] = s.players;
  applyAction(s, { type: "submit", playerId: a.id, value: { answer: "cha", guess: "coffee" } });
  check("knowme waits for both", s.data.phase === "input");
  applyAction(s, { type: "submit", playerId: b.id, value: { answer: "coffee", guess: "cha" } });
  check("knowme reveals after both", s.data.phase === "roundEnd");
  check("knowme both matched", a.score === 100 && b.score === 100 && s.compat.matches === 2);
}

{
  const s = makeSession("wouldrather", "partner", 2);
  for (const p of s.players) applyAction(s, { type: "pick", playerId: p.id, value: "a" });
  check("wouldrather same choice streak", s.data.phase === "roundEnd" && s.streak === 1 && s.compat.matches === 1);
}

{
  const s = makeSession("justone", "friends", 4);
  const guesser = s.data.guesserId;
  const others = s.players.filter((p) => p.id !== guesser);
  applyAction(s, { type: "clue", playerId: others[0].id, value: "hot" });
  applyAction(s, { type: "clue", playerId: others[1].id, value: "hot" });
  applyAction(s, { type: "clue", playerId: others[2].id, value: "sweet" });
  check("justone duplicates cancelled in engine", s.data.phase === "guess" && s.data.surviving.length === 1);
  applyAction(s, { type: "guess", playerId: guesser, value: s.data.word.en });
  check("justone team score only, no equal points", s.players.every((p) => p.score === 0) && s.justScore === 1);
}

{
  const s = makeSession("lie", "friends", 3);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: "fake " + p.name });
  check("lie options include real", s.data.options.some((o) => o.real) && s.data.options.length === 4);
  const realIdx = s.data.options.findIndex((o) => o.real);
  for (const p of s.players) applyAction(s, { type: "vote", playerId: p.id, value: realIdx });
  check("lie real finders score", s.players.every((p) => p.score === 100));
}

{
  const s = makeSession("secret", "friends", 3);
  check("secret missions dealt", Object.values(s.data.secrets).every((x) => x.mission && x.mission.en));
  for (const p of s.players) applyAction(s, { type: "ready", playerId: p.id });
  const claimer = s.players[1];
  applyAction(s, { type: "claim", playerId: claimer.id });
  applyAction(s, { type: "settle", playerId: s.hostId, value: { targetId: claimer.id, counted: true } });
  check("mission claim scores", claimer.score === 100);
}

{
  const s = makeSession("emoji", "friends", 3);
  const winner = s.players[1];
  applyAction(s, { type: "guess", playerId: s.players[2].id, value: "nope nope" });
  check("emoji wrong keeps playing", s.data.phase === "guess");
  applyAction(s, { type: "guess", playerId: winner.id, value: s.data.item.en });
  check("emoji first correct wins", s.data.phase === "roundEnd" && winner.score === 100);
}

{
  const s = makeSession("whoami", "partner", 2);
  check("whoami board has card", s.data.board.some((c) => c.en === s.data.cards[s.data.turnId].en));
  applyAction(s, { type: "guessCard", playerId: s.data.turnId, value: s.data.cards[s.data.turnId].en });
  check("whoami correct guess scores", s.data.phase === "roundEnd");
}

{
  const s = makeSession("truthdare", "friends", 3);
  applyAction(s, { type: "spin", playerId: s.hostId });
  check("truthdare spin picks player", !!s.data.currentId);
  check("bottle angle synced", !!s.data.bottle && s.data.bottle.targetId === s.data.currentId && s.data.bottle.deg >= 1440);
  applyAction(s, { type: "bottleDone", playerId: s.hostId });
  applyAction(s, { type: "choose", playerId: s.data.currentId, value: "dare" });
  check("truthdare card drawn", !!s.data.card);
  const current = s.players.find((p) => p.id === s.data.currentId);
  applyAction(s, { type: "tdDone", playerId: current.id, value: true });
  check("truthdare done scores", current.score === 50 && s.data.phase === "roundEnd");
}

{
  // room rules: full + locked
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path: "partner", device: "separate", gameId: "knowme", hostPlayer: host, code: "111222" });
  check("partner room max 2", s.maxPlayers === 2);
  applyAction(s, { type: "join", playerId: "", player: newPlayer("B", "🐼") });
  const full = applyAction(s, { type: "join", playerId: "", player: newPlayer("C", "🦁") });
  check("full room rejects", full.error === "full");
  applyAction(s, { type: "toConfig", playerId: host.id });
  const locked = applyAction(s, { type: "join", playerId: "", player: newPlayer("D", "🐸") });
  check("locked room rejects", locked.error === "locked");
  const kick = applyAction(s, { type: "kick", playerId: host.id, value: s.players[1].id });
  check("host can kick", kick.ok && s.players.length === 1);
}

{
  // every game can start a round without crashing
  for (const g of GAMES) {
    const count = g.paths.includes("partner") && g.max === 2 ? 2 : Math.max(g.min, 3);
    const path = g.max === 2 ? "partner" : "friends";
    const s = makeSession(g.id, path, count);
    check("starts: " + g.id, s.phase === "play" && !!s.data.phase);
  }
}


// ---- audit regressions (22 Dec 2026) ----

// public state must not carry secrets or locked answers
{
  const s = makeSession("faking", "friends", 4);
  const pub = publicSession(s);
  check("public hides faking word and faker", !pub.data.item && !pub.data.fakerId);
  const j = makeSession("justone", "friends", 4);
  check("public hides justone word", !publicSession(j).data.word);
  check("justone guesser secret has no word", !j.data.secrets[j.data.guesserId].word);
  check("justone clue giver secret has word",
    j.players.filter((p) => p.id !== j.data.guesserId).every((p) => j.data.secrets[p.id].word));
  const l = makeSession("lie", "friends", 3);
  check("public hides lie answer", !publicSession(l).data.prompt.a);
  for (const p of l.players) applyAction(l, { type: "submit", playerId: p.id, value: "fake " + p.name });
  const lpub = publicSession(l);
  check("public vote options anonymous", lpub.data.options.every((o) => !o.id && o.real === undefined));
  check("public submissions are just locked marks",
    Object.values(lpub.data.submissions).every((v) => v === true));
  const k = makeSession("knowme", "partner", 2);
  applyAction(k, { type: "submit", playerId: k.players[0].id, value: { answer: "cha", guess: "x" } });
  check("public hides locked knowme answer",
    publicSession(k).data.submissions[k.players[0].id] === true);
  const w = makeSession("whoami", "friends", 3);
  check("public hides whoami cards", !publicSession(w).data.cards);
  check("whoami turn secret has no card", !w.data.secrets[w.data.turnId].card);
  const f = makeSession("forehead", "friends", 3);
  check("forehead holder secret has no word", !f.data.secrets[f.data.holderId].word);
}

// guessing fragments never win
check("single letter guess no match", !guessMatches("a", ["rickshaw"]));
check("short fragment no match", !guessMatches("cha", ["chacha"]));
check("answer inside longer guess matches", guessMatches("the cha stall", ["cha stall"]));
check("close spelling matches", guessMatches("ricksh", ["rickshaw"]));

// authority and phase guards
{
  const s = makeSession("faking", "friends", 4);
  const guest = s.players[1];
  check("guest cannot skip round", !!applyAction(s, { type: "next", playerId: guest.id }).error && s.round === 1);
  check("guest cannot re-config", !!applyAction(s, { type: "config", playerId: guest.id, value: { rounds: 1 } }).error);
  check("last guess blocked in secret phase",
    !!applyAction(s, { type: "lastGuess", playerId: guest.id, value: "x" }).error && s.data.phase === "secret");
  check("non-player cannot move",
    !!applyAction(s, { type: "ready", playerId: "nobody" }).error);
  const td = makeSession("truthdare", "friends", 3);
  applyAction(td, { type: "spin", playerId: td.hostId });
  applyAction(td, { type: "bottleDone", playerId: td.hostId });
  applyAction(td, { type: "choose", playerId: td.data.currentId, value: "truth" });
  const cur = td.players.find((p) => p.id === td.data.currentId);
  applyAction(td, { type: "tdDone", playerId: cur.id, value: true });
  applyAction(td, { type: "tdDone", playerId: cur.id, value: true });
  check("tdDone cannot farm", cur.score === 50);
  const sec = makeSession("secret", "friends", 3);
  for (const p of sec.players) applyAction(sec, { type: "ready", playerId: p.id });
  const claimer = sec.players[1];
  applyAction(sec, { type: "claim", playerId: claimer.id });
  check("claimer cannot settle own claim",
    !!applyAction(sec, { type: "settle", playerId: claimer.id, value: { targetId: claimer.id, counted: true } }).error
    && claimer.score === 0);
  applyAction(sec, { type: "settle", playerId: sec.hostId, value: { targetId: claimer.id, counted: true } });
  applyAction(sec, { type: "claim", playerId: claimer.id });
  applyAction(sec, { type: "settle", playerId: sec.hostId, value: { targetId: claimer.id, counted: true } });
  check("re-claim cannot farm", claimer.score === 100);
  applyAction(sec, { type: "endMissions", playerId: sec.hostId });
  check("secret result reveals missions", !!sec.data.result.missions[claimer.id]);
}

// join sanitising
{
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "111222" });
  const evil = { id: '"><svg onload=alert(1)>', name: "Evil", avatar: "<svg>", score: 9999, host: true };
  applyAction(s, { type: "join", playerId: "", player: evil });
  const joined = s.players[1];
  check("join resets score and host flag", joined.score === 0 && joined.host === false);
  check("join replaces bad avatar and id", joined.avatar !== "<svg>" && /^[A-Za-z0-9_-]+$/.test(joined.id));
  const dup = applyAction(s, { type: "join", playerId: "", player: { id: joined.id, name: "Again" } });
  check("duplicate id join rejected", dup.error === "dup" && s.players.length === 2);
  s.expiresAt = Date.now() - 1;
  check("join expired room rejected",
    applyAction(s, { type: "join", playerId: "", player: newPlayer("Late", "🐼") }).error === "expired");
  const who = newSession({ path: "friends", device: "separate", gameId: "whoami", hostPlayer: newPlayer("H", "🦊", true), code: "1", maxPlayers: 12 });
  check("room size clamped to game max", who.maxPlayers === 8);
  const small = makeSession("faking", "friends", 2);
  check("faking cannot start under min", small.phase !== "play" || small.players.length >= 3);
}

// leaving mid-game keeps the game moving
{
  const s = makeSession("caption", "friends", 4);
  for (const p of s.players.slice(0, 3)) applyAction(s, { type: "submit", playerId: p.id, value: "cap" });
  applyAction(s, { type: "leave", playerId: s.players[3].id });
  check("leave mid-input advances to vote", s.data.phase === "vote");
  const host = s.players[0];
  applyAction(s, { type: "leave", playerId: host.id });
  check("host leave transfers host", s.players.some((p) => p.id === s.hostId) && s.hostId !== host.id);
  const k = makeSession("knowme", "partner", 2);
  applyAction(k, { type: "leave", playerId: k.players[1].id });
  let crashed = false;
  try { applyAction(k, { type: "submit", playerId: k.players[0].id, value: { answer: "a", guess: "b" } }); }
  catch { crashed = true; }
  check("partner leave does not crash", !crashed && k.phase === "results");
  const f = makeSession("faking", "friends", 4);
  applyAction(f, { type: "leave", playerId: f.data.fakerId });
  check("faker leave ends round cleanly", f.data.phase === "roundEnd" && !!f.data.result.fakerName);
}

// empty and own votes blocked, locked means locked
{
  const s = makeSession("caption", "friends", 3);
  applyAction(s, { type: "submit", playerId: s.players[0].id, value: "   " });
  check("empty caption rejected", s.data.submissions[s.players[0].id] === undefined);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: "cap " + p.name });
  const own = s.data.options.findIndex((o) => o.id === s.players[0].id);
  check("caption own vote rejected",
    !!applyAction(s, { type: "vote", playerId: s.players[0].id, value: own }).error);
  const other = s.data.options.findIndex((o) => o.id !== s.players[0].id);
  applyAction(s, { type: "vote", playerId: s.players[0].id, value: other });
  const first = s.data.votes[s.players[0].id];
  applyAction(s, { type: "vote", playerId: s.players[0].id, value: own });
  check("vote cannot be changed after locking", s.data.votes[s.players[0].id] === first);
  const t = makeSession("twotruths", "friends", 3);
  let crashed = false;
  try { applyAction(t, { type: "statements", playerId: t.data.subjectId, value: {} }); } catch { crashed = true; }
  check("bad statements rejected not crash", !crashed && t.data.phase === "subjectInput");
}


// ---- hunt regressions (22 Dec 2026, v7) ----

// 1. host impersonation: every uid must be present and match
{
  const players = [{ id: "a", uid: "uid-a" }, { id: "b", uid: "uid-b" }];
  check("action without fromUid rejected",
    !checkActionSender({ type: "vote", playerId: "a", docFromUid: "uid-a" }, players));
  check("action without doc uid rejected",
    !checkActionSender({ type: "vote", playerId: "a", fromUid: "uid-a" }, players));
  check("action with mismatched doc uid rejected",
    !checkActionSender({ type: "vote", playerId: "a", fromUid: "uid-a", docFromUid: "uid-b" }, players));
  check("action claiming another player rejected",
    !checkActionSender({ type: "kick", playerId: "a", fromUid: "uid-b", docFromUid: "uid-b" }, players));
  check("correct action accepted",
    checkActionSender({ type: "vote", playerId: "a", fromUid: "uid-a", docFromUid: "uid-a" }, players));
  check("join with matching uid accepted",
    checkActionSender({ type: "join", fromUid: "uid-c", docFromUid: "uid-c", player: { uid: "uid-c" } }, players));
  check("join claiming host uid rejected",
    !checkActionSender({ type: "join", fromUid: "uid-c", docFromUid: "uid-c", player: { uid: "uid-a" } }, players));
  check("action from non-player rejected",
    !checkActionSender({ type: "vote", playerId: "ghost", fromUid: "uid-g", docFromUid: "uid-g" }, players));
}

// 2. emoji guests get the emojis, not the answer, and no crash
{
  const s = makeSession("emoji", "friends", 3);
  const pub = publicSession(s);
  check("emoji public item is only the emojis",
    !!pub.data.item && !!pub.data.item.e && !pub.data.item.en && !pub.data.item.bn && !pub.data.item.alt);
}

// 3. takeover writes the room before deleting the handover
{
  const calls = [];
  const full = { hostId: "h2", players: [], data: { secrets: { h2: { faker: true } } } };
  const mock = {
    lastSecrets: "x",
    async fetchHandover() { calls.push("fetch"); return full; },
    async publish(session, opts = {}) {
      calls.push("publish" + (opts.roomFirst ? ":roomFirst" : "") + (opts.skipPrivate ? ":skipPrivate" : ""));
      return { ok: true };
    },
    async deleteHandover() { calls.push("deleteHandover"); },
  };
  const out = await adoptHandover(mock, "123456", { hostId: "h2", players: [], data: {} }, "uid-h2");
  check("handover order is room, delete, private",
    out.ok && calls.join(",") === "fetch,publish:roomFirst:skipPrivate,deleteHandover,publish"
    && out.session.hostUid === "uid-h2");
  const calls2 = [];
  const mockFail = {
    lastSecrets: "",
    async fetchHandover() { return full; },
    async publish() { calls2.push("publish"); return { ok: false }; },
    async deleteHandover() { calls2.push("deleteHandover"); },
  };
  const out2 = await adoptHandover(mockFail, "123456", { hostId: "h2", players: [], data: {} }, "uid-h2");
  check("failed room write keeps handover for retry",
    !out2.ok && !calls2.includes("deleteHandover"));
}

// 4. crafted numeric state is coerced, never rendered raw
{
  const evil = {
    maxPlayers: "<svg>", round: "2", totalRounds: null, streak: "<b>", expiresAt: "x",
    compat: { matches: "1", total: "<i>" },
    players: [{ score: "<script>alert(1)</script>" }, { score: "50" }],
    data: { correctCount: "<svg>", cancelledCount: "3", result: { correctCount: "x", questions: "4" } },
  };
  sanitizeSessionNumbers(evil);
  check("crafted numbers coerced",
    evil.maxPlayers === 8 && evil.round === 2 && evil.players[0].score === 0
    && evil.players[1].score === 50 && evil.data.correctCount === 0
    && evil.data.cancelledCount === 3 && evil.data.result.questions === 4);
  const s = makeSession("emoji", "friends", 3);
  s.players[0].score = "<svg onload=alert(1)>";
  check("public state coerces score", publicSession(s).players[0].score === 0);
}

// 5. private doc only polled when a secret is actually held
check("no private poll in lobby", !needsPrivate({ phase: "lobby", gameId: "faking", data: {} }));
check("private poll in secret phase", needsPrivate({ phase: "play", gameId: "faking", data: { phase: "secret" } }));
check("no private poll for emoji guess", !needsPrivate({ phase: "play", gameId: "emoji", data: { phase: "guess" } }));
check("private poll for secret missions play", needsPrivate({ phase: "play", gameId: "secret", data: { phase: "play" } }));
check("no private poll at round end", !needsPrivate({ phase: "play", gameId: "faking", data: { phase: "roundEnd" } }));

// 6. leaving at round end cannot start a solo round
{
  const s = makeSession("knowme", "partner", 2);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: { answer: "a", guess: "b" } });
  check("knowme round ended", s.data.phase === "roundEnd");
  applyAction(s, { type: "leave", playerId: s.players[1].id });
  applyAction(s, { type: "next", playerId: s.hostId });
  check("knowme solo next goes to results", s.phase === "results" && s.round === 1);
  const w = makeSession("wouldrather", "partner", 2);
  for (const p of w.players) applyAction(w, { type: "pick", playerId: p.id, value: "a" });
  applyAction(w, { type: "leave", playerId: w.players[1].id });
  applyAction(w, { type: "next", playerId: w.hostId });
  check("wouldrather solo next goes to results", w.phase === "results");
  const f = makeSession("faking", "friends", 3);
  f.data.phase = "roundEnd";
  f.data.result = {};
  applyAction(f, { type: "leave", playerId: f.players[2].id });
  applyAction(f, { type: "leave", playerId: f.players[1].id });
  applyAction(f, { type: "next", playerId: f.hostId });
  check("faking solo next goes to results", f.phase === "results" && f.players.length === 1);
  // rematch with too few left unlocks the lobby for joiners
  const r = makeSession("knowme", "partner", 2);
  r.phase = "results";
  applyAction(r, { type: "leave", playerId: r.players[1].id });
  applyAction(r, { type: "rematch", playerId: r.hostId });
  check("rematch below min unlocks lobby", r.phase === "lobby" && r.locked === false);
  const joined = applyAction(r, { type: "join", playerId: "", player: newPlayer("New", "🐼") });
  check("join works after rematch unlock", joined.ok && r.players.length === 2);
  // leaving during config below min also reopens the lobby
  const c = makeSession("faking", "friends", 3);
  c.phase = "config";
  applyAction(c, { type: "leave", playerId: c.players[2].id });
  check("config leave below min reopens lobby", c.phase === "lobby" && c.locked === false);
}

// 7. timers and judging
{
  const s = makeSession("forehead", "friends", 3);
  s.device = "one";
  const holder = s.players.find((p) => p.id === s.data.holderId);
  const judge = s.players.find((p) => p.id !== s.data.holderId);
  check("holder cannot judge own card",
    !!applyAction(s, { type: "correct", playerId: holder.id }).error && s.data.correctCount === 0);
  applyAction(s, { type: "correct", playerId: judge.id });
  check("non-holder can judge on one phone", s.data.correctCount === 1);
  s.data.endsAt = Date.now() - 1;
  check("forehead correct after time rejected",
    !!applyAction(s, { type: "correct", playerId: judge.id }).error && s.data.correctCount === 1);
  check("forehead pass after time rejected",
    !!applyAction(s, { type: "passWord", playerId: judge.id }).error);
  const b = makeSession("bomb", "friends", 3);
  check("bomb public state hides explodeAt", !("explodeAt" in publicSession(b).data));
  check("bomb explode before time rejected",
    !!applyAction(b, { type: "explode", playerId: b.hostId }).error && b.data.phase === "play");
  b.data.explodeAt = Date.now() - 1;
  applyAction(b, { type: "explode", playerId: b.hostId });
  check("bomb explode when due ends round", b.data.phase === "roundEnd");
}

// 8. ties share the win
{
  const s = makeSession("caption", "friends", 4);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: "cap " + p.name });
  const optOf = (id) => s.data.options.findIndex((o) => o.id === id);
  applyAction(s, { type: "vote", playerId: s.players[0].id, value: optOf(s.players[1].id) });
  applyAction(s, { type: "vote", playerId: s.players[1].id, value: optOf(s.players[0].id) });
  applyAction(s, { type: "vote", playerId: s.players[2].id, value: optOf(s.players[1].id) });
  applyAction(s, { type: "vote", playerId: s.players[3].id, value: optOf(s.players[0].id) });
  check("caption tie both score",
    s.data.result.tied && s.data.result.winnerIds.length === 2
    && s.players[0].score === 100 && s.players[1].score === 100);
  const m = makeSession("mostlikely", "friends", 4);
  applyAction(m, { type: "vote", playerId: m.players[0].id, value: m.players[1].id });
  applyAction(m, { type: "vote", playerId: m.players[1].id, value: m.players[0].id });
  applyAction(m, { type: "vote", playerId: m.players[2].id, value: m.players[1].id });
  applyAction(m, { type: "vote", playerId: m.players[3].id, value: m.players[0].id });
  check("mostlikely tie both score",
    m.data.result.tied && m.data.result.winnerIds.length === 2
    && m.players[0].score === 75 && m.players[1].score === 75);
  const f = makeSession("faking", "friends", 5);
  for (const p of f.players) applyAction(f, { type: "ready", playerId: p.id });
  applyAction(f, { type: "toVote", playerId: f.hostId });
  const faker = f.players.find((p) => p.id === f.data.fakerId);
  const others = f.players.filter((p) => p.id !== faker.id);
  applyAction(f, { type: "vote", playerId: others[0].id, value: faker.id });
  applyAction(f, { type: "vote", playerId: others[1].id, value: faker.id });
  applyAction(f, { type: "vote", playerId: others[2].id, value: others[0].id });
  applyAction(f, { type: "vote", playerId: others[3].id, value: others[0].id });
  applyAction(f, { type: "vote", playerId: faker.id, value: others[1].id });
  check("faking tie at top means not caught",
    f.data.phase === "roundEnd" && f.data.result.tied && !f.data.result.caught && faker.score === 150);
  const t = makeSession("twotruths", "friends", 3);
  applyAction(t, { type: "statements", playerId: t.data.subjectId, value: { texts: ["a", "b", "c"], lieIndex: 1 } });
  for (const p of t.players.filter((x) => x.id !== t.data.subjectId)) {
    applyAction(t, { type: "vote", playerId: p.id, value: 1 });
  }
  check("twotruths both spotters share win",
    t.data.result.winnerIds.length === 2 && t.data.result.tied);
  const l = makeSession("lie", "friends", 4);
  for (const p of l.players) applyAction(l, { type: "submit", playerId: p.id, value: "fake " + p.name });
  const lopt = (id) => l.data.options.findIndex((o) => o.id === id);
  applyAction(l, { type: "vote", playerId: l.players[0].id, value: lopt(l.players[1].id) });
  applyAction(l, { type: "vote", playerId: l.players[1].id, value: lopt(l.players[0].id) });
  applyAction(l, { type: "vote", playerId: l.players[2].id, value: lopt(l.players[1].id) });
  applyAction(l, { type: "vote", playerId: l.players[3].id, value: lopt(l.players[0].id) });
  check("lie tie both fake authors listed",
    l.data.result.tied && l.data.result.winnerIds.length === 2
    && l.players[0].score === 100 && l.players[1].score === 100);
  check("topVoted returns all tied winners",
    topVoted({ a: "x", b: "y" }).winners.length === 2);
}

// 9. leaver votes and submissions are purged
{
  const s = makeSession("caption", "friends", 4);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: "cap " + p.name });
  const optOf = (id) => s.data.options.findIndex((o) => o.id === id);
  const leaver = s.players[1];
  applyAction(s, { type: "vote", playerId: s.players[0].id, value: optOf(leaver.id) });
  applyAction(s, { type: "vote", playerId: leaver.id, value: optOf(s.players[0].id) });
  applyAction(s, { type: "leave", playerId: leaver.id });
  check("leaver votes purged both ways",
    Object.keys(s.data.votes).length === 0 && !s.data.options.some((o) => o.id === leaver.id));
  const rest = [...s.players];
  const opt2 = (id) => s.data.options.findIndex((o) => o.id === id);
  applyAction(s, { type: "vote", playerId: rest[0].id, value: opt2(rest[1].id) });
  applyAction(s, { type: "vote", playerId: rest[1].id, value: opt2(rest[0].id) });
  applyAction(s, { type: "vote", playerId: rest[2].id, value: opt2(rest[0].id) });
  check("caption winner is among present players",
    s.data.phase === "roundEnd" && s.data.result.winnerId === rest[0].id);
}

// 10. guess packing, justone clue, bangla digits and danda
check("packed guess list rejected", !guessMatches("bus train boat rickshaw plane car", ["rickshaw"]));
check("short guess around answer still counts", guessMatches("the rickshaw one", ["rickshaw"]));
check("bangla danda stripped", guessMatches("রিকশা।", ["রিকশা"]));
check("bangla digits normalised", guessMatches("১২৩", ["123"]));
{
  const s = makeSession("justone", "friends", 4);
  const giver = s.players.find((p) => p.id !== s.data.guesserId);
  const res = applyAction(s, { type: "clue", playerId: giver.id, value: s.data.word.en });
  check("justone clue equal to word rejected", !!res.error && s.data.submissions[giver.id] === undefined);
}

// 11. host claimer can be settled by another player
{
  const s = makeSession("secret", "friends", 3);
  for (const p of s.players) applyAction(s, { type: "ready", playerId: p.id });
  applyAction(s, { type: "claim", playerId: s.hostId });
  const guest = s.players.find((p) => p.id !== s.hostId);
  applyAction(s, { type: "settle", playerId: guest.id, value: { targetId: s.hostId, counted: true } });
  const host = s.players.find((p) => p.id === s.hostId);
  check("guest can settle host claim", host.score === 100 && s.data.claims[s.hostId].status === "settled");
}

// 12. twotruths null and empty votes rejected
{
  const s = makeSession("twotruths", "friends", 3);
  applyAction(s, { type: "statements", playerId: s.data.subjectId, value: { texts: ["a", "b", "c"], lieIndex: 0 } });
  const voter = s.players.find((p) => p.id !== s.data.subjectId);
  check("twotruths null vote rejected",
    !!applyAction(s, { type: "vote", playerId: voter.id, value: null }).error
    && s.data.votes[voter.id] === undefined);
  check("twotruths empty vote rejected",
    !!applyAction(s, { type: "vote", playerId: voter.id, value: "" }).error
    && s.data.votes[voter.id] === undefined);
}

// 13. custom words: empty is an error, dedupe, no repeats
{
  check("custom words deduped", parseCustomWords("cha, Cha, , rickshaw,cha").join("|") === "cha|rickshaw");
  check("custom commas only is empty", parseCustomWords(",,,").length === 0);
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "483920" });
  applyAction(s, { type: "join", playerId: "", player: newPlayer("P1", "🐼") });
  applyAction(s, { type: "join", playerId: "", player: newPlayer("P2", "🦁") });
  applyAction(s, { type: "toConfig", playerId: host.id });
  const bad = applyAction(s, { type: "config", playerId: host.id, value: { rounds: 3, pack: "custom", customWords: ",,," } });
  check("empty custom words rejected at config", bad.error === "customWords" && s.phase === "config");
  applyAction(s, { type: "config", playerId: host.id, value: { rounds: 3, pack: "custom", customWords: "alpha, beta, alpha" } });
  const first = s.data.item.en;
  s.data.phase = "roundEnd";
  s.data.result = {};
  applyAction(s, { type: "next", playerId: host.id });
  check("custom words rotate without repeat",
    ["alpha", "beta"].includes(first) && s.data.item.en !== first);
}

// 15. config rounds clamp, name cap, blank name
check("rounds clamped to 10", cleanConfig({ rounds: 99 }).rounds === 10);
check("rounds rounded to integer", cleanConfig({ rounds: 2.6 }).rounds === 3);
check("unique name with number fits cap",
  uniqueName("x".repeat(18), [{ name: "x".repeat(18) }]).length === 18);
{
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "483920" });
  const res = applyAction(s, { type: "join", playerId: "", player: { name: "   ", avatar: "🐼" } });
  check("blank name join rejected", res.error === "name" && s.players.length === 1);
  check("non-player react ignored",
    !!applyAction(s, { type: "react", playerId: "ghost", value: "🔥" }).error);
  check("minPlayers partner is 2", minPlayers({ path: "partner", gameId: "knowme" }) === 2);
}


// counters + presence
{
  const now = 1000000000000;
  check("presence sums fresh rooms", freshPresenceCount([
    { n: 4, at: now - 10000 }, { n: 2, at: now - 99000 },
  ], now) === 6);
  check("presence ignores stale", freshPresenceCount([{ n: 8, at: now - 200000 }], now) === 0);
  check("presence ignores crazy counts", freshPresenceCount([
    { n: 999, at: now }, { n: 0, at: now }, { n: "x", at: now }, null,
  ], now) === 0);
  check("count formats en", formatCount(1234, "en") === "1,234");
  check("count formats bn digits", formatCount(1234, "bn") === "১,২৩৪");
  check("count missing is dash", formatCount(null, "en") === "—");
  const fs = await import("node:fs");
  const setup = fs.readFileSync(new URL("../SETUP_FIREBASE.md", import.meta.url), "utf8");
  check("rules cap counter step at +1", setup.includes("resource.data.get('visited', 0) + 1"));
  check("rules presence owner only", setup.includes("uid == request.auth.uid"));
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("footer star link present", app.includes("https://github.com/shehjadnoor/party-door"));
  check("stats strip on home", app.includes("statsStrip()"));
}

// v9: session restore, footer, prompt, sound, mobile css
{
  const seat = parseSavedSession(JSON.stringify({
    code: "483 920", playerId: "p1", name: "Arif", avatar: "🦊",
    isHost: true, uid: "uid-1", savedAt: 123,
  }));
  check("saved seat parses", seat && seat.code === "483920" && seat.playerId === "p1" && seat.isHost);
  check("saved seat bad code rejected", parseSavedSession('{"code":"12","playerId":"p1"}') === null);
  check("saved seat no player rejected", parseSavedSession('{"code":"483920"}') === null);
  check("saved seat garbage rejected", parseSavedSession("not json") === null);
  check("saved seat caps fields", parseSavedSession(JSON.stringify({
    code: "483920", playerId: "x".repeat(200), uid: "u".repeat(300),
  })).playerId.length === 64);

  const players = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];
  check("pending names who is left",
    pendingPlayers(players, { a: 1 }).map((x) => x.id).join("") === "bc");
  check("pending respects except",
    pendingPlayers(players, { a: 1 }, "b").map((x) => x.id).join("") === "c");
  check("pending empty map is everyone", pendingPlayers(players, null).length === 3);

  const split = pickSplit({ a: "a", b: "b" });
  check("rather split 50/50", split.aPct === 50 && split.bPct === 50);
  const split2 = pickSplit({ a: "a", b: "a", c: "b" });
  check("rather split adds to 100", split2.aPct + split2.bPct === 100 && split2.aPct === 67);
  check("rather split empty safe", pickSplit({}).aPct === 0);

  const fs = await import("node:fs");
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  check("footer has no redundant links", !app.includes("footer-links") && !app.includes('L("liveSite")'));
  check("footer star stays", app.includes("star-btn"));
  check("restore on boot", app.includes("restoreSeat();"));
  check("seat saved in localstorage", app.includes('localStorage.setItem("pd_session"'));
  check("leave clears seat", app.includes("clearSeat(code)"));
  check("leave confirm mid game", app.includes("confirmLeave") && app.includes("leaveYes"));
  check("back guard armed", app.includes("armBackGuard") && app.includes("popstate"));
  check("copy code tap", app.includes("copyCode") && app.includes("navigator.clipboard"));
  check("reconnect banner", app.includes("conn-banner") && app.includes("reconnecting"));
  check("wake lock fail soft", app.includes("navigator.wakeLock"));
  const ratherAt = app.indexOf('case "wouldrather": {\n      if (submitted');
  const promptAt = app.indexOf('L("ratherPrompt")', ratherAt);
  const optionsAt = app.indexOf('data-act="ratherPick"', ratherAt);
  check("rather prompt right above choices", ratherAt > -1 && promptAt > -1 && promptAt < optionsAt);
  check("sound cues soft types only", !/type:\s*"(square|sawtooth)"/.test(app) && app.includes('"triangle"'));
  check("sound master gain phone-audible", app.includes("audioMaster.gain.value = 0.85") && app.includes("createDynamicsCompressor"));
  check("sound gentle attack", app.includes("now + 0.018"));
  check("sound lowpass warmth", app.includes('filter.type = "lowpass"'));
  check("sound toggle gates buzz", app.includes("function buzz(pattern = 40) {\n  if (!ui.sound) return;"));
  check("auth refresh keeps uid", fs.readFileSync(new URL("../js/transport.js", import.meta.url), "utf8").includes("securetoken.googleapis.com"));
  check("csp allows token refresh", index.includes("securetoken.googleapis.com"));
  check("safe area insets", css.includes("env(safe-area-inset-bottom)") && css.includes("env(safe-area-inset-top)"));
  check("dvh viewport", css.includes("100dvh"));
  check("overscroll guarded in room", css.includes("html.in-room, body.in-room { overscroll-behavior-y: none; }"));
  check("tap targets 48", css.includes(".pill { min-height: 48px"));
  check("assets v28 in index", index.includes("?v=36"));
}

// v10: flicker guard, pull-refresh scope, update banner, restore toast
{
  const fs = await import("node:fs");
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  check("render guard skips same html", app.includes("if (html === lastHtml)"));
  check("guest poll dedupes same state", app.includes("stamp === lastGuestStamp"));
  check("entrance anim once per screen", css.includes(".no-anim .reveal") && app.includes("lastAnimKey"));
  check("pull refresh free outside room", !/^html \{[^}]*overscroll/m.test(css) && app.includes('classList.toggle("in-room", !!ui.session)'));
  check("update banner tap only", app.includes("updateNow") && app.includes("SKIP_WAITING") && sw.includes("SKIP_WAITING"));
  check("sw waits for tap", !sw.includes(".then(() => self.skipWaiting())"));
  check("sw cache purge old", sw.includes("partydoor-v36") && sw.includes("caches.delete"));
  check("update check periodic", app.includes("reg.update()") && app.includes("30 * 60 * 1000"));
  check("no forced reload on update", app.includes("if (updateTapped) location.reload()"));
  check("restore toast wording en", STRINGS.en.rejoin === "You're back — still in the room");
  check("restore toast wording bn", STRINGS.bn.rejoin === "ফিরে এসেছো — তুমি এখনো রুমেই আছো");
  check("update strings both langs", !!STRINGS.en.updateReady && !!STRINGS.bn.updateReady && !!STRINGS.en.updateBtn && !!STRINGS.bn.updateBtn);
  check("no beforeunload popup", !app.includes("beforeunload"));
  const modules = ["app", "games", "transport"].map((n) =>
    fs.readFileSync(new URL("../js/" + n + ".js", import.meta.url), "utf8")).join("\n");
  check("all module imports versioned", !/from "\.\/[a-z0-9-]+\.js"/.test(modules) && modules.includes('from "./i18n.js?v=36"'));
  check("sw precaches versioned modules", sw.includes("js/i18n.js?v=36") && sw.includes("js/transport.js?v=36"));
}


// ---- v12: systems, chat, avatars ----
{
  const { POSTER_AVATARS, PHOTO_AVATAR_MAX, buildShareText, cleanAvatar, cleanChatList, isPhotoAvatar } =
    await import("../js/logic.js");
  const { allowedDecks, computeAwards, forceAdvance } = await import("../js/games.js");
  const fs = await import("node:fs");
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = fs.readFileSync(new URL("../js/../css/styles.css", import.meta.url), "utf8");
  const index = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  check("assets v28", index.includes("?v=36") && !index.includes("?v=10"));
  check("sw cache v27", sw.includes("partydoor-v36") && sw.includes("js/app.js?v=36"));
  check("module imports v27", app.includes('from "./i18n.js?v=36"') && !app.includes("?v=10"));

  // avatars
  check("poster avatars 24+", POSTER_AVATARS.length >= 24);
  check("poster ids distinct", new Set(POSTER_AVATARS.map((a) => a.id)).size === POSTER_AVATARS.length);
  check("legacy emoji avatar still valid", cleanAvatar("🦊") === "🦊");
  check("poster avatar valid", cleanAvatar(POSTER_AVATARS[3].id) === POSTER_AVATARS[3].id);
  const photo = "data:image/jpeg;base64," + "A".repeat(4000);
  check("photo avatar valid", isPhotoAvatar(photo) && cleanAvatar(photo) === photo);
  check("oversize photo rejected", !isPhotoAvatar("data:image/jpeg;base64," + "A".repeat(PHOTO_AVATAR_MAX)));
  check("png data url rejected", !isPhotoAvatar("data:image/png;base64,AAAA"));
  check("svg avatar rejected", cleanAvatar('"><svg onload=alert(1)>') !== '"><svg onload=alert(1)>');
  check("12 photo avatars fit state budget", 12 * PHOTO_AVATAR_MAX < 200000);
  {
    const host = newPlayer("Host", photo, true);
    const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "111222" });
    applyAction(s, { type: "join", player: { name: "Evil", avatar: '"><svg onload=alert(1)>' } });
    check("join evil avatar replaced", !s.players[1].avatar.includes("<"));
    applyAction(s, { type: "join", player: { name: "Pic", avatar: photo } });
    check("join photo avatar kept", s.players[2].avatar === photo);
    const pub = publicSession(s);
    check("public keeps valid photo", pub.players[0].avatar === photo);
    s.players[1].avatar = '"><svg onload=alert(1)>';
    check("public strips crafted avatar", !publicSession(s).players[1].avatar.includes("<"));
    const bad = applyAction(s, { type: "avatar", playerId: s.players[1].id, value: "javascript:alert(1)" });
    check("avatar action validates", !!bad.error);
    const good = applyAction(s, { type: "avatar", playerId: s.players[1].id, value: "av:cat" });
    check("avatar action applies", good.ok && s.players[1].avatar === "av:cat");
  }
  check("camera capture input", app.includes('capture="user"') && app.includes('accept="image/*"'));
  check("crop zoom slider", app.includes('id="cropZoom"') && app.includes("cropToDataUrl"));
  check("photo privacy note both langs", !!STRINGS.en.photoPrivacy && !!STRINGS.bn.photoPrivacy);

  // chat
  {
    const s = makeSession("faking", "friends", 4);
    const guest = s.players[1];
    const ok = applyAction(s, { type: "chat", playerId: guest.id, value: { text: "  hello   room  " } });
    check("chat sends and trims", ok.ok && s.chat.length === 1 && s.chat[0].text === "hello room");
    check("chat name from room not client", s.chat[0].name === guest.name);
    const fast = applyAction(s, { type: "chat", playerId: guest.id, value: { text: "again" } });
    check("chat rate limited", fast.error === "slow" && s.chat.length === 1);
    s.chatAt[guest.id] = 0;
    const long = applyAction(s, { type: "chat", playerId: guest.id, value: { text: "x".repeat(500) } });
    check("chat capped 240", long.ok && s.chat[1].text.length === 240);
    s.chatAt[guest.id] = 0;
    const phrase = applyAction(s, { type: "chat", playerId: guest.id, value: { phrase: "qpNice" } });
    check("quick phrase stored as key", phrase.ok && s.chat[2].phrase === "qpNice" && s.chat[2].text === "");
    s.chatAt[guest.id] = 0;
    check("bad phrase rejected", !!applyAction(s, { type: "chat", playerId: guest.id, value: { phrase: "evil" } }).error);
    check("non-player chat rejected", !!applyAction(s, { type: "chat", playerId: "ghost", value: { text: "hi" } }).error);
    applyAction(s, { type: "chatToggle", playerId: s.hostId, value: false });
    s.chatAt[guest.id] = 0;
    check("guest blocked when chat off",
      applyAction(s, { type: "chat", playerId: guest.id, value: { text: "hi" } }).error === "chatOff");
    check("host can still chat when off",
      applyAction(s, { type: "chat", playerId: s.hostId, value: { text: "host here" } }).ok);
    check("guest cannot toggle chat",
      !!applyAction(s, { type: "chatToggle", playerId: guest.id, value: true }).error);
    for (let i = 0; i < 80; i++) {
      s.chatAt[guest.id] = 0;
      applyAction(s, { type: "chat", playerId: guest.id, value: { text: "m" + i } });
      applyAction(s, { type: "chatToggle", playerId: s.hostId, value: true });
    }
    check("chat capped at 60", s.chat.length === 60);
    const pub = publicSession(s);
    check("chat public but rate clocks private", Array.isArray(pub.chat) && !pub.chatAt && !pub.used);
    s.chat.push({ id: '"><svg>', pid: "x", name: "<b>Evil</b>", text: "<script>alert(1)</script>", at: "x" });
    const cleaned = cleanChatList(s.chat);
    check("crafted chat msg cleaned",
      cleaned.every((m) => !m.id.includes("<") && typeof m.at === "number"));
    check("chat xss escaped in ui", app.includes("esc(msg.phrase ? L(msg.phrase) : msg.text)"));
    check("chat inline card + unread badge",
      app.includes("chat-card") && app.includes("chat-badge") && css.includes(".chat-card"));
    check("no-hints reminder", app.includes("noHints") && !!STRINGS.bn.noHints);
    check("one-phone gets no chat card", app.includes('if (!s || s.device === "one") return "";'));
  }

  // reactions
  {
    const s = makeSession("caption", "friends", 3);
    const guest = s.players[1];
    check("sixth reaction works", applyAction(s, { type: "react", playerId: guest.id, value: "🎉" }).ok
      && s.reactions.length === 1);
    check("reaction rate limited",
      applyAction(s, { type: "react", playerId: guest.id, value: "🔥" }).error === "slow");
    check("bad reaction rejected",
      !!applyAction(s, { type: "react", playerId: s.hostId, value: "💩" }).error);
    check("floating reactions ui", app.includes("floatNewReactions") && css.includes(".float-react"));
  }

  // host controls
  {
    const host = newPlayer("Host", "av:arif", true);
    const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "111222" });
    applyAction(s, { type: "join", player: newPlayer("P1", "av:mim") });
    applyAction(s, { type: "lockRoom", playerId: host.id, value: true });
    check("locked room rejects join",
      applyAction(s, { type: "join", player: newPlayer("P2", "av:cat") }).error === "locked");
    applyAction(s, { type: "lockRoom", playerId: host.id, value: false });
    check("unlocked room accepts join",
      applyAction(s, { type: "join", player: newPlayer("P2", "av:cat") }).ok);
    check("guest cannot lock",
      !!applyAction(s, { type: "lockRoom", playerId: s.players[1].id, value: true }).error);
    const next = s.players[1];
    check("transfer host", applyAction(s, { type: "transferHost", playerId: host.id, value: next.id }).ok
      && s.hostId === next.id && next.host && !host.host);
    check("old host cannot transfer again",
      !!applyAction(s, { type: "transferHost", playerId: host.id, value: s.players[2].id }).error);
  }
  {
    const s = makeSession("forehead", "friends", 3);
    const before = s.data.endsAt;
    applyAction(s, { type: "pause", playerId: s.hostId, value: true });
    check("pause blocks moves",
      applyAction(s, { type: "correct", playerId: s.players.find((x) => x.id !== s.data.holderId).id }).error === "paused");
    s.pausedAt = Date.now() - 5000;
    applyAction(s, { type: "pause", playerId: s.hostId, value: false });
    check("resume shifts clock", s.data.endsAt >= before + 4900);
    check("guest cannot pause",
      !!applyAction(s, { type: "pause", playerId: s.players[1].id, value: true }).error);
    check("host skip ends round",
      applyAction(s, { type: "skip", playerId: s.hostId }).ok && s.data.phase === "roundEnd"
      && s.data.result.skipped === true);
  }
  {
    const s = makeSession("faking", "friends", 4);
    for (const p of s.players) applyAction(s, { type: "ready", playerId: p.id });
    check("discuss has a clock", s.data.phase === "discuss" && s.data.endsAt > Date.now());
    applyAction(s, { type: "skip", playerId: s.hostId });
    check("skip discuss goes to vote", s.data.phase === "vote");
    check("forceAdvance vote with no votes skips", forceAdvance(s) && s.data.result.skipped === true);
  }

  // timer config
  check("timer choices clamped",
    cleanConfig({ answerSecs: 45, discussSecs: 999, foreheadSecs: 90, bombFuse: "wild" }).answerSecs === 0
    && cleanConfig({ discussSecs: 999 }).discussSecs === 90
    && cleanConfig({ foreheadSecs: 90 }).foreheadSecs === 90
    && cleanConfig({ bombFuse: "wild" }).bombFuse === "normal");
  {
    const host = newPlayer("Host", "av:arif", true);
    const s = newSession({ path: "friends", device: "separate", gameId: "forehead", hostPlayer: host, code: "111222" });
    applyAction(s, { type: "join", player: newPlayer("P1", "av:mim") });
    applyAction(s, { type: "join", player: newPlayer("P2", "av:cat") });
    applyAction(s, { type: "toConfig", playerId: host.id });
    const preview = applyAction(s, { type: "configPreview", playerId: host.id, value: { foreheadSecs: 30, customWords: "secret" } });
    check("config preview for guests", preview.ok && s.configPreview.foreheadSecs === 30
      && !("customWords" in s.configPreview));
    applyAction(s, { type: "config", playerId: host.id, value: { rounds: 1, foreheadSecs: 30 } });
    const left = s.data.endsAt - Date.now();
    check("forehead timer applied", left > 25000 && left <= 30000);
  }
  {
    const s = makeSession("caption", "friends", 3);
    check("answer timer off by default", !s.data.endsAt);
    const host = newPlayer("Host", "av:arif", true);
    const t = newSession({ path: "friends", device: "separate", gameId: "caption", hostPlayer: host, code: "111222" });
    applyAction(t, { type: "join", player: newPlayer("P1", "av:mim") });
    applyAction(t, { type: "join", player: newPlayer("P2", "av:cat") });
    applyAction(t, { type: "toConfig", playerId: host.id });
    applyAction(t, { type: "config", playerId: host.id, value: { rounds: 1, answerSecs: 30 } });
    check("answer timer armed", t.data.endsAt > Date.now() + 25000);
    check("answer timeup early rejected",
      applyAction(t, { type: "answerTimeUp", playerId: host.id }).error === "early");
    applyAction(t, { type: "submit", playerId: t.players[0].id, value: "one" });
    applyAction(t, { type: "submit", playerId: t.players[1].id, value: "two" });
    t.data.endsAt = Date.now() - 1;
    applyAction(t, { type: "answerTimeUp", playerId: host.id });
    check("answer timeup moves to vote with locked answers", t.data.phase === "vote");
  }

  // mode separation
  {
    const friendsTd = { gameId: "truthdare", path: "friends" };
    const partnerTd = { gameId: "truthdare", path: "partner" };
    check("friends decks exclude partner decks",
      allowedDecks(friendsTd).join() === "friends,family,cousin");
    check("partner decks exclude family decks",
      allowedDecks(partnerTd).join() === "sweet,flirty,bold");
    check("bold deck forced out of friends config",
      cleanConfig({ deck: "bold" }, friendsTd).deck === "friends");
    check("family deck forced out of partner config",
      cleanConfig({ deck: "family" }, partnerTd).deck === "sweet");
    const s = makeSession("truthdare", "friends", 3);
    check("friends truthdare never deals bold", s.data.deck !== "bold" && s.data.deck !== "flirty");
    const truthOf = (deck) => new Set(CONTENT.truthDare[deck].truth.map((x) => x.en));
    const family = truthOf("family");
    check("family and bold decks disjoint",
      [...truthOf("bold")].every((x) => !family.has(x)));
    const missionFriends = new Set(CONTENT.secretMissions.friends.map((x) => x.en));
    check("secret missions paths disjoint",
      CONTENT.secretMissions.couple.every((x) => !missionFriends.has(x.en)));
    check("spice labels upfront", app.includes("spiceSafe") && app.includes("deckFamily"));
  }

  // no-repeat across rematch
  {
    const s = makeSession("caption", "friends", 3);
    const first = s.data.prompt.en;
    s.phase = "results";
    applyAction(s, { type: "rematch", playerId: s.hostId });
    applyAction(s, { type: "config", playerId: s.hostId, value: { rounds: 5 } });
    const seen = new Set([first, s.data.prompt.en]);
    for (let i = 0; i < 4; i++) {
      s.data.phase = "roundEnd"; s.data.result = {};
      applyAction(s, { type: "next", playerId: s.hostId });
      seen.add(s.data.prompt.en);
    }
    check("no repeats across rematch", seen.size === 6);
    check("chat survives rematch", Array.isArray(s.chat));
  }

  // recap awards + share text
  {
    const s = makeSession("mostlikely", "friends", 4);
    for (const p of s.players) {
      const target = p.id === s.players[1].id ? s.players[2].id : s.players[1].id;
      applyAction(s, { type: "vote", playerId: p.id, value: target });
    }
    const rows = computeAwards(s);
    check("awards title for everyone", rows.every((r) => r.titleKey && STRINGS.en[r.titleKey] && STRINGS.bn[r.titleKey]));
    check("most crowned awarded", rows.some((r) => r.awardKey === "awardMostCrowned" && r.pid === s.players[1].id));
    const text = buildShareText("en", {
      game: "Most Likely To",
      rows: rows.map((r) => ({ name: r.name, score: r.score, title: STRINGS.en[r.titleKey] })),
      url: "https://example.test/",
    });
    check("share text has winner title and url",
      text.includes(rows[0].name) && text.includes(STRINGS.en[rows[0].titleKey])
      && text.includes("https://example.test/"));
    const bnText = buildShareText("bn", { game: "X", rows: [{ name: "আরিফ", score: 10, title: "চ্যাম্পিয়ন" }], compat: 90 });
    check("share text bangla compat", bnText.includes("মিল কতটা: 90%") && bnText.includes("আরিফ"));
    check("share uses navigator.share with clipboard fallback",
      app.includes("navigator.share") && app.includes("navigator.clipboard.writeText(text)"));
  }

  // again vote + change game
  {
    const s = makeSession("caption", "friends", 3);
    s.phase = "results";
    check("again vote stored",
      applyAction(s, { type: "againVote", playerId: s.players[1].id, value: "change" }).ok
      && s.againVotes[s.players[1].id] === "change");
    check("bad again vote rejected",
      !!applyAction(s, { type: "againVote", playerId: s.players[1].id, value: "maybe" }).error);
    check("guest cannot change game",
      !!applyAction(s, { type: "changeGame", playerId: s.players[1].id, value: "lie" }).error);
    check("partner game rejected on friends path",
      applyAction(s, { type: "changeGame", playerId: s.hostId, value: "knowme" }).error === "path");
    const changed = applyAction(s, { type: "changeGame", playerId: s.hostId, value: "lie" });
    check("change game back to lobby", changed.ok && s.gameId === "lie" && s.phase === "lobby" && !s.locked);
  }
}

// v12: timer guard, help, customize, bottle, seen pools
{
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("clock guard monotonic", app.includes("clockGuard") && app.includes("left > clockGuard.shown"));
  check("clock resync after render", app.includes("function syncClocks()") && app.includes("syncClocks();") && app.includes("function afterRender()"));
  check("help button shelf+config+game", (app.match(/helpBtn\(/g) || []).length >= 3);
  check("help pauses host clock", app.includes("helpPaused") && app.includes('myAction("pause", true)'));
  const ids = [...GAMES.map((g) => g.id),
    "daily-groups", "daily-riddle", "daily-quiz", "wyr", "higher-lower", "block-yard", "snake", "merge", "memory",
    "impostor-bots", "daily-word", "custom"];
  check("help covers 16 party + 12 solo", ids.every((id) => helpFor(id)));
  check("help bn+en complete", ids.every((id) => {
    const h = HELP[id];
    return h.goal.en && h.goal.bn && h.steps.en.length >= 3 && h.steps.bn.length === h.steps.en.length
      && h.controls.en && h.scoring.bn && h.example.en && h.hint.bn;
  }));
  // customize config cleaning
  const cfg = cleanConfig({ preset: "chaos", difficulty: "chaos", scoring: "off", passLimit: 3,
    maxPlayers: 99, customPrompts: "one\ntwo\none", useCustom: "yes" });
  check("customize cleaned", cfg.preset === "chaos" && cfg.scoring === "off" && cfg.passLimit === 3
    && cfg.maxPlayers === 12 && cfg.customPrompts === "one\ntwo" && cfg.useCustom === "yes");
  check("bad customize falls back", cleanConfig({ preset: "x", passLimit: 7 }).preset === "classic"
    && cleanConfig({ passLimit: 7 }).passLimit === -1);
  // forehead timer never resets on pass/correct, pass limit works
  const s = makeSession("forehead", "friends", 3);
  const endsAt = s.data.endsAt;
  const judge = s.players.find((p) => p.id !== s.data.holderId);
  applyAction(s, { type: "passWord", playerId: judge.id });
  check("forehead pass keeps endsAt", s.data.endsAt === endsAt);
  applyAction(s, { type: "correct", playerId: judge.id });
  check("forehead correct keeps endsAt", s.data.endsAt === endsAt);
  // scoring off + chaos double
  const off = makeSession("truthdare", "friends", 3);
  off.data.config = { ...off.data.config, scoring: "off" };
  applyAction(off, { type: "spin", playerId: off.hostId });
  applyAction(off, { type: "bottleDone", playerId: off.hostId });
  applyAction(off, { type: "choose", playerId: off.data.currentId, value: "truth" });
  const cur = off.players.find((p) => p.id === off.data.currentId);
  applyAction(off, { type: "tdDone", playerId: cur.id, value: true });
  check("scoring off pays nothing", cur.score === 0);
  check("skip always free", off.data.phase === "roundEnd");
  // bottle guest cannot spin or advance
  const td2 = makeSession("truthdare", "friends", 3);
  check("guest cannot spin bottle",
    !!applyAction(td2, { type: "spin", playerId: td2.players[1].id }).error);
  applyAction(td2, { type: "spin", playerId: td2.hostId });
  check("guest cannot bottleDone",
    !!applyAction(td2, { type: "bottleDone", playerId: td2.players[1].id }).error);
  check("choose blocked while bottle spins",
    !!applyAction(td2, { type: "choose", playerId: td2.data.currentId, value: "truth" }).error);
}

// v14 mobile pro pass
{
  const rd = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const app = rd("js/app.js"), styles = rd("css/styles.css"), soloCss = rd("css/solo.css");
  const solo = rd("js/solo.js"), index = rd("index.html");
  check("assets v28", index.includes("?v=36"));
  check("chat fab lifts above footer", app.includes("positionChatFab") && app.includes("obstacles"));
  check("chat fab hidden while card in view", app.includes("fab-hidden") && app.includes("ui.chatInView = inView"));
  check("chat collapses in place", app.includes("chatCollapse") && app.includes("collapsed"));
  check("keyboard viewport var", app.includes("--vvh") && styles.includes("var(--vvh"));
  check("dpad hidden on touch", soloCss.includes("(hover: none) and (pointer: coarse)") && soloCss.includes(".solo-dpad { display: none; }"));
  check("swipe fires on move", solo.includes("pointermove") && solo.includes("setPointerCapture"));
  check("snake glide raf", solo.includes("requestAnimationFrame(frame)") && solo.includes("prevSnake"));
  check("sticky thumb actions mobile", styles.includes(".wrap .btnrow") && styles.includes("position: sticky"));
  check("pinch zoom not disabled", !index.includes("user-scalable=no") && !index.includes("maximum-scale"));
}


// wave 1: party game depth
function makeCfg(gameId, path, count, cfg = {}) {
  const host = newPlayer("Host", "🦊", true);
  const s = newSession({ path, device: "separate", gameId, hostPlayer: host, code: "483920", maxPlayers: 12 });
  for (let i = 1; i < count; i++) {
    applyAction(s, { type: "join", playerId: "", player: newPlayer("P" + i, "🐼") });
  }
  applyAction(s, { type: "toConfig", playerId: host.id });
  const res = applyAction(s, { type: "config", playerId: host.id, value: { rounds: 3, ...cfg } });
  if (res.error) throw new Error("config failed " + gameId + " " + res.error);
  return s;
}
{
  // forehead correct redraw stays in the custom deck (the leak bug)
  const s = makeCfg("forehead", "friends", 3,
    { useCustom: "yes", customPrompts: "AlphaOne\nBetaTwo\nGammaThree" });
  const judge = s.players.find((x) => x.id !== s.data.holderId);
  const seen = new Set([s.data.word.en]);
  for (let i = 0; i < 2; i++) {
    applyAction(s, { type: "correct", playerId: judge.id });
    seen.add(s.data.word.en);
  }
  check("forehead correct keeps custom deck",
    [...seen].every((w) => ["AlphaOne", "BetaTwo", "GammaThree"].includes(w)) && seen.size === 3);
}
{
  // faking depth: category, order fairness, close word, hint, 2 impostors, mr white
  let fair = true;
  for (let i = 0; i < 40; i++) {
    const s = makeCfg("faking", "friends", 6,
      { impostors: 2, closeWord: "on", mrWhite: "on", hint: "on" });
    const first = s.data.speakingOrder[0];
    if (s.data.fakerIds.includes(first) || first === s.data.mrWhiteId) fair = false;
    if (i === 0) {
      check("faking category public", !!s.data.category.en && !!publicSession(s).data.category);
      check("faking two impostors dealt", s.data.fakerIds.length === 2);
      const fakerSecret = s.data.secrets[s.data.fakerIds[0]];
      check("close word dealt to impostor", fakerSecret.close && fakerSecret.text.en !== s.data.item.en);
      check("hint dealt to impostor", !!fakerSecret.hint);
      const white = s.data.secrets[s.data.mrWhiteId];
      check("mr white has no word", white.mrWhite && white.text === null);
      const pub = publicSession(s);
      check("public hides faker ids and mr white", !pub.data.fakerIds && !pub.data.mrWhiteId);
      check("speaking order covers room", s.data.speakingOrder.length === 6);
    }
  }
  check("impostor never speaks first (40 deals)", fair);
  // mr white caught -> last guess can save him
  const s = makeCfg("faking", "friends", 5, { mrWhite: "on" });
  for (const pl of s.players) applyAction(s, { type: "ready", playerId: pl.id });
  applyAction(s, { type: "toVote", playerId: s.hostId });
  for (const pl of s.players) {
    const target = pl.id === s.data.mrWhiteId
      ? s.players.find((x) => x.id !== pl.id && x.id !== s.data.fakerId).id
      : s.data.mrWhiteId;
    applyAction(s, { type: "vote", playerId: pl.id, value: target });
  }
  check("mr white caught asks last guess", s.data.phase === "lastGuess" && s.data.guesserId === s.data.mrWhiteId);
  const white = s.players.find((x) => x.id === s.data.mrWhiteId);
  applyAction(s, { type: "lastGuess", playerId: white.id, value: s.data.item.en });
  check("mr white guess pays", s.data.phase === "roundEnd" && white.score === 150);
  check("result names mr white", s.data.result.mrWhiteId === white.id);
}
{
  // custom content for every party game, stripped from guests
  check("custom covers all 18 games", CUSTOM_GAMES.length === 18
    && GAMES.every((g) => CUSTOM_GAMES.includes(g.id)));
  const cases = [
    ["lie", "friends", 3, "MyQ? | MyA", (s) => s.data.prompt.q.en === "MyQ?" && s.data.prompt.a.en === "MyA"],
    ["emoji", "friends", 3, "🍵🚲 | cha stall", (s) => s.data.item.en === "cha stall"],
    ["justone", "friends", 3, "MyWord", (s) => s.data.word.en === "MyWord"],
    ["secret", "friends", 3, "Get {name} to wink", (s) => Object.values(s.data.secrets).every((x) => x.mission.en.includes("wink") && !x.mission.en.includes("{name}"))],
    ["whoami", "friends", 3, "MyHero | my tag", (s) => Object.values(s.data.cards).every((c) => c.en === "MyHero")],
    ["wouldrather", "partner", 2, "Cha date | Rickshaw", (s) => s.data.prompt.a.en === "Cha date" && s.data.prompt.b.en === "Rickshaw"],
    ["maybe", "partner", 2, "MyMaybeWord", (s) => s.data.item.en === "MyMaybeWord"],
    ["twotruths", "friends", 3, "My starter line", (s) => s.data.starter.en === "My starter line"],
  ];
  for (const [game, path, n, line, ok] of cases) {
    const s = makeCfg(game, path, n, { useCustom: "yes", customPrompts: line });
    check("custom deck works: " + game, ok(s));
    const pub = JSON.stringify(publicSession(s));
    check("custom prompts stripped for guests: " + game,
      !publicSession(s).data.config.customPrompts && !pub.includes("customPrompts"));
  }
  // secret custom mission text itself never travels publicly
  const sec = makeCfg("secret", "friends", 3, { useCustom: "yes", customPrompts: "TopSecretMissionXYZ" });
  check("custom mission hidden from guests", !JSON.stringify(publicSession(sec)).includes("TopSecretMissionXYZ"));
}
{
  // partner depth
  const deep = makeCfg("deeptalk", "partner", 2, { deepDeck: "ladder", rounds: 4 });
  check("deep ladder starts light", deep.data.level === "light");
  const deepUs = makeCfg("deeptalk", "partner", 2, { deepDeck: "us" });
  check("deep about-us deck", CONTENT.deepTalkDecks.us.some((x) => x.en === deepUs.data.prompt.en));
  const know = makeCfg("knowme", "partner", 2, { knowStage: "new" });
  check("knowme new stage deck", CONTENT.knowMeDecks.new.some((x) => x.en === know.data.prompt.en));
  const maybe = makeCfg("maybe", "partner", 2, { maybeDiff: "on", maybeSeries: "on" });
  check("maybe best of 7 rounds", maybe.totalRounds === 7);
  check("maybe diff words differ", maybe.data.truth === "diff" && maybe.data.item.en !== maybe.data.itemB.en);
  const [a, b] = maybe.players;
  check("maybe diff secrets differ",
    maybe.data.secrets[a.id].text.en !== maybe.data.secrets[b.id].text.en);
  for (const pl of maybe.players) applyAction(maybe, { type: "ready", playerId: pl.id });
  applyAction(maybe, { type: "toVote", playerId: maybe.hostId });
  for (const pl of maybe.players) applyAction(maybe, { type: "call", playerId: pl.id, value: "faking" });
  check("maybe diff call scores + series win",
    maybe.data.phase === "roundEnd" && a.score === 100 && maybe.maybeWins[a.id] === 1);
  check("maybe diff result hides nothing needed", maybe.data.result.wordB.en === maybe.data.itemB.en);
}
{
  // two truths: starter, bet, story reveal
  const s = makeCfg("twotruths", "friends", 4, { storyReveal: "on" });
  check("twotruths starter dealt", !!s.data.starter.en);
  const subject = s.players.find((x) => x.id === s.data.subjectId);
  applyAction(s, { type: "statements", playerId: subject.id, value: { texts: ["one", "two", "three"], lieIndex: 1 } });
  const voters = s.players.filter((x) => x.id !== subject.id);
  applyAction(s, { type: "vote", playerId: voters[0].id, value: { idx: 1, bet: 50 } });
  applyAction(s, { type: "vote", playerId: voters[1].id, value: { idx: 0, bet: 25 } });
  applyAction(s, { type: "vote", playerId: voters[2].id, value: 1 });
  check("story phase before reveal", s.data.phase === "story");
  check("story phase hides result publicly", !publicSession(s).data.result);
  applyAction(s, { type: "story", playerId: subject.id, value: "never happened" });
  check("bet win pays bonus", voters[0].score === 150);
  check("bet loss costs", voters[1].score === -25);
  check("story in result", s.data.result.story === "never happened");
}
{
  // per-game depth
  const td = makeCfg("truthdare", "friends", 3,
    { useCustom: "yes", customPrompts: "Tell {name} a secret", tdHere: "on" });
  applyAction(td, { type: "spin", playerId: td.hostId });
  applyAction(td, { type: "bottleDone", playerId: td.hostId });
  applyAction(td, { type: "choose", playerId: td.data.currentId, value: "truth" });
  check("td {name} substituted", !td.data.card.en.includes("{name}") && td.data.card.en.startsWith("Tell "));
  const lie = makeCfg("lie", "friends", 3, { lieDeck: "aboutUs" });
  check("lie about-us deck", CONTENT.lieAboutUs.some((x) => x.q.en === lie.data.prompt.q.en));
  const cap = makeCfg("caption", "friends", 4, { captionAudience: "on" });
  for (const pl of cap.players) applyAction(cap, { type: "submit", playerId: pl.id, value: "cap " + pl.name });
  const ownIdx = cap.data.options.findIndex((o) => o.id === cap.players[1].id);
  applyAction(cap, { type: "crownVote", playerId: cap.players[0].id, value: ownIdx });
  const hideIdx = cap.data.options.findIndex((o) => o.id === cap.players[2].id);
  applyAction(cap, { type: "hideCaption", playerId: cap.hostId, value: hideIdx });
  check("host hides caption", cap.data.options[hideIdx].hidden === true);
  check("hidden caption text stripped publicly",
    publicSession(cap).data.options[hideIdx].text.en === ""
    && publicSession(cap).data.options[hideIdx].text.bn === "");
  check("vote for hidden rejected",
    !!applyAction(cap, { type: "vote", playerId: cap.players[3].id, value: hideIdx }).error);
  for (const pl of cap.players) {
    const idx = cap.data.options.findIndex((o) => o.id !== pl.id && !o.hidden);
    applyAction(cap, { type: "vote", playerId: pl.id, value: idx });
    if (pl.id !== cap.players[0].id) {
      const crownIdx = cap.data.options.findIndex((o) =>
        o.id === (pl.id === cap.players[1].id ? cap.players[0].id : cap.players[1].id));
      applyAction(cap, { type: "crownVote", playerId: pl.id, value: crownIdx });
    }
  }
  check("audience crown pays", cap.players[1].score >= 50 && cap.data.result.crownIds.includes(cap.players[1].id));
  const most = makeCfg("mostlikely", "friends", 3, { countdown: "on" });
  check("mostlikely countdown phase", most.data.phase === "countdown");
  check("countdown early done rejected",
    !!applyAction(most, { type: "countdownDone", playerId: most.hostId }).error);
  most.data.endsAt = Date.now() - 1;
  applyAction(most, { type: "countdownDone", playerId: most.hostId });
  check("countdown opens vote", most.data.phase === "vote");
  const wyr = makeCfg("wouldrather", "partner", 2, { deck: "bdLife", wyrPredict: "on", wyrDefend: "on" });
  check("wyr bd life deck", CONTENT.wouldRatherBd.some((x) => x.a.en === wyr.data.prompt.a.en));
  const [wa, wb] = wyr.players;
  applyAction(wyr, { type: "pick", playerId: wa.id, value: { pick: "a", predict: "b" } });
  applyAction(wyr, { type: "pick", playerId: wb.id, value: { pick: "b", predict: "a" } });
  check("wyr defend phase", wyr.data.phase === "defend");
  check("wyr defend hides result publicly", !publicSession(wyr).data.result);
  applyAction(wyr, { type: "defendDone", playerId: wyr.hostId });
  check("wyr predict no points, history kept", wa.score === 0 && wb.score === 0 && wyr.wyrHistory.length === 1 && wyr.data.result.predictRight[wa.id] && wyr.data.result.predictRight[wb.id]);
  const em = makeCfg("emoji", "friends", 3, { emojiCat: "food" });
  check("emoji food category", CONTENT.emojiDecks.food.some((x) => x.en === em.data.item.en));
  check("justone near dupes cancel", cluesNear("cats", "cat") && cluesNear("hot", "hotter")
    && survivingClues([{ id: "1", text: "running" }, { id: "2", text: "run" }, { id: "3", text: "sweet" }]).length === 1);
  const just = makeCfg("justone", "friends", 4, { justTarget: 3 });
  const givers = just.players.filter((x) => x.id !== just.data.guesserId);
  ["alpha", "bravo", "charlie"].forEach((w, i) =>
    applyAction(just, { type: "clue", playerId: givers[i].id, value: w }));
  applyAction(just, { type: "guess", playerId: just.data.guesserId, value: just.data.word.en });
  check("justone team score counts", just.justScore === 1 && just.data.result.teamTarget === 3);
  const sec = makeCfg("secret", "friends", 4, { secretSplit: "on", secretReveal: "on" });
  const whens = Object.values(sec.data.secrets).map((x) => x.when);
  check("secret now/later split", whens.includes("now") && whens.includes("later"));
  for (const pl of sec.players) applyAction(sec, { type: "ready", playerId: pl.id });
  applyAction(sec, { type: "endMissions", playerId: sec.hostId });
  check("secret reveal countdown", sec.data.phase === "revealCountdown");
  check("reveal countdown hides missions", !JSON.stringify(publicSession(sec)).includes("pendingResult"));
  sec.data.endsAt = Date.now() - 1;
  applyAction(sec, { type: "revealDone", playerId: sec.hostId });
  check("secret reveal lands", sec.data.phase === "roundEnd" && !!sec.data.result.missions);
  const bomb = makeCfg("bomb", "friends", 3, { bombMode: "hearts" });
  const holder = bomb.data.holderId;
  bomb.data.explodeAt = Date.now() - 1;
  applyAction(bomb, { type: "explode", playerId: bomb.hostId });
  check("bomb hearts lose one and continue",
    bomb.data.phase === "play" && bomb.bombHearts[holder] === 2);
  const teams = makeCfg("bomb", "friends", 4, { bombMode: "teams" });
  check("bomb teams assigned", Object.values(teams.data.teams).filter((t) => t === "a").length === 2);
  teams.data.explodeAt = Date.now() - 1;
  applyAction(teams, { type: "explode", playerId: teams.hostId });
  check("bomb teams loser team named", !!teams.data.result.loserTeam);
}
{
  // timers, deck info, host tools mid-game
  const em = makeCfg("emoji", "friends", 3, { answerSecs: 30 });
  check("emoji timer armed", em.data.endsAt > Date.now());
  const who = makeCfg("whoami", "friends", 3, { answerSecs: 60 });
  check("whoami timer armed", who.data.endsAt > Date.now());
  const info = deckInfo({ gameId: "faking", path: "friends", used: {} }, { pack: "bd" });
  check("deck info size", info.size === CONTENT.faking.bd.length && info.remaining === info.size);
  const s = makeCfg("caption", "friends", 4, {});
  const guest = s.players[1];
  check("host locks mid-game", applyAction(s, { type: "lockRoom", playerId: s.hostId, value: true }).ok && s.joinLock);
  check("host transfers mid-game",
    applyAction(s, { type: "transferHost", playerId: s.hostId, value: guest.id }).ok && s.hostId === guest.id);
  check("new host kicks mid-game",
    applyAction(s, { type: "kick", playerId: guest.id, value: s.players[2].id }).ok && s.players.length === 3);
  const pair = makeCfg("knowme", "partner", 2, {});
  check("partner kick blocked mid-round",
    !!applyAction(pair, { type: "kick", playerId: pair.hostId, value: pair.players[1].id }).error);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("forehead tilt wired", app.includes("deviceorientation") && app.includes("requestPermission"));
  check("whoami chips wired", app.includes("chipAsk"));
  check("custom prompts all games in ui", app.includes("CUSTOM_GAMES"));
}


{
  // mobile sound: unlock in gesture, resume, test button, cue map
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("audio unlock on gestures", app.includes("unlockAudio")
    && app.includes('"touchend"') && app.includes("createBuffer(1, 1, 22050)"));
  check("audio resume on visibility", app.includes("visibilitychange")
    && app.includes("audioCtx.resume") && app.includes('"interrupted"'));
  check("no sound check anywhere in app", !app.includes("sound"+"Test") && !app.includes("sound-"+"check"));
  check("cue map meaningful only", ["correct", "wrong", "count", "land", "daily"]
    .every((n) => app.includes(n + "()")));
  check("countdown last-3 cue", app.includes("lastCountCue") && app.includes('cue("count")'));
  check("toggle gates vibration", app.includes("function buzz(pattern = 40) {\n  if (!ui.sound) return;"));
}


{
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  check("360 header fits sound test", css.includes(".topbar .pill { flex: 0 0 auto")
    && css.includes(".brand .wordmark { font-size: 16px; }"));
  check("scoreboard host buttons wrap", css.includes(".player-row { flex-wrap: wrap; }"));
  check("chips are tap sized", css.includes(".locked-list button.tag { min-height: 44px"));
}


{
  // wave 3: pack cleaning, caps, xss shape
  check("pack games mirror custom games",
    JSON.stringify(PACK_GAMES) === JSON.stringify(CUSTOM_GAMES));
  const pack = cleanPack({ gameId: "caption", title: "x".repeat(80),
    items: ["<script>alert(1)</script>", "  spaced   out ", "", "dup", "dup"] });
  check("pack items cleaned and deduped",
    pack.items.length === 3 && pack.items[1] === "spaced out" && pack.title.length === 40);
  check("pack markup stays inert text",
    escapeHtml(pack.items[0]).includes("&lt;script&gt;"));
  check("pack item cap", cleanPack({ gameId: "lie",
    items: Array.from({ length: 60 }, (_, i) => "q" + i) }).items.length === 40);
  check("pack char cap", cleanPack({ gameId: "lie",
    items: ["y".repeat(300)] }).items[0].length === 140);
  check("pack bad game rejected", cleanPack({ gameId: "nope", items: ["a"] }) === null);
  check("pack empty rejected", cleanPack({ gameId: "lie", items: [] }) === null);
  check("pack oversize json rejected",
    cleanPack(JSON.stringify({ gameId: "lie", items: ["z".repeat(7000)] })) === null);
  check("pack control chars stripped",
    cleanPack({ gameId: "lie", items: ["a\u0001b"] }).items[0] === "a b");
}
{
  // wave 3: pair day, streak, commitment, doc cleaning
  check("day key shape", /^\d{4}-\d{2}-\d{2}$/.test(dayKey(new Date(2026, 11, 22))));
  check("prev day across month", prevDayKey("2026-03-01") === "2026-02-28");
  check("pair streak grows", pairStreakNext(3, "2026-12-21", "2026-12-22") === 4);
  check("pair streak restarts after miss", pairStreakNext(3, "2026-12-19", "2026-12-22") === 1);
  check("pair streak same day no-op", pairStreakNext(3, "2026-12-22", "2026-12-22") === 3);
  check("pair question deterministic",
    pairQuestionIndex("2026-12-22", 90) === pairQuestionIndex("2026-12-22", 90));
  const hash = await pairCommitment("2026-12-22", "cha", "coffee", "salt123");
  check("reveal verifies against lock",
    await verifyReveal("2026-12-22", { answer: "cha", guess: "coffee", salt: "salt123" }, hash));
  check("changed answer fails lock",
    !(await verifyReveal("2026-12-22", { answer: "biryani", guess: "coffee", salt: "salt123" }, hash)));
  const doc = cleanPairDoc({ aUid: "u1", bUid: "", aName: "<b>A</b>", bName: "",
    day: "2026-12-22", qid: 3, aDone: true, bDone: false, aHash: hash, bHash: "",
    aReveal: "", bReveal: "", streak: 2, lastDay: "2026-12-21",
    createdAt: 1, updatedAt: 2, expiresAt: 9999999999999, evil: "<script>" });
  check("pair doc rebuilt from known fields",
    doc && !("evil" in doc) && doc.aDone === true && doc.streak === 2);
  check("pair doc bad day rejected", cleanPairDoc({ day: "tomorrow" }) === null);
  check("reveal cleaned", cleanReveal(JSON.stringify(
    { answer: " cha ", guess: "coffee", salt: "s1!" })).answer === "cha");
  check("empty reveal rejected", cleanReveal("") === null);
}
{
  // wave 3: demo transport pair + pack round trip
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const demo = new DemoTransport();
  const pairDoc = { aUid: "demo-a", bUid: "", aName: "A", bName: "",
    day: dayKey(), qid: 1, aDone: false, bDone: false, aHash: "", bHash: "",
    aReveal: "", bReveal: "", streak: 0, lastDay: "",
    createdAt: Date.now(), updatedAt: Date.now(), expiresAt: Date.now() + 100000 };
  check("demo pair create", (await demo.pairCreate("111222", pairDoc)).ok);
  check("demo pair collision refused", !(await demo.pairCreate("111222", pairDoc)).ok);
  check("demo pair join", (await demo.pairUpdate("111222",
    { bUid: "demo-b", bName: "B" })).ok);
  check("demo pair second joiner refused", !(await demo.pairUpdate("111222",
    { bUid: "demo-c", bName: "C" })).ok);
  await demo.pairPrivatePut("111222", "a", JSON.stringify({ answer: "cha" }));
  const priv = await demo.pairPrivateGet("111222", "a");
  check("demo private answer round trip",
    priv.ok && JSON.parse(priv.doc.answerJson).answer === "cha");
  check("demo private not in public doc",
    !(await demo.pairGet("111222")).doc.aReveal);
  check("demo pack create and load",
    (await demo.packCreate("333444", { packJson: "{}", gameId: "lie",
      ownerUid: "demo", createdAt: Date.now(), expiresAt: Date.now() + 1000 })).ok
    && (await demo.packGet("333444")).ok);
  check("demo pack collision refused",
    !(await demo.packCreate("333444", { packJson: "{}" })).ok);
  delete globalThis.localStorage;
}
{
  // wave 3: comeback target and engine
  const mk = (scores) => scores.map((score, i) => ({ id: "p" + i, name: "P" + i, score }));
  check("comeback picks lone last", comebackTarget(mk([300, 100, 200])).id === "p1");
  check("comeback tie at bottom means nobody", comebackTarget(mk([300, 100, 100])) === null);
  check("comeback all tied means nobody", comebackTarget(mk([100, 100, 100])) === null);
  check("comeback needs 3 players", comebackTarget(mk([300, 100])) === null);
  check("comeback defaults on", cleanConfig({}).comeback === "on");
  check("comeback explicit off", cleanConfig({ comeback: "off" }).comeback === "off");
  // final round double points, announced in feed
  const s = makeCfg("emoji", "friends", 3, { rounds: 2 });
  applyAction(s, { type: "guess", playerId: s.players[2].id, value: s.data.item.en });
  s.players[0].score = 300; s.players[1].score = 100; s.players[2].score = 200;
  applyAction(s, { type: "next", playerId: s.hostId });
  check("comeback announced for final round",
    s.round === 2 && s.data.comeback && s.data.comeback.pid === s.players[1].id
    && s.feed.some((f) => f.en.includes("comeback")));
  // trailing player guesses right: 100 base, doubled to 200
  applyAction(s, { type: "guess", playerId: s.players[1].id, value: s.data.item.en });
  check("comeback doubles final round points", s.players[1].score === 300);
  check("comeback earned tracked", s.data.comeback.earned === 100);
  const off = makeCfg("emoji", "friends", 3, { rounds: 2, comeback: "off" });
  applyAction(off, { type: "guess", playerId: off.players[2].id, value: off.data.item.en });
  off.players[0].score = 300; off.players[1].score = 100; off.players[2].score = 200;
  applyAction(off, { type: "next", playerId: off.hostId });
  check("comeback off means no boost", !off.data.comeback);
  const one = makeCfg("emoji", "friends", 3, { rounds: 1 });
  check("comeback never in a one-round game", !one.data.comeback);
  const tied = makeCfg("emoji", "friends", 3, { rounds: 2 });
  applyAction(tied, { type: "guess", playerId: tied.players[2].id, value: tied.data.item.en });
  tied.players.forEach((pl) => { pl.score = 100; });
  applyAction(tied, { type: "next", playerId: tied.hostId });
  check("comeback tied scores no boost", !tied.data.comeback);
}
{
  // wave 3 wiring: ui, help, rules
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("pair ui wired", app.includes("renderPair") && app.includes("pairCard()")
    && app.includes('data-act="pairLock"') && app.includes("refreshPair"));
  check("pack ui wired", app.includes("sharePack") && app.includes("loadPack")
    && app.includes("pd_pending_pack"));
  check("comeback ui wired", app.includes("comebackBanner")
    && app.includes('seg("comeback"'));
  check("pair help exists", !!helpFor("pair") && !!helpFor("pack"));
  check("comeback in help", helpFor("faking").extra.en.includes("Comeback"));
  const setup = readFileSync(new URL("../SETUP_FIREBASE.md", import.meta.url), "utf8");
  check("rules cover wyr pairs packs",
    setup.includes("match /wyr/{itemId}")
    && setup.includes("match /pairs/{code}")
    && setup.includes("match /packs/{code}")
    && setup.includes("match /private/{uid}"));
  check("rules pair slots locked",
    setup.includes("resource.data.aDone == false")
    && setup.includes("resource.data.bDone == true"));
}

{
  // v15 home placement/cue cleanup, v17 no sound check
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const solo = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  const header = app.slice(app.indexOf("function header()"), app.indexOf("function footer()"));
  check("no sound test in header", !header.includes("sound"+"Test"));
  check("no sound check in help modal", !app.slice(app.indexOf("function helpModal()"), app.indexOf("function shell(")).includes("sound"));
  check("no tap/pop cues anywhere", !app.includes('cue("tap")') && !app.includes('cue("pop")')
    && !solo.includes('cue("tap")') && !solo.includes('cue("pop")'));
  check("help open is silent", !app.slice(app.indexOf("helpOpen(el)"), app.indexOf("helpClose()")).includes("cue("));
  check("pair card partner-only on home", app.includes('path === "partner" ? pairCard() : ""'));
  check("no pack card on home", !app.includes("packHomeCard") && !app.includes("packLoadHome"));
  check("pack load lives in setup", app.includes('data-act="packLoadConfig"'));
  check("comeback hint one line", STRINGS.en.comebackHint === "Last place gets double points in the final round."
    && STRINGS.bn.comebackHint.length < 60);
  check("chat note dark on marigold in modal", css.includes(".modal .chat-note")
    && css.includes("color: var(--ink)"));
}

{
  // v17: dead blip, one-phone chat, backdrop clicks
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  check("no undefined blip calls", !app.includes("blip("));
  check("one-phone has no chat layer", app.includes('if (!s || s.device === "one") return "";'));
  check("no chat overlay backdrop", !css.includes(".chat-back") && !app.includes("chat-back"));
  check("tap pending feedback", app.includes("tap-pending") && css.includes(".tap-pending"));
}

{
  // v18: chat inline in side column, scroll restore
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  check("chat card in side column", app.includes("chatCard(session)") && app.includes('class="side-col"'));
  check("no floating chat panel", !app.includes("chat-panel") && !css.includes(".chat-panel"));
  check("chat scroll captured before rebuild", app.includes("captureChatScroll()") && app.includes("restoreChatScroll()"));
  check("reopen lands latest or divider", app.includes("chatJustOpened") && app.includes("chatDivider"));
  check("new messages pill", app.includes("chatJumpNew") && css.includes(".chat-new-pill"));
  check("history anchor by message id", app.includes("data-mid") && app.includes("firstOffset"));
  check("grouped bubbles", app.includes("grouped") && css.includes(".chat-msg.grouped"));
  check("desktop chat sticks in side rail", css.includes(".side-col .chat-card { position: sticky;"));
  check("mobile chat full width below feed", css.includes("height: min(46dvh, 460px)"));
  check("assets v28", readFileSync(new URL("../index.html", import.meta.url), "utf8").includes("?v=36"));
}

{
  // v18 audit wave 1: deadlines, public state, vote anonymity
  const { forceAdvance } = await import("../js/games.js");

  // H1: discuss clock expiring opens the vote, never skips it
  const f = makeSession("faking", "friends", 4);
  for (const p of f.players) applyAction(f, { type: "ready", playerId: p.id });
  f.data.endsAt = Date.now() - 1000;
  applyAction(f, { type: "answerTimeUp", playerId: f.hostId });
  check("discuss expiry opens vote with no stale clock",
    f.data.phase === "vote" && f.data.endsAt === undefined);
  check("second timer tick cannot skip the vote",
    !!applyAction(f, { type: "answerTimeUp", playerId: f.hostId }).error
    && f.data.phase === "vote");

  // M1: maybe call phase inherits no discuss clock, either path
  const m = makeSession("maybe", "partner", 2);
  for (const p of m.players) applyAction(m, { type: "ready", playerId: p.id });
  m.data.endsAt = Date.now() - 1000;
  applyAction(m, { type: "answerTimeUp", playerId: m.hostId });
  check("maybe discuss expiry opens call with no clock",
    m.data.phase === "call" && m.data.endsAt === undefined);
  const m2 = makeSession("maybe", "partner", 2);
  for (const p of m2.players) applyAction(m2, { type: "ready", playerId: p.id });
  applyAction(m2, { type: "toVote", playerId: m2.hostId });
  check("maybe toVote drops the discuss clock",
    m2.data.phase === "call" && m2.data.endsAt === undefined);

  // typed clues -> vote/call drops any stale clock too
  const fc = makeCfg("faking", "friends", 3, { clueMode: "type" });
  for (const p of fc.players) applyAction(fc, { type: "ready", playerId: p.id });
  fc.data.endsAt = Date.now() - 1000;
  for (const p of fc.players) applyAction(fc, { type: "clue", playerId: p.id, value: "clue" });
  check("faking clues to vote drops stale clock",
    fc.data.phase === "vote" && fc.data.endsAt === undefined);
  const mc = makeCfg("maybe", "partner", 2, { clueMode: "type" });
  for (const p of mc.players) applyAction(mc, { type: "ready", playerId: p.id });
  mc.data.endsAt = Date.now() - 1000;
  for (const p of mc.players) applyAction(mc, { type: "clue", playerId: p.id, value: "clue" });
  check("maybe clues to call drops stale clock",
    mc.data.phase === "call" && mc.data.endsAt === undefined);

  // M2 engine side: intentional answer clocks arm fresh in
  // their own phase, round end and last guess keep none
  const sec = makeCfg("secret", "friends", 3, { answerSecs: 30 });
  for (const p of sec.players) applyAction(sec, { type: "ready", playerId: p.id });
  check("secret play arms a fresh answer clock",
    sec.data.phase === "play" && sec.data.endsAt > Date.now() + 20000);
  const who = makeCfg("whoami", "friends", 3, { answerSecs: 30 });
  check("whoami play arms a fresh answer clock",
    who.data.phase === "play" && who.data.endsAt > Date.now() + 20000);
  const ml = makeCfg("mostlikely", "friends", 3, { countdown: "on", answerSecs: 30 });
  ml.device = "one";
  ml.data.endsAt = Date.now() - 1000;
  applyAction(ml, { type: "countdownDone", playerId: ml.hostId });
  check("hostPick gets a fresh clock, not the countdown one",
    ml.data.phase === "hostPick" && ml.data.endsAt > Date.now() + 20000);
  const capT = makeCfg("caption", "friends", 3, { answerSecs: 30 });
  capT.data.endsAt = Date.now() - 1000;
  for (const p of capT.players) applyAction(capT, { type: "submit", playerId: p.id, value: "cap " + p.name });
  check("caption vote re-arms instead of inheriting input clock",
    capT.data.phase === "vote" && capT.data.endsAt > Date.now() + 20000);
  const em = makeCfg("emoji", "friends", 3, { answerSecs: 30 });
  applyAction(em, { type: "guess", playerId: em.players[0].id, value: em.data.item.en });
  check("round end leaves no live clock",
    em.data.phase === "roundEnd" && em.data.endsAt === undefined);
  const lg = makeSession("faking", "friends", 4);
  for (const p of lg.players) applyAction(lg, { type: "ready", playerId: p.id });
  applyAction(lg, { type: "toVote", playerId: lg.hostId });
  lg.data.endsAt = Date.now() + 60000;
  for (const p of lg.players) {
    const target = p.id === lg.data.fakerId
      ? lg.players.find((x) => x.id !== p.id).id : lg.data.fakerId;
    applyAction(lg, { type: "vote", playerId: p.id, value: target });
  }
  check("last guess inherits no vote clock",
    lg.data.phase === "lastGuess" && lg.data.endsAt === undefined);
  check("forceAdvance discuss drops clock",
    (() => { const s2 = makeSession("faking", "friends", 3);
      for (const p of s2.players) applyAction(s2, { type: "ready", playerId: p.id });
      return forceAdvance(s2) && s2.data.phase === "vote" && s2.data.endsAt === undefined; })());

  // H2: just one guesser is public, faking guesser is not
  const j = makeSession("justone", "friends", 4);
  check("public state keeps justone guesser",
    publicSession(j).data.guesserId === j.data.guesserId);
  const fk = makeSession("faking", "friends", 3);
  fk.data.guesserId = fk.players[1].id;
  check("public state hides faking guesser",
    publicSession(fk).data.guesserId === undefined);
  const jOthers = j.players.filter((p) => p.id !== j.data.guesserId);
  for (const p of jOthers) applyAction(j, { type: "clue", playerId: p.id, value: "clue" + p.name });
  check("guest guesser can guess from public state",
    !applyAction(j, { type: "guess", playerId: publicSession(j).data.guesserId, value: j.data.word.en }).error
    && j.data.phase === "roundEnd");

  // M7: caption/lie votes take an index, never an author id
  const cap = makeCfg("caption", "friends", 3, { captionAudience: "on" });
  for (const p of cap.players) applyAction(cap, { type: "submit", playerId: p.id, value: "cap " + p.name });
  const authorId = cap.data.options.find((o) => o.id !== cap.players[0].id).id;
  check("caption vote by author id rejected",
    !!applyAction(cap, { type: "vote", playerId: cap.players[0].id, value: authorId }).error
    && cap.data.votes[cap.players[0].id] === undefined);
  check("crown vote by author id rejected",
    !!applyAction(cap, { type: "crownVote", playerId: cap.players[0].id, value: authorId }).error);
  check("caption vote null and boolean rejected",
    !!applyAction(cap, { type: "vote", playerId: cap.players[0].id, value: null }).error
    && !!applyAction(cap, { type: "vote", playerId: cap.players[0].id, value: true }).error);
  const capIdx = cap.data.options.findIndex((o) => o.id !== cap.players[0].id);
  check("caption vote by index string still works",
    !applyAction(cap, { type: "vote", playerId: cap.players[0].id, value: String(capIdx) }).error);
  const lie = makeSession("lie", "friends", 3);
  for (const p of lie.players) applyAction(lie, { type: "submit", playerId: p.id, value: "fake " + p.name });
  check("lie vote by author id rejected",
    !!applyAction(lie, { type: "vote", playerId: lie.players[0].id, value: authorId }).error
    && lie.data.votes[lie.players[0].id] === undefined);

  // M8: public options all one shape, no author or real flag
  const liePub = publicSession(lie).data.options;
  check("lie public options uniform shape",
    liePub.length === 4 && liePub.every((o) => o.text && typeof o.text === "object"
      && typeof o.text.en === "string" && typeof o.text.bn === "string"
      && !("id" in o) && !("real" in o) && !("name" in o)));
  const capPub = publicSession(cap).data.options;
  check("caption public options uniform shape",
    capPub.every((o) => o.text && typeof o.text.en === "string" && !("id" in o)));

  // L1: unread survives the seen message falling off the cap
  const chat = [
    { id: "c1", pid: "a" }, { id: "c2", pid: "me" },
    { id: "c3", pid: "b" }, { id: "c4", pid: "b" },
  ];
  check("chat unread after seen message",
    chatUnread(chat, "c1", "me").count === 2 && chatUnread(chat, "c1", "me").firstId === "c3");
  check("chat unread when seen fell off the cap",
    chatUnread(chat, "gone", "me").count === 3 && chatUnread(chat, "gone", "me").firstId === "c1");
  check("chat unread with nothing seen yet",
    chatUnread(chat, "", "me").count === 3);
  check("chat unread empty and all mine",
    chatUnread([], "c1", "me").count === 0
    && chatUnread([{ id: "x", pid: "me" }], "gone", "me").count === 0);
}

{
  // v18 audit wave 1: transport failure handling, fake fetch
  const realFetch = globalThis.fetch;
  const realError = console.error;
  console.error = () => {};
  const mkTransport = () => {
    const t = new FirebaseTransport({ projectId: "demo", apiKey: "x" });
    t.auth = async () => {};
    t.uid = "host-uid";
    t.code = "123456";
    t.retryDelayMs = 0;
    return t;
  };
  const roomSession = () => ({
    code: "123456", hostId: "p1", hostUid: "host-uid", gameId: "secret",
    phase: "play", round: 1, totalRounds: 3, expiresAt: Date.now() + 3600000,
    players: [
      { id: "p1", uid: "host-uid", name: "Host", avatar: "av:arif", score: 0 },
      { id: "p2", uid: "guest-uid", name: "Guest", avatar: "av:mim", score: 0 },
    ],
    chat: [], reactions: [],
    data: { phase: "secret", secrets: { p1: { mission: "a" }, p2: { mission: "b" } } },
  });
  try {
    // M4: private write failure retries, then surfaces, and
    // the stamp stays stale so retryPending really rewrites
    let privateOk = false;
    const urls = [];
    globalThis.fetch = async (url) => {
      urls.push(String(url));
      const ok = !String(url).includes("/private/") || privateOk;
      return { ok, status: ok ? 200 : 500, json: async () => ({}) };
    };
    const t = mkTransport();
    const errors = [];
    const statuses = [];
    t.onError = (e) => errors.push(e);
    t.onStatus = (v) => statuses.push(v);
    const failed = await t.publish(roomSession());
    check("failed private write surfaces and skips room write",
      failed.ok === false && failed.kind === "private"
      && !urls.some((u) => u.endsWith("/rooms/123456"))
      && errors.length === 1 && errors[0].kind === "private"
      && t.syncFailed === true && statuses.includes(false)
      && t.lastSecrets === "" && !!t.pendingSession);
    privateOk = true;
    const retried = await t.retryPending();
    check("retryPending rewrites secrets then room",
      retried.ok === true && t.syncFailed === false
      && t.pendingSession === null && t.lastSecrets !== ""
      && urls.some((u) => u.endsWith("/rooms/123456")));
    const privateCalls = urls.filter((u) => u.includes("/private/")).length;
    await t.publish(roomSession());
    check("unchanged secrets are not rewritten",
      urls.filter((u) => u.includes("/private/")).length === privateCalls);

    // one transient private failure heals inside publish
    let privateTries = 0;
    globalThis.fetch = async (url) => {
      if (String(url).includes("/private/")) {
        privateTries += 1;
        if (privateTries === 1) return { ok: false, status: 503, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const t2 = mkTransport();
    check("transient private failure retries inside publish",
      (await t2.publish(roomSession())).ok === true && privateTries >= 3);

    // publishes land in call order even when the first is slow
    const order = [];
    let roomWrites = 0;
    globalThis.fetch = async (url, opts) => {
      if (String(url).endsWith("/rooms/123456")) {
        roomWrites += 1;
        if (roomWrites === 1) await new Promise((r) => setTimeout(r, 40));
        const body = JSON.parse(opts.body);
        order.push(JSON.parse(body.fields.stateJson.stringValue).round);
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const t3 = mkTransport();
    const s3 = roomSession();
    s3.players = [];
    s3.data = { phase: "secret", secrets: {} };
    const first = t3.publish(s3);
    s3.round = 2;
    const second = t3.publish(s3);
    await Promise.all([first, second]);
    check("publishes are serialised in call order",
      order.length === 2 && order[0] === 1 && order[1] === 2);

    // sendAction retries on the same doc id, then surfaces
    const sendUrls = [];
    let sendTries = 0;
    globalThis.fetch = async (url) => {
      sendUrls.push(String(url));
      sendTries += 1;
      const ok = sendTries > 1;
      return { ok, status: ok ? 200 : 500, json: async () => ({}) };
    };
    const t4 = mkTransport();
    check("sendAction retries the same action doc",
      (await t4.sendAction({ type: "chat", playerId: "p2" })).ok === true
      && sendUrls.length === 2 && sendUrls[0] === sendUrls[1]);
    globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({}) });
    const sendErrors = [];
    t4.onError = (e) => sendErrors.push(e);
    const sendFailed = await t4.sendAction({ type: "chat", playerId: "p2" });
    check("sendAction failure surfaces via onError",
      sendFailed.ok === false && sendFailed.status === 403
      && sendErrors.length === 1 && sendErrors[0].kind === "send");

    // M3 + L4: status callback stored, ticks never overlap
    const t5 = mkTransport();
    t5.pollMs = 5;
    let concurrent = 0;
    let maxConcurrent = 0;
    let room = { code: "123456", gameId: "faking", round: 1, data: { phase: "discuss" } };
    t5.fetchRoom = async () => {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise((r) => setTimeout(r, 25));
      concurrent -= 1;
      return room;
    };
    const seen5 = [];
    let states5 = 0;
    t5.listen("123456", () => { states5 += 1; }, null, "p2", (v) => seen5.push(v));
    await new Promise((r) => setTimeout(r, 90));
    check("poll ticks never overlap and status is stored",
      maxConcurrent === 1 && states5 >= 2 && seen5.includes(true)
      && typeof t5.onStatus === "function");
    room = null;
    await new Promise((r) => setTimeout(r, 60));
    check("poll failure reports reconnect status", seen5.includes(false));
    t5.close();
    const statesAtClose = states5;
    await new Promise((r) => setTimeout(r, 60));
    check("close clears status and stops polling",
      t5.onStatus === null && states5 === statesAtClose);

    // create on a fresh transport: the room doc does not
    // exist yet, so rules 403 any private clear under it.
    // create must write the room only, never touch private
    const createUrls = [];
    globalThis.fetch = async (url) => {
      createUrls.push(String(url));
      if (String(url).includes("/private/")) {
        return { ok: false, status: 403, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };
    const t6 = mkTransport();
    const lobby = roomSession();
    lobby.phase = "lobby";
    lobby.data = {};
    const created = await t6.create(lobby);
    check("create writes room without private clear",
      created.ok === true
      && createUrls.some((u) => u.endsWith("/rooms/123456"))
      && !createUrls.some((u) => u.includes("/private/"))
      && t6.lastSecrets === "{}");
    // and the next lobby publish does not clear either
    const before = createUrls.length;
    await t6.publish(lobby);
    check("publish after create skips empty private clear",
      !createUrls.slice(before).some((u) => u.includes("/private/")));
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }

  // demo transport carries the same hooks
  const demo = new DemoTransport();
  const demoErrors = [];
  demo.onError = (e) => demoErrors.push(e);
  const demoSend = demo.sendAction({ type: "chat" });
  check("demo send with no channel surfaces failure",
    demoSend.ok === false && demoErrors.length === 1 && demo.syncFailed === true);
  // nothing pending: retryPending clears the stuck banner
  const demoRetry = await demo.retryPending();
  check("retryPending with nothing pending clears syncFailed",
    demoRetry.ok === true && demo.syncFailed === false);
  demo.syncFailed = true;
  demo.pendingSession = { code: "123456" };
  demo.close();
  check("demo close clears pending sync state",
    demo.syncFailed === false && demo.pendingSession === null && demo.onStatus === null);
}

{
  // v19 integration: code-wave hooks wired in app.js
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const solo = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  check("chat badge+divider use logic chatUnread",
    app.includes("chatUnread(session ? session.chat : [], ui.chatSeenId, ui.myId)")
    && !app.includes("chatUnreadCount") && !app.includes("firstUnreadId"));
  check("transport onError surfaces sync failure",
    app.includes("transport.onError = surfaceSyncError")
    && app.includes("demoTransport.onError = surfaceSyncError")
    && app.includes('toast(L("reconnecting"))'));
  check("retryPending on interval/reconnect, not in onError",
    app.includes("setInterval(retrySync, 6000)")
    && app.includes("if (ok) retrySync()")
    && !/surfaceSyncError\(\) \{[^}]*retryPending/.test(app));
  check("publish/send results checked",
    app.includes("function publishRoom(session)") && app.includes("function sendRoomAction(action)")
    && app.includes("res.ok === false"));
  check("clock in secret/whoami play + hostPick",
    app.includes('"hostPick", "reveal"].includes(d.phase)')
    && app.includes('d.phase === "play" && ["secret", "whoami"].includes(session.gameId)'));
  check("solo seconds spelled out in bangla",
    solo.includes('"১০ সেকেন্ড"') && solo.includes('L("s", " সেকেন্ড")')
    && !solo.includes('" সে"') && !solo.includes("১০ সে\""));
}

{
  // scoring fairness: no equal points where nothing is judged
  const { NO_POINT_GAMES, pointsMatter, computeAwards: awards2 } = await import("../js/games.js");
  check("no-point games listed", ["wouldrather", "deeptalk", "justone"].every((g) => NO_POINT_GAMES.includes(g)));
  const w = makeCfg("wouldrather", "partner", 2, { rounds: 3 });
  const [wa, wb] = w.players;
  applyAction(w, { type: "pick", playerId: wa.id, value: "a" });
  applyAction(w, { type: "pick", playerId: wb.id, value: "a" });
  check("wyr match pays nobody", wa.score === 0 && wb.score === 0 && w.compat.matches === 1 && w.streak === 1);
  applyAction(w, { type: "next", playerId: w.hostId });
  applyAction(w, { type: "pick", playerId: wa.id, value: "a" });
  applyAction(w, { type: "pick", playerId: wb.id, value: "b" });
  check("wyr mismatch resets streak, history shows both",
    w.streak === 0 && w.wyrHistory.length === 2
    && w.wyrHistory[0].same && !w.wyrHistory[1].same
    && w.wyrHistory[1].matches === 1 && w.wyrHistory[1].total === 2
    && w.data.result.history.length === 2);
  check("wyr points do not matter", !pointsMatter(w));
  check("wyr no champion title", awards2(w).every((r) => r.titleKey !== "titleChampion" && r.titleKey !== "titleRunner"));
  // defend phase must not leak match/history before reveal
  const wd = makeCfg("wouldrather", "partner", 2, { wyrDefend: "on" });
  applyAction(wd, { type: "pick", playerId: wd.players[0].id, value: "a" });
  applyAction(wd, { type: "pick", playerId: wd.players[1].id, value: "a" });
  check("wyr defend hides compat+history", wd.data.phase === "defend"
    && wd.compat.total === 0 && wd.wyrHistory.length === 0
    && !JSON.stringify(publicSession(wd)).includes("pendingResult"));
  applyAction(wd, { type: "defendDone", playerId: wd.hostId });
  check("wyr defend reveal commits once", wd.compat.total === 1 && wd.wyrHistory.length === 1);
  // deep talk: no points, no champion
  const deep = makeCfg("deeptalk", "partner", 2, { rounds: 1 });
  for (const pl of deep.players) applyAction(deep, { type: "submit", playerId: pl.id, value: "honest" });
  check("deeptalk no points no champion", deep.players.every((pl) => pl.score === 0)
    && awards2(deep).every((r) => r.titleKey !== "titleChampion"));
  // maybe faking keeps points: calling it right is judged
  const mb = makeCfg("maybe", "partner", 2, { rounds: 1 });
  for (const pl of mb.players) applyAction(mb, { type: "ready", playerId: pl.id });
  if (mb.data.phase === "discuss") applyAction(mb, { type: "toVote", playerId: mb.hostId });
  for (const pl of mb.players) {
    const partner = mb.players.find((x) => x.id !== pl.id);
    const faking = mb.data.truth === "bothFaking" || partner.id === mb.data.fakerId;
    applyAction(mb, { type: "call", playerId: pl.id, value: faking ? "faking" : "real" });
  }
  check("maybe right calls still score", mb.players.every((pl) => pl.score === 100)
    && mb.data.earned[mb.players[0].id] === 100 && mb.data.result.right[mb.players[0].id]);
  // earned chips track real gains, bet losses included
  const em = makeCfg("emoji", "friends", 3, { rounds: 1 });
  applyAction(em, { type: "guess", playerId: em.players[1].id, value: em.data.item.en });
  check("earned tracked per round", em.data.earned[em.players[1].id] === 100);
  const off = makeCfg("emoji", "friends", 3, { rounds: 1, scoring: "off" });
  applyAction(off, { type: "guess", playerId: off.players[1].id, value: off.data.item.en });
  check("points off pays nothing, no winner", off.players.every((pl) => pl.score === 0) && !pointsMatter(off));
  // most likely self-vote blocked in engine
  const ml = makeCfg("mostlikely", "friends", 3, { rounds: 1 });
  check("mostlikely self vote rejected",
    !!applyAction(ml, { type: "vote", playerId: ml.players[0].id, value: ml.players[0].id }).error);
  // secret catcher cannot settle their own catch for points
  const sec = makeCfg("secret", "friends", 3, { rounds: 1 });
  for (const pl of sec.players) applyAction(sec, { type: "ready", playerId: pl.id });
  applyAction(sec, { type: "claim", playerId: sec.players[1].id });
  applyAction(sec, { type: "caught", playerId: sec.players[2].id, value: sec.players[1].id });
  check("secret catcher cannot self-settle",
    !!applyAction(sec, { type: "settle", playerId: sec.players[2].id, value: { targetId: sec.players[1].id, counted: false } }).error);
  applyAction(sec, { type: "settle", playerId: sec.hostId, value: { targetId: sec.players[1].id, counted: false } });
  check("secret third party settles, catcher paid", sec.players[2].score === 50);
  // truth or dare bottle rotates: nobody repeats before all had a turn
  const td = makeCfg("truthdare", "friends", 3, { rounds: 3 });
  const seen = [];
  for (let r = 0; r < 3; r += 1) {
    applyAction(td, { type: "spin", playerId: td.hostId });
    seen.push(td.data.currentId);
    applyAction(td, { type: "bottleDone", playerId: td.hostId });
    applyAction(td, { type: "choose", playerId: td.data.currentId, value: "truth" });
    applyAction(td, { type: "tdDone", playerId: td.data.currentId, value: true });
    if (r < 2) applyAction(td, { type: "next", playerId: td.hostId });
  }
  check("bottle gives everyone a turn first", new Set(seen).size === 3);
  // comeback never promised where last place may get no turn
  for (const g of ["forehead", "truthdare", "whoami"]) {
    const cs = makeCfg(g, "friends", 3, { rounds: 2 });
    cs.players[0].score = 300; cs.players[1].score = 100; cs.players[2].score = 200;
    // end round 1 by host skip chain until roundEnd, then next
    let guard = 0;
    while (cs.data.phase !== "roundEnd" && guard < 6) { applyAction(cs, { type: "skip", playerId: cs.hostId }); guard += 1; }
    applyAction(cs, { type: "next", playerId: cs.hostId });
    check("no comeback promise in " + g, !cs.data.comeback);
  }
  check("help scoring honest", helpFor("wouldrather").scoring.en.includes("No points")
    && helpFor("justone").scoring.en.includes("team")
    && !helpFor("wouldrather").extra.en.includes("Comeback")
    && !helpFor("deeptalk").extra.en.includes("Comeback"));
  const app2 = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("history+earned ui wired", app2.includes("wyrHistoryHtml") && app2.includes("earnedHtml")
    && app2.includes("pointsMatter"));
  // solo help headings must show the game name, not the raw id
  check("solo help title wired", app2.includes("SOLO_GAMES.find((g) => g.id === ui.helpId)"));
}

// v24: seo, lazy chunks, funnel, a11y, coming-soon cut
{
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const games = readFileSync(new URL("../js/games.js", import.meta.url), "utf8");
  const soloSrc = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  const transport = readFileSync(new URL("../js/transport.js", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const setup = readFileSync(new URL("../SETUP_FIREBASE.md", import.meta.url), "utf8");
  const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  check("og + twitter + canonical", index.includes('property="og:image" content="https://shehjadnoor.github.io/party-door/assets/og.png"')
    && index.includes('name="twitter:card" content="summary_large_image"')
    && index.includes('rel="canonical" href="https://shehjadnoor.github.io/party-door/"'));
  check("robots + sitemap", readFileSync(new URL("../robots.txt", import.meta.url), "utf8").includes("Sitemap: https://shehjadnoor.github.io/party-door/sitemap.xml")
    && readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8").includes("<loc>https://shehjadnoor.github.io/party-door/</loc>"));
  check("manifest screenshots", Array.isArray(manifest.screenshots) && manifest.screenshots.length >= 2);
  check("no static heavy imports in app", !app.includes('from "./content.js') && !app.includes('from "./solo.js')
    && !app.includes('from "./help.js') && !games.includes('from "./content.js')
    && !soloSrc.includes('from "./solo-content.js') && !soloSrc.includes('from "./help.js'));
  check("lazy chunks dynamic import", app.includes('import("./content.js?v=36")')
    && app.includes('import("./solo.js?v=36")') && app.includes('import("./solo-content.js?v=36")')
    && app.includes('import("./help.js?v=36")') && app.includes('css/solo.css?v=36'));
  check("solo css not on home", !index.includes('rel="stylesheet" href="css/solo.css'));
  check("sw precaches shell only", sw.includes("partydoor-v36") && !sw.includes("js/content.js")
    && !sw.includes("js/solo.js") && !sw.includes("js/help.js") && sw.includes("cache.match"));
  check("coming soon cut", !app.includes("COMING_SOON") && !games.includes("COMING_SOON")
    && !STRINGS.en.comingSoon && !STRINGS.bn.comingSoon);
  check("quick start home", app.includes("quickStartHtml(path)") && app.includes('data-act="quickGame"')
    && !!STRINGS.en.quickStart && !!STRINGS.bn.quickStart);
  check("funnel counters wired", app.includes('bumpStat("rooms")') && app.includes('bumpStat("shares")')
    && app.includes('bumpStat("daily")') && app.includes('bumpStat("visited")') && app.includes('bumpStat("played")')
    && transport.includes('"rooms", "shares", "daily"'));
  check("funnel rules in setup", setup.includes("'visited', 'played', 'rooms', 'shares', 'daily'")
    && setup.includes("hasOnly(['stateJson', 'hostUid', 'expiresAt', 'updatedAt'])"));
  check("a11y live + trap + skip", app.includes('role="status" aria-live="polite"')
    && app.includes('role="log" aria-live="polite"') && app.includes("skip-link")
    && app.includes('event.key === "Tab"'));
  check("loading strings both langs", !!STRINGS.en.loading && !!STRINGS.bn.loading);
}


// v25: red/green flag, mind match, new year pack, daily end
{
  const flagTotal = Object.values(CONTENT.redGreen).reduce((a, v) => a + v.length, 0);
  check("redgreen 80+ scenarios", flagTotal >= 80
    && Object.values(CONTENT.redGreen).flat().every(bilingual));
  const mindTotal = Object.values(CONTENT.mindMatch).reduce((a, v) => a + v.length, 0);
  check("mindmatch categories bilingual", mindTotal >= 50
    && Object.values(CONTENT.mindMatch).flat().every(bilingual));
  const nyeTotal = Object.values(CONTENT.nye).reduce((a, v) => a + v.length, 0);
  check("nye pack 60+ items", nyeTotal >= 60
    && CONTENT.nye.wouldrather.every((x) => bilingual(x.a) && bilingual(x.b))
    && [...CONTENT.nye.truth, ...CONTENT.nye.dare, ...CONTENT.nye.caption, ...CONTENT.nye.mostlikely].every(bilingual));
  // no exact dupes inside any new deck, either language
  const dupFree = (pool, key) => new Set(pool.map(key)).size === pool.length;
  check("new decks dup free", Object.values(CONTENT.redGreen).every((d) =>
      dupFree(d, (x) => x.en.toLowerCase()) && dupFree(d, (x) => x.bn))
    && Object.values(CONTENT.mindMatch).every((d) => dupFree(d, (x) => x.en.toLowerCase()))
    && dupFree(CONTENT.nye.truth, (x) => x.en.toLowerCase())
    && dupFree(CONTENT.nye.mostlikely, (x) => x.en.toLowerCase()));
  check("no standalone roj in new bn", ![...Object.values(CONTENT.redGreen).flat(),
    ...Object.values(CONTENT.mindMatch).flat(), ...CONTENT.nye.truth, ...CONTENT.nye.dare]
    .some((x) => /(^|\s)রোজ(\s|$)/.test(x.bn)));

  // friends: strict majority points, reveal talk, then result
  const s = makeCfg("redgreen", "friends", 4, { deck: "family" });
  check("redgreen family deck", s.data.deck === "family" && s.data.phase === "vote"
    && CONTENT.redGreen.family.some((x) => x.en === s.data.prompt.en));
  const pubVote = publicSession(s);
  check("flag votes hidden pre-reveal", !pubVote.data.votes || !Object.values(pubVote.data.votes).includes("red"));
  ["red", "red", "green", "red"].forEach((v, i) =>
    applyAction(s, { type: "flagVote", playerId: s.players[i].id, value: v }));
  check("redgreen reveal split", s.data.phase === "reveal" && s.data.reveal.red === 3 && s.data.reveal.green === 1);
  check("redgreen majority pays 50", s.players[0].score === 50 && s.players[2].score === 0);
  check("redgreen reveal public", publicSession(s).data.reveal.red === 3);
  applyAction(s, { type: "flagDone", playerId: s.hostId });
  check("redgreen result + history", s.data.phase === "roundEnd" && s.flagHistory.length === 1);
  // tie pays nobody, discuss off goes straight to result
  const tie = makeCfg("redgreen", "friends", 4, { flagDiscuss: "off" });
  ["red", "red", "green", "green"].forEach((v, i) =>
    applyAction(tie, { type: "flagVote", playerId: tie.players[i].id, value: v }));
  check("redgreen tie no points", tie.data.phase === "roundEnd" && tie.players.every((p) => p.score === 0)
    && tie.data.result.majority === "");
  // deck leak guard: friends cannot pick flirty, partner cannot pick family
  check("flag decks never leak", cleanConfig({ deck: "flirty" }, { gameId: "redgreen", path: "friends" }).deck === "friends"
    && cleanConfig({ deck: "family" }, { gameId: "redgreen", path: "partner" }).deck === "dating");
  // partner: compat + streak, zero points, flirty separated
  const couple = makeCfg("redgreen", "partner", 2, { deck: "flirty", flagDiscuss: "off" });
  check("redgreen flirty partner only", couple.data.deck === "flirty"
    && CONTENT.redGreen.flirty.some((x) => x.en === couple.data.prompt.en));
  for (const p of couple.players) applyAction(couple, { type: "flagVote", playerId: p.id, value: "green" });
  check("redgreen partner compat no points", couple.compat.matches === 1 && couple.streak === 1
    && couple.players.every((p) => p.score === 0));
  check("redgreen help scoring honest", helpFor("redgreen").scoring.en.includes("50 points")
    && helpFor("redgreen").scoring.en.includes("no points"));

  // mind match separate phones: countdown, type, judged match
  const m = makeCfg("mindmatch", "partner", 2, { mindCat: "food", mindSecs: 3 });
  check("mindmatch countdown", m.data.phase === "countdown"
    && CONTENT.mindMatch.food.some((x) => x.en === m.data.prompt.en));
  check("mindmatch early countdown blocked",
    applyAction(m, { type: "countdownDone", playerId: m.hostId }).error === "phase");
  m.data.endsAt = Date.now() - 1;
  applyAction(m, { type: "countdownDone", playerId: m.hostId });
  check("mindmatch typed phase", m.data.phase === "input");
  applyAction(m, { type: "submit", playerId: m.players[0].id, value: "Fuchka" });
  check("mindmatch word hidden pre-reveal",
    !JSON.stringify(publicSession(m)).includes("Fuchka"));
  applyAction(m, { type: "submit", playerId: m.players[1].id, value: "fuchka" });
  check("mindmatch match streak no points", m.data.phase === "roundEnd" && m.data.result.matched === true
    && m.compat.matches === 1 && m.streak === 1 && m.players.every((p) => p.score === 0)
    && m.mindHistory.length === 1);
  check("mindmatch in no-point games", NO_POINT_GAMES.includes("mindmatch")
    && helpFor("mindmatch").scoring.en.includes("No points"));
  // one phone: spoken judge
  const host1 = newPlayer("A", "", true);
  const one = newSession({ path: "partner", device: "one", gameId: "mindmatch", hostPlayer: host1 });
  one.players.push(newPlayer("B"));
  one.phase = "config";
  applyAction(one, { type: "config", playerId: host1.id, value: { rounds: 2 } });
  one.data.endsAt = Date.now() - 1;
  applyAction(one, { type: "countdownDone", playerId: host1.id });
  check("mindmatch one-phone judge phase", one.data.phase === "judge");
  applyAction(one, { type: "judge", playerId: host1.id, value: "missed" });
  check("mindmatch spoken miss", one.data.phase === "roundEnd" && one.data.result.matched === false
    && one.data.result.spoken === true && one.streak === 0);

  // nye toggle swaps pools in fitting games only
  const nyeWyr = makeCfg("wouldrather", "partner", 2, { nye: "on" });
  check("nye wouldrather pool", CONTENT.nye.wouldrather.some((x) => x.a.en === nyeWyr.data.prompt.a.en));
  const nyeCap = makeCfg("caption", "friends", 3, { nye: "on" });
  check("nye caption pool", CONTENT.nye.caption.some((x) => x.en === nyeCap.data.prompt.en));
  const nyeMost = makeCfg("mostlikely", "friends", 3, { nye: "on" });
  check("nye mostlikely pool", CONTENT.nye.mostlikely.some((x) => x.en === nyeMost.data.prompt.en));
  const nyeTd = makeCfg("truthdare", "friends", 3, { nye: "on", deck: "friends" });
  applyAction(nyeTd, { type: "spin", playerId: nyeTd.hostId });
  applyAction(nyeTd, { type: "bottleDone", playerId: nyeTd.hostId });
  applyAction(nyeTd, { type: "choose", playerId: nyeTd.data.currentId, value: "truth" });
  check("nye truth pool", CONTENT.nye.truth.some((x) => x.en === nyeTd.data.card.en));
  check("nye deckInfo counts", deckInfo(nyeWyr, { nye: "on" }).size === CONTENT.nye.wouldrather.length
    && deckInfo(m, { mindCat: "mix" }).size === mindTotal);

  // daily percentile maths + countdown helpers
  const soloMod = await import("../js/solo.js");
  check("daily buckets", soloMod.dailyBucketForScore(0) === 0 && soloMod.dailyBucketForScore(75) === 1
    && soloMod.dailyBucketForScore(120) === 2 && soloMod.dailyBucketForScore(175) === 3
    && soloMod.dailyBucketForScore(250) === 4);
  check("daily percentile hidden under 20",
    soloMod.dailyPercentile({ b0: 5, b1: 5, b2: 5, b3: 2, b4: 2 }, 4) === null
    && soloMod.dailyPercentile(null, 2) === null);
  const pct = soloMod.dailyPercentile({ b0: 10, b1: 10, b2: 10, b3: 5, b4: 5 }, 3);
  check("daily percentile real maths", pct && pct.total === 40 && pct.pct === 81);
  const ms = soloMod.msToNextDhakaDay(new Date("2026-12-23T12:00:00Z"));
  check("dhaka countdown maths", ms === 6 * 3600000);
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const soloSrc = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  const setup = readFileSync(new URL("../SETUP_FIREBASE.md", import.meta.url), "utf8");
  check("daily end wired", soloSrc.includes("solo-daily-end") && soloSrc.includes("data-daily-countdown")
    && soloSrc.includes("solo-share-loud") && app.includes("dailyBucket"));
  check("daily rules in setup", setup.includes("match /daily/{day}")
    && setup.includes("hasOnly(['b0', 'b1', 'b2', 'b3', 'b4'])"));
  // v26 audit guards
  const cg = newSession({ path: "friends", device: "separate", gameId: "redgreen", hostPlayer: newPlayer("H", "x", true), code: "123456" });
  cg.phase = "results"; cg.flagHistory = [1]; cg.mindHistory = [1]; cg.maybeWins = { a: 3 }; cg.bombHearts = { a: 0 }; cg.bombTeams = { a: "a" };
  applyAction(cg, { type: "changeGame", playerId: cg.hostId, value: "bomb" });
  check("changeGame resets per-game state", !cg.flagHistory.length && !cg.mindHistory.length
    && !Object.keys(cg.maybeWins).length && !Object.keys(cg.bombHearts).length && !Object.keys(cg.bombTeams).length);
  check("secret friends bn complete endings", CONTENT.secretMissions.friends.every((x) =>
    !/(বলা|করা|হাসা|গাওয়া|দেখা| না)$/.test(x.bn.trim())));
  const manifest2 = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  check("manifest screenshots exist local", manifest2.screenshots.every((s) => {
    try { readFileSync(new URL("../" + s.src, import.meta.url)); return true; } catch { return false; }
  }));
  check("td host buttons sender", app.includes('ui.session.device === "one" ? ui.session.data.currentId : ui.myId'));
  check("shares bump after success", !app.includes('bumpStat("shares");\n    const text'));
  check("assets v28", app.includes('import("./content.js?v=36")')
    && !app.includes('from "./content.js') && !app.includes('from "./solo.js'));
}

{
  // v27 ux pass wiring
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const solo = readFileSync(new URL("../js/solo.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  const home = app.slice(app.indexOf("function renderHome()"), app.indexOf("function renderDevice()"));
  check("v29 earlier home: counters, quick, solo, path, device, join",
    home.indexOf("statsStrip()") < home.indexOf("quickStartHtml(path)")
    && home.indexOf("quickStartHtml(path)") < home.indexOf('data-act="goSolo"')
    && home.indexOf('data-act="goSolo"') < home.indexOf("seg-home")
    && home.indexOf("seg-home") < home.indexOf('data-act="homeDevice"')
    && home.indexOf('data-act="homeDevice"') < home.indexOf('data-act="goJoin"')
    && !home.includes("home-primary") && !app.includes("join-pill"));
  check("join keypad autofocus, no header join pill",
    !app.includes('class="pill join-pill"')
    && app.includes('inputmode="numeric"') && app.includes("autofocus")
    && app.includes("ui.joinFocused") && app.includes('el.id === "joinCode"'));
  check("v27 shelf player chip compact rows",
    app.includes("players-chip") && css.includes(".game-row { padding: 7px 2px; min-height: 62px;")
    && css.includes(".game-row-wrap .help-btn { width: 44px;"));
  check("v27 lobby share code text no link, empty seats, waiting",
    app.includes('data-act="shareCode"') && app.includes("shareCodeText")
    && !STRINGS.en.shareCodeText.includes("http") && !STRINGS.bn.shareCodeText.includes("http")
    && app.includes("empty-slot") && app.includes("wait-dots")
    && css.includes("background: #a9b3ec"));
  const cfg = app.slice(app.indexOf("function renderConfig()"), app.indexOf("function lockedList"));
  check("v27 config presets first advanced folded sticky start",
    cfg.indexOf("${preset}") < cfg.indexOf('seg("rounds"')
    && cfg.includes('<details class="advanced"') && cfg.includes("config-start")
    && css.includes(".config-start {") && app.includes('event.target.id === "advancedBox"'));
  check("v27 results rematch primary daily dismiss per day",
    app.includes('class="btn marigold block rematch-btn"')
    && app.includes("results-secondary")
    && app.includes('localStorage.setItem("pd_daily_funnel_dismiss", dailyStatus().date)'));
  check("v27 create stepper chips no select demo pill hidden live",
    app.includes('data-act="maxStep"') && app.includes('data-act="maxPick"')
    && !app.includes('<select class="input" id="maxPlayers">')
    && app.includes('return IS_LIVE ? ""'));
  check("v27 solo plain sentence dots done check",
    solo.includes("solo-streak-line") && solo.includes("daily-dots")
    && solo.includes("solo-row-done"));
  check("v27 install pill gated and icon only small",
    app.includes("installVisible()") && app.includes('localStorage.getItem("pd_played")')
    && app.includes("ui.returning") && css.includes(".install-pill .install-label { display: none; }"));
  check("v27 desktop hero cap two col skeleton counters",
    css.includes("clamp(72px, 10.5vw, 118px)") && css.includes(".home-primary {")
    && app.includes("stat-skeleton") && css.includes("@keyframes skeleton-pulse"));
  const turn = app.slice(app.indexOf("function turnLabel"), app.indexOf("function roundHeader"));
  check("v27 turn strip no secret leak",
    app.includes('class="turn-strip"') && app.includes("strip-turn")
    && !turn.includes("d.fakerId") && turn.includes("allTurn"));
  check("v27 chat coach once",
    app.includes("pd_chat_coach_seen") && app.includes('data-act="chatCoachOk"')
    && app.includes("chatCoachVisible()"));
  check("v27 footer hidden setup and room",
    app.includes('!["device", "shelf", "oneSetup", "create", "join", "pair", "soloGame"].includes(ui.screen)')
    && app.includes("showFooter ? footer()"));
  check("v27 loading error offline retry plain",
    app.includes("loading-box") && app.includes("errorBox(ui.error)")
    && app.includes('data-act="retryConn"') && STRINGS.bn.offlineNote.includes("ইন্টারনেট")
    && STRINGS.bn.joinWithCode === "কোড দিয়ে ঢোকো"
    && STRINGS.bn.presetChaos === "পাগলামি");
  check("v28 assets everywhere",
    !app.includes("?v=26") && css.length > 0
    && readFileSync(new URL("../sw.js", import.meta.url), "utf8").includes("partydoor-v36"));
}

{
  // v27 audit regressions
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  // config without a maxPlayers tap keeps the create-time cap
  for (const cap of [4, 12]) {
    const s = makeSession("faking", "friends", 4);
    s.maxPlayers = cap;
    s.phase = "config";
    applyAction(s, { type: "config", playerId: s.hostId, value: { rounds: 3 } });
    check("config keeps room cap " + cap, s.maxPlayers === cap);
  }
  check("cleanConfig absent cap is keep", cleanConfig({}).maxPlayers === 0
    && cleanConfig({ maxPlayers: 99 }).maxPlayers === 12);
  const turn = app.slice(app.indexOf("function turnLabel"), app.indexOf("function roundHeader"));
  check("turn strip discuss/spin/host phases labelled",
    turn.includes('"discuss", "spin", "countdown"') && turn.includes('"hostPick"')
    && !turn.includes("d.fakerId") && !turn.includes("d.mrWhite"));
  check("advanced/pack state resets per game",
    app.includes("ui.advOpen = false;") && app.includes('ui.form.packNote = "";')
    && app.includes('cfg.useCustom === "yes"'));
  check("header join+install fits small, help targets 44",
    css.includes(".topbar:has(.install-pill) .pill { min-width: 44px;")
    && css.includes(".turn-strip .help-btn { width: 44px;"));
  check("stats partial/demo retry, offline retry feedback",
    app.includes("st.visited, st.played, st.now") && app.includes("if (!IS_LIVE) ui.statsError = true;")
    && app.includes('else toast(L("offlineNote"))'));
  check("stepper pick clamped",
    app.includes("Math.min(game.max, Number(el.dataset.v)"));
  check("config error above sticky start, played after validation",
    app.indexOf("${errorBox(ui.error)}\n        <div class=\"config-start\">") > 0
    && app.indexOf('localStorage.setItem("pd_played"') > app.indexOf("customWordsError"));
}

{
  // v29 audit slice C: a11y labels + sound/content guards
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  check("remove player button labelled",
    app.includes('data-act="removeName"') && app.includes('aria-label="${esc(L("removePlayer"))} ${fmt(i + 1)}"')
    && STRINGS.en.removePlayer && STRINGS.bn.removePlayer);
  check("entry inputs labelled",
    ["createName", "joinName", "pairName"].every((id) => app.includes('id="' + id + '" maxlength="18" aria-label='))
    && app.includes('id="joinCode" aria-label=') && app.includes('id="chatInput" maxlength="240" aria-label='));
  check("no tap/help/sound-check cues",
    !/cue\("(tap|click|help|check)"\)/.test(app) && !app.toLowerCase().includes("sound check")
    && !app.toLowerCase().includes("soundcheck"));
  check("html lang follows ui lang", app.includes("document.documentElement.lang = ui.lang;"));
}

{
  // v30 audit slice A: seat identity + public state + packs
  const host = newPlayer("Host", "av:arif", true);
  host.uid = "uid-host";
  const s = newSession({ path: "friends", device: "separate", gameId: "faking", hostPlayer: host, code: "483920" });
  applyAction(s, { type: "join", playerId: "", player: { id: "__proto__", name: "Evil", avatar: "av:mim", uid: "uid-evil" } });
  check("reserved seat id replaced", s.players.length === 2 && s.players[1].id !== "__proto__");
  check("second seat same uid refused",
    applyAction(s, { type: "join", playerId: "", player: { id: "seatB1", name: "B", avatar: "av:mim", uid: "uid-evil" } }).error === "dup"
    && s.players.length === 2);
  check("host uid seat refused",
    applyAction(s, { type: "join", playerId: "", player: { id: "seatC1", name: "C", avatar: "av:mim", uid: "uid-host" } }).error === "dup");
  check("demo joins without uid still work",
    !applyAction(s, { type: "join", playerId: "", player: newPlayer("P2", "av:mim") }).error
    && !applyAction(s, { type: "join", playerId: "", player: newPlayer("P3", "av:mim") }).error);
  applyAction(s, { type: "toConfig", playerId: host.id });
  applyAction(s, { type: "config", playerId: host.id, value: { rounds: 1 } });
  for (const p of s.players) applyAction(s, { type: "ready", playerId: p.id });
  applyAction(s, { type: "toVote", playerId: host.id });
  for (const p of s.players) {
    applyAction(s, { type: "vote", playerId: p.id,
      value: p.id === s.data.fakerId ? s.players.find((x) => x.id !== p.id).id : s.data.fakerId });
  }
  const pub = publicSession(s);
  check("lastGuess public state hides accused",
    s.data.phase === "lastGuess" && !("accusedId" in pub.data)
    && !("caught" in pub.data) && !("tied" in pub.data));
  check("pack stays inside the game",
    cleanConfig({ pack: "food" }, { gameId: "maybe", path: "partner" }).pack === "bd"
    && cleanConfig({ pack: "food" }, { gameId: "forehead", path: "friends" }).pack === "food"
    && cleanConfig({ pack: "custom" }, { gameId: "forehead", path: "friends" }).pack === "bd"
    && cleanConfig({ pack: "custom" }, { gameId: "faking", path: "friends" }).pack === "custom");
  check("deckless games carry no deck",
    cleanConfig({ deck: "flirty" }, { gameId: "caption", path: "friends" }).deck === ""
    && cleanConfig({ deck: "flirty" }, { gameId: "truthdare", path: "friends" }).deck === "friends");
}

// sound cues: one cue per moment, host hears guest-ended rounds
{
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const revealFn = app.slice(app.indexOf("function maybeCueReveal"), app.indexOf("function maybeBuzzTurn"));
  check("results cue is win only, not reveal+win",
    revealFn.includes('if (s.phase === "results") cue("win");')
    && revealFn.includes("else if"));
  check("reveal cue key is per session",
    revealFn.includes("s.createdAt") && revealFn.includes("s.gameId"));
  const hostFn = app.slice(app.indexOf("function hostOnAction"), app.indexOf("function myAction"));
  check("host cues on guest actions like guests do",
    hostFn.includes("maybeBuzzTurn()") && hostFn.includes("maybeCueReveal(ui.session)"));
  const spinFn = app.slice(app.indexOf("  spin() {"), app.indexOf("  tdChoose"));
  check("spin tap does not double the bottle cue", !spinFn.includes("cue(") && !spinFn.includes("buzz("));
  check("round-end guesses do not stack a second cue",
    !app.includes('if (ui.session.data.phase === "roundEnd") cue("correct")')
    && !app.includes('cue(r.right ? "correct" : "wrong")')
    && app.includes('if (d.phase !== "roundEnd" && d.pops) cue("wrong")')
    && app.includes('if (ui.session.data.phase !== "roundEnd") cue("correct")'));
  check("timeout and bomb buzz once, not per tick",
    (app.match(/lastTimeoutBuzz/g) || []).length >= 4);
  check("audio unlock skips when already running",
    app.includes('if (audioCtx && audioCtx.state === "running") return;'));
}

// session restore: damaged saves land home, newest seat wins
{
  const ids = GAMES.map((g) => g.id);
  const good = { device: "one", gameId: ids[0], phase: "config", path: "friends",
    players: [{ id: "a", name: "Arif" }, { id: "b", name: "Sakib" }], data: {} };
  check("valid one-phone save restores", validOneSession(good, ids));
  check("unknown game save rejected", !validOneSession({ ...good, gameId: "nosuchgame" }, ids));
  check("bogus phase save rejected", !validOneSession({ ...good, phase: "weirdphase" }, ids));
  check("nameless players save rejected", !validOneSession({ ...good, players: [{}, {}] }, ids));
  check("players not array rejected", !validOneSession({ ...good, players: "x" }, ids));
  check("play save needs data object", !validOneSession({ ...good, phase: "play", data: null }, ids));
  check("separate session is not a one save", !validOneSession({ ...good, device: "separate" }, ids));
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const saveFn = app.slice(app.indexOf("function saveSeat"), app.indexOf("function clearSeat"));
  check("saving one seat drops the other kind",
    saveFn.includes('localStorage.removeItem("pd_session")')
    && saveFn.includes('localStorage.removeItem("pd_one_session")'));
  const restoreFn = app.slice(app.indexOf("async function restoreSeat"), app.indexOf("let backGuardArmed"));
  check("restore tries newest seat first",
    restoreFn.includes("tries.sort") && restoreFn.includes("validOneSession"));
  check("config screen has a visible leave button",
    (app.match(/data-act="leave"/g) || []).length >= 5);
  const makeHostFn = app.slice(app.indexOf("async makeHost"), app.indexOf("ready() {"));
  check("host transfer drops stale full copy", makeHostFn.includes('"pd_host_" + session.code'));
}

// counters/presence: fresh rooms never crowded out, no ghost rooms
{
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const transport = readFileSync(new URL("../js/transport.js", import.meta.url), "utf8");
  check("presence list is freshest first", transport.includes('encodeURIComponent("at desc")'));
  check("clear presence can keepalive", transport.includes("keepalive: true"));
  check("tab close clears presence", app.includes('"pagehide"') && app.includes("clearPresence(true)"));
  check("returning to tab re-heartbeats",
    app.includes('"pageshow", heartbeatNow') && app.includes("heartbeatNow();\n  });"));
  const promoteFn = app.slice(app.indexOf("old host left and host duty"), app.indexOf("saveSeat();", app.indexOf("old host left and host duty")));
  check("new host heartbeats at once", promoteFn.includes("transport.heartbeat(state.players.length)"));
  const oneFn = app.slice(app.indexOf("function startOne"), app.indexOf("async function makeCardCanvas"));
  check("one-phone start heartbeats", oneFn.includes("heartbeatNow()"));
  const restoreFn = app.slice(app.indexOf("const tryOne"), app.indexOf("const tryRoom"));
  check("one-phone restore heartbeats", restoreFn.includes("heartbeatNow()"));
}

// help/customize: typed custom prompts survive re-renders
{
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const inputFn = app.slice(app.indexOf("// keep typed text across live re-renders"),
    app.indexOf("// keyboard open on phones"));
  check("typed custom prompts sync to config",
    inputFn.includes('el.id === "customPrompts"')
    && inputFn.includes("ui.form.config[el.id] = el.value"));
  const shareFn = app.slice(app.indexOf("async function sharePack"),
    app.indexOf("async function fetchPack"));
  check("pack share keeps typed prompts in the box",
    shareFn.includes("ui.form.config.customPrompts = prompts"));
  check("help modal closes on backdrop, x and button",
    (app.match(/data-act="helpClose"/g) || []).length >= 3
    && app.includes('event.key === "Escape" && ui.helpId'));
}

// mobile ux: chat reactions fit a 320px card, last one not clipped
{
  const css = readFileSync(new URL("../css/styles.css", import.meta.url), "utf8");
  const small = css.slice(css.indexOf("@media (max-width: 380px) {\n  /* 6 reactions"));
  check("chat reactions shrink on small phones",
    small.includes("grid-template-columns: repeat(6, minmax(0, 1fr))")
    && small.includes(".chat-reacts button { min-width: 0;"));
}

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
