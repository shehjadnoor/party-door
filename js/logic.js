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

// same name twice gets a number, so votes stay clear
export function uniqueName(name, players) {
  const base = cleanName(name) || "Player";
  const taken = new Set(players.map((p) => p.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 99; i++) {
    const next = base + " " + i;
    if (!taken.has(next.toLowerCase())) return next;
  }
  return base;
}

export function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:'"()\-_/]/g, " ")
    .replace(/\s+/g, " ");
}

// loose match for guesses, so "the cha stall" still counts,
// but a tiny fragment like "a" or "cha" never wins by itself
export function guessMatches(guess, answers) {
  const g = normalize(guess);
  if (!g) return false;
  return answers.some((a) => {
    const n = normalize(a);
    if (!n) return false;
    if (g === n) return true;
    // answer sitting inside a longer guess, as whole words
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
  let best = null;
  let bestCount = 0;
  for (const [id, count] of Object.entries(tally)) {
    if (count > bestCount) {
      best = id;
      bestCount = count;
    }
  }
  return { id: best, count: bestCount, tally };
}

export function compatibility(matches, total) {
  if (!total) return 0;
  return Math.round((matches / total) * 100);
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
  if (player) player.score = (player.score || 0) + points;
  return player;
}

export function sortedPlayers(players) {
  return [...players].sort((a, b) => (b.score || 0) - (a.score || 0));
}
