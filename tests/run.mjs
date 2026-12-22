// run: node tests/run.mjs
import { CONTENT } from "../js/content.js";
import { GAMES, applyAction, gameById, newPlayer, newSession } from "../js/games.js";
import { STRINGS } from "../js/i18n.js";
import {
  compatibility, escapeHtml, formatCode, guessMatches, isValidCode, makeRoomCode,
  roomExpired, survivingClues, topVoted, uniqueName,
} from "../js/logic.js";
import { publicSession } from "../js/transport.js";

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
check("16 games", GAMES.length === 16);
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
  check("justone correct scores all", s.players.every((p) => p.score === 50));
}

{
  const s = makeSession("lie", "friends", 3);
  for (const p of s.players) applyAction(s, { type: "submit", playerId: p.id, value: "fake " + p.name });
  check("lie options include real", s.data.options.some((o) => o.real) && s.data.options.length === 4);
  for (const p of s.players) applyAction(s, { type: "vote", playerId: p.id, value: "real" });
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

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
