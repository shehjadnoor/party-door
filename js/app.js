// partydoor ui. one phone runs locally, separate phones sync via transport.
import { CONTENT } from "./content.js";
import { AVATARS, COMING_SOON, GAMES, applyAction, gameById, minPlayers, newPlayer, newSession } from "./games.js";
import { STRINGS, pickText, t } from "./i18n.js";
import {
  checkActionSender, cleanName, compatibility, escapeHtml, formatCode, formatCount, isValidCode, makeRoomCode,
  normalize, num, parseCustomWords, roomExpired, sanitizeSessionNumbers, sortedPlayers, tallyVotes, uniqueName,
} from "./logic.js";
import { IS_LIVE, adoptHandover, makeTransport, publicSession } from "./transport.js";

const $ = (sel) => document.querySelector(sel);
const transport = makeTransport();

const ui = {
  lang: localStorage.getItem("pd_lang") || "bn",
  sound: localStorage.getItem("pd_sound") !== "off",
  screen: "home",
  path: "",
  device: "",
  gameId: "",
  session: null,
  myId: "",
  isHost: false,
  form: {},
  names: [{ name: "", avatar: AVATARS[0] }, { name: "", avatar: AVATARS[1] }, { name: "", avatar: AVATARS[2] }],
  avatar: AVATARS[0],
  passKey: "",
  error: "",
  toast: "",
  spinning: false,
  busy: "",
  scrollKey: "",
  installPrompt: null,
  stats: null,
};

const L = (key, vars) => t(ui.lang, key, vars);
const X = (item) => escapeHtml(pickText(ui.lang, item));
const esc = escapeHtml;

// poster marks, drawn not emoji
const MARK = {
  soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l6 5V4L8 9H4z" fill="currentColor" stroke="none"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l6 5V4L8 9H4z" fill="currentColor" stroke="none"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10.5 18.5h3" stroke-linecap="round"/></svg>',
  phones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2.5" y="6" width="8" height="15" rx="2"/><rect x="13.5" y="2.5" width="8" height="15" rx="2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" fill="currentColor"/></svg>',
  door: '<svg viewBox="0 0 24 24"><path d="M6 22V3h12v19z" fill="currentColor" opacity="0.35"/><path d="M12 3l6 19h-6z" fill="currentColor"/><circle cx="15.6" cy="12.5" r="1.4" fill="#fff7e8"/></svg>',
};
function gameMark(game, i = 0) {
  const initials = game.name.en.replace(/[^A-Za-z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
  const tone = ["", "coral", "paper"][i % 3];
  return `<span class="mark ${tone}">${initials}</span>`;
}

function blip(freq = 660) {
  if (!ui.sound) return;
  try {
    const ctx = blip.ctx || (blip.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {}
}

function buzz(pattern = 40) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function toast(msg) {
  ui.toast = msg;
  render();
  setTimeout(() => { ui.toast = ""; render(); }, 2600);
}

function me() {
  return ui.session && ui.session.players.find((p) => p.id === ui.myId);
}

function playerName(id) {
  const p = ui.session && ui.session.players.find((x) => x.id === id);
  return p ? p.name : "?";
}

function playerAvatar(id) {
  const p = ui.session && ui.session.players.find((x) => x.id === id);
  return esc(p ? p.avatar : "🙂");
}

// the host phone keeps a full copy, so reopening it mid-game
// restores the round instead of the stripped public state
function saveHostSession() {
  if (!ui.session || ui.session.device !== "separate" || !ui.isHost) return;
  try {
    localStorage.setItem("pd_host_" + ui.session.code, JSON.stringify(ui.session));
  } catch {}
}

// host and one-phone apply actions here, guests send them
function act(action) {
  const session = ui.session;
  if (!session) return;
  if (session.device === "one" || ui.isHost) {
    applyAction(session, action);
    if (session.device === "separate") {
      transport.publish(session);
      saveHostSession();
    }
    blip(520);
    render();
  } else {
    transport.sendAction(action);
    blip(520);
  }
}

// a guest action only counts when it really comes from that
// player: uid in the action, uid on the action doc, and the
// player's uid must all match. missing uid means reject
function hostOnAction(action) {
  if (!ui.session || !action) return;
  if (IS_LIVE && !checkActionSender(action, ui.session.players)) return;
  applyAction(ui.session, action);
  transport.publish(ui.session);
  saveHostSession();
  render();
}

function myAction(type, value, extra = {}) {
  act({ type, playerId: ui.myId, value, ...extra });
}

// in one-phone mode, who should hold the phone now
function currentActor(session) {
  const d = session.data || {};
  const notDone = (map, except = "") =>
    session.players.find((p) => p.id !== except && (!map || map[p.id] === undefined));
  switch (d.phase) {
    case "secret": return notDone(d.ready);
    case "clues": return session.gameId === "justone" ? notDone(d.submissions, d.guesserId) : notDone(d.submissions);
    case "input": return notDone(d.submissions);
    case "vote":
      return session.gameId === "twotruths" ? notDone(d.votes, d.subjectId) : notDone(d.votes);
    case "call": return notDone(d.votes);
    case "pick": return notDone(d.submissions);
    case "subjectInput": return session.players.find((p) => p.id === d.subjectId);
    case "guess": return session.gameId === "justone"
      ? session.players.find((p) => p.id === d.guesserId)
      : session.players[ui.emojiTurn || 0];
    case "choose": case "card": return session.players.find((p) => p.id === d.currentId);
    case "lastGuess": return session.players.find((p) => p.id === d.fakerId);
    case "play":
      if (session.gameId === "whoami") return session.players.find((p) => p.id === d.turnId);
      return null;
    default: return null;
  }
}

const PRIVATE_PHASES = ["secret", "clues", "input", "vote", "call", "pick", "subjectInput", "choose", "lastGuess"];

function actorId(session) {
  if (session.device === "one") {
    const actor = currentActor(session);
    return actor ? actor.id : "";
  }
  return ui.myId;
}

function header() {
  return `
  <header class="topbar">
    <div class="brand">
      <img src="assets/logo.svg" alt="PartyDoor">
      <div><span class="wordmark">PartyDoor<span class="dot">.</span></span><small>${esc(L("tagline"))}</small></div>
    </div>
    <div class="spacer"></div>
    ${ui.installPrompt ? `<button class="pill solid" data-act="install">${esc(L("install"))}</button>` : ""}
    <button class="pill" data-act="sound" aria-label="${esc(L("sound"))}">${ui.sound ? MARK.soundOn : MARK.soundOff}</button>
    <button class="pill" data-act="lang">${ui.lang === "bn" ? "EN" : "বাংলা"}</button>
  </header>`;
}

function footer() {
  return `
  <footer class="footer">
    <div class="footer-in">
      <div class="footer-brand">
        <img src="assets/logo.svg" alt="">
        <div>
          <span class="wordmark">PartyDoor<span class="dot">.</span></span>
          <p>${esc(L("footer"))}</p>
        </div>
      </div>
      <div class="footer-star">
        <p>${esc(L("starText"))}</p>
        <a class="star-btn" href="https://github.com/shehjadnoor/party-door" target="_blank" rel="noopener">${MARK.star}<span>${esc(L("starBtn"))}</span></a>
      </div>
      <nav class="footer-links">
        <a href="https://shehjadnoor.github.io/party-door/">${esc(L("liveSite"))}</a>
        <a href="https://github.com/shehjadnoor/party-door" target="_blank" rel="noopener">GitHub</a>
      </nav>
    </div>
  </footer>`;
}

function shell(inner) {
  return header() + `<main class="wrap">${inner}</main>` + footer() +
    (ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : "");
}

// visited / games started / now playing, words not icons
function statsStrip() {
  const st = ui.stats || {};
  const cell = (value, label, tone) => `
    <div class="stat ${tone}">
      <strong>${formatCount(value, ui.lang)}</strong>
      <span>${esc(L(label))}</span>
    </div>`;
  return `<section class="stats" aria-label="PartyDoor stats">
    ${cell(st.visited, "statVisited", "")}
    ${cell(st.played, "statPlayed", "coral")}
    ${cell(st.now, "statNow", "paper")}
  </section>`;
}

function syncBadge() {
  return IS_LIVE
    ? `<span class="badge live">● ${esc(L("liveSync"))}</span>`
    : `<span class="badge">${esc(L("demoSync"))}</span>`;
}

function renderHome() {
  const path = ui.homePath || "friends";
  return shell(`
    <section class="hero">
      <h1>Party<br><span class="door-line">Door</span><span class="dot">.</span></h1>
      <img class="logo-big" src="assets/logo.svg" alt="">
      <p>${esc(L("tagline"))}</p>
      <p class="games-line">${GAMES.length} ${ui.lang === "bn" ? "টা গেম, একটা কোডেই সবাই ঢুকে যাবে" : "games, everyone in with one code"}</p>
    </section>
    ${statsStrip()}
    <h2 class="section">${esc(L("whoPlaying"))}</h2>
    <div class="seg-home" role="tablist">
      <button class="${path === "friends" ? "sel" : ""}" data-act="homePath" data-v="friends">${esc(L("friends"))}</button>
      <button class="${path === "partner" ? "sel" : ""}" data-act="homePath" data-v="partner">${esc(L("partner"))}</button>
    </div>
    <p class="path-sub">${esc(L(path === "partner" ? "partnerSub" : "friendsSub"))}</p>
    <h2 class="section">${esc(L("howPlaying"))}</h2>
    <div class="grid two">
      <button class="card" data-act="homeDevice" data-v="one">
        <span class="mark">${MARK.phone}</span><h3>${esc(L("onePhone"))}</h3><p>${esc(L("onePhoneSub"))}</p>
      </button>
      <button class="card" data-act="homeDevice" data-v="separate">
        <span class="mark coral">${MARK.phones}</span><h3>${esc(L("separate"))}</h3><p>${esc(L("separateSub"))}</p>
        <div class="meta">${syncBadge()}</div>
      </button>
    </div>
    <h2 class="section">${esc(L("joinRoom"))}</h2>
    <button class="card join-card" data-act="goJoin">
      <span class="mark">${MARK.door}</span><h3>${esc(L("joinRoom"))}</h3><p>${esc(L("joinSub"))}</p>
    </button>
  `);
}

function renderDevice() {
  return shell(`
    <button class="pill" data-act="home">← ${esc(L("back"))}</button>
    <h2 class="section">${esc(L("howPlaying"))}</h2>
    <div class="grid two">
      <button class="card" data-act="device" data-v="one">
        <span class="mark">${MARK.phone}</span><h3>${esc(L("onePhone"))}</h3><p>${esc(L("onePhoneSub"))}</p>
      </button>
      <button class="card" data-act="device" data-v="separate">
        <span class="mark coral">${MARK.phones}</span><h3>${esc(L("separate"))}</h3><p>${esc(L("separateSub"))}</p>
        <div class="meta">${syncBadge()}</div>
      </button>
    </div>
  `);
}

function gameCard(game, i = 0) {
  const players = game.min === game.max
    ? L("partnerOnly")
    : L("anyPlayers", { min: game.min, max: game.max });
  return `
    <button class="game-row" data-act="game" data-v="${game.id}">
      ${gameMark(game, i)}
      <span class="grow"><h3>${X(game.name)}</h3><p>${esc(L(game.how))}</p></span>
      <span class="row-meta"><span class="mins">${esc(L("minutes", { n: game.mins }))}</span><span class="players">${esc(players)}</span></span>
    </button>`;
}

function renderShelf() {
  const games = GAMES.filter((g) => g.paths.includes(ui.path));
  const moods = ["bluff", "laugh", "know", "quick"];
  const moodName = { bluff: "moodBluff", laugh: "moodLaugh", know: "moodKnow", quick: "moodQuick" };
  let inner = `<button class="pill" data-act="backDevice">← ${esc(L("back"))}</button>
    <h2 class="section">${esc(L("pickGame"))}</h2>`;
  for (const mood of moods) {
    const list = games.filter((g) => g.mood === mood);
    if (!list.length) continue;
    inner += `<h2 class="section">${esc(L(moodName[mood]))}</h2><div class="shelf">${list.map(gameCard).join("")}</div>`;
  }
  inner += `<h2 class="section">${esc(L("comingSoon"))}</h2><div class="shelf">` +
    COMING_SOON.map((g, i) => `
      <div class="game-row soon">${gameMark(g, i + 1)}
      <span class="grow"><h3>${X(g.name)}</h3></span>
      <span class="tag coral">${esc(L("comingSoon"))}</span></div>`).join("") +
    `</div>`;
  return shell(inner);
}

function avatarPicker(selected, actName, index = "") {
  return `<div class="avatars">` + AVATARS.map((a) =>
    `<button type="button" class="${a === selected ? "sel" : ""}" data-act="${actName}" data-v="${a}" data-i="${index}">${a}</button>`
  ).join("") + `</div>`;
}

function renderOneSetup() {
  const game = gameById(ui.gameId);
  const need = ui.path === "partner" ? 2 : game.min;
  const rows = ui.names.map((row, i) => `
    <div class="card" style="margin-bottom:12px">
      <div class="field" style="margin-top:0">
        <label>${esc(L("yourName"))} ${i + 1}</label>
        <input class="input" data-name-input="${i}" maxlength="18" value="${esc(row.name)}" placeholder="${esc(L("yourName"))}">
      </div>
      ${avatarPicker(row.avatar, "nameAvatar", i)}
      ${ui.names.length > need ? `<div class="btnrow"><button class="btn ghost" data-act="removeName" data-i="${i}">✕</button></div>` : ""}
    </div>`).join("");
  return shell(`
    <button class="pill" data-act="backShelf">← ${esc(L("back"))}</button>
    <div class="form-col">
    <h2 class="section">${X(game.name)}</h2>
    <p class="muted">${esc(L("addPlayers"))} · ${esc(L("needPlayers", { n: need }))}</p>
    ${rows}
    ${ui.path !== "partner" && ui.names.length < game.max
      ? `<button class="btn ghost block" data-act="addName">+ ${esc(L("addPlayer"))}</button>` : ""}
    <div class="btnrow"><button class="btn block" data-act="startOne">${esc(L("start"))} →</button></div>
    ${ui.error ? `<p class="error-box" style="margin-top:14px">${esc(ui.error)}</p>` : ""}
    </div>
  `);
}

function renderCreate() {
  const game = gameById(ui.gameId);
  const sizeOptions = [4, 6, 8, 10, 12].filter((n) => n >= game.min && n <= game.max);
  if (!sizeOptions.includes(game.max)) sizeOptions.push(game.max);
  const pickedSize = Number(ui.form.maxPlayers) || Math.min(8, game.max);
  return shell(`
    <button class="pill" data-act="backShelf">← ${esc(L("back"))}</button>
    <h2 class="section">${X(game.name)}</h2>
    <div class="card">
      <div class="field" style="margin-top:0">
        <label>${esc(L("yourName"))}</label>
        <input class="input" id="createName" maxlength="18" value="${esc(ui.form.createName || "")}" placeholder="${esc(L("yourName"))}">
      </div>
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "avatar")}</div>
      ${ui.path === "partner" ? "" : `
      <div class="field">
        <label>${esc(L("maxPlayers"))}</label>
        <select class="input" id="maxPlayers">
          ${sizeOptions.map((n) => `<option ${n === pickedSize ? "selected" : ""}>${n}</option>`).join("")}
        </select>
      </div>`}
      <button class="btn block" data-act="createRoom" ${ui.busy ? "disabled" : ""}>${esc(ui.busy === "create" ? L("creating") : L("createRoom"))}</button>
      <p class="center" style="margin-top:12px">${syncBadge()}</p>
      ${ui.error ? `<p class="error-box" style="margin-top:12px">${esc(ui.error)}</p>` : ""}
    </div>
  `);
}

function renderJoin() {
  return shell(`
    <button class="pill" data-act="home">← ${esc(L("back"))}</button>
    <h2 class="section">${esc(L("joinRoom"))}</h2>
    <div class="card">
      <div class="center" style="margin-bottom:6px"><span class="mark door-mark">${MARK.door}</span></div>
      <div class="field" style="margin-top:0">
        <label>${esc(L("enterCode"))}</label>
        <input class="input code-input" id="joinCode" inputmode="numeric" maxlength="7"
          value="${esc(ui.form.joinCode || "")}" placeholder="000 000">
      </div>
      <div class="field">
        <label>${esc(L("yourName"))}</label>
        <input class="input" id="joinName" maxlength="18" value="${esc(ui.form.joinName || "")}" placeholder="${esc(L("yourName"))}">
      </div>
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "avatar")}</div>
      <button class="btn block" data-act="joinRoom" ${ui.busy ? "disabled" : ""}>${esc(ui.busy === "join" ? L("joining") : L("join"))}</button>
      <p class="center" style="margin-top:12px">${syncBadge()}</p>
      ${ui.error ? `<p class="error-box" style="margin-top:12px">${esc(ui.error)}</p>` : ""}
    </div>
  `);
}

function playersList(session, showScore = false, showKick = false) {
  return `<div class="players">` + session.players.map((p) => `
    <div class="player-row">
      <span class="avatar">${esc(p.avatar)}</span>
      <span class="name">${esc(p.name)}${p.id === ui.myId && session.device === "separate" ? " (" + esc(L("you")) + ")" : ""}</span>
      ${p.host ? `<span class="tag solid">${esc(L("host"))}</span>` : ""}
      ${showScore ? `<span class="score">${num(p.score)}</span>` : ""}
      ${showKick && ui.isHost && !p.host ? `<button class="kick" data-act="kick" data-v="${esc(p.id)}">${esc(L("kick"))}</button>` : ""}
    </div>`).join("") + `</div>`;
}

function feedBox(session) {
  const items = [...(session.feed || [])].slice(-30).reverse();
  return `
    <div class="card">
      <h3 style="margin-top:0">${esc(L("feed"))}</h3>
      <div class="feed">
        ${items.length ? items.map((f) => `
          <div class="feed-item"><span>${esc(f.icon)}</span><span>${esc(ui.lang === "bn" ? f.bn : f.en)}</span></div>`).join("")
          : `<p class="muted">${esc(L("noFeed"))}</p>`}
      </div>
      ${session.device === "separate" ? `
      <div class="reacts">
        ${["🔥", "😂", "❤️", "👏", "😱"].map((e) => `<button data-act="react" data-v="${e}">${e}</button>`).join("")}
      </div>` : ""}
    </div>`;
}

function scoreBox(session) {
  const sorted = sortedPlayers(session.players);
  return `
    <div class="card">
      <h3 style="margin-top:0">${esc(L("scoreboard"))}</h3>
      <div class="players">
        ${sorted.map((p) => `
          <div class="player-row"><span class="avatar">${esc(p.avatar)}</span>
          <span class="name">${esc(p.name)}</span><span class="score">${num(p.score)}</span></div>`).join("")}
      </div>
      ${session.path === "partner" && session.compat.total ? `
        <p class="center muted" style="margin-bottom:0">${esc(L("compatibility"))}: <b style="color:var(--marigold)">${compatibility(session.compat.matches, session.compat.total)}%</b>
        · ${esc(L("streak"))}: ${num(session.streak)}</p>` : ""}
    </div>`;
}

function sideColumn(session) {
  return `<div style="display:flex;flex-direction:column;gap:16px">${scoreBox(session)}${feedBox(session)}</div>`;
}

function renderLobby() {
  const s = ui.session;
  const game = gameById(s.gameId);
  const canStart = s.players.length >= (s.path === "partner" ? 2 : game.min);
  return shell(`
    <div class="layout">
      <div class="card center">
        ${gameMark(game)}
        <h2 style="margin:6px 0">${X(game.name)}</h2>
        <p class="muted" style="margin:0">${esc(L("roomCode"))}</p>
        <div class="code-big">${esc(formatCode(s.code))}</div>
        <p class="muted">${esc(L("shareCode"))}</p>
        ${syncBadge()}
        ${s.device === "separate" && !me() ? `<p class="error-box" style="margin-top:14px">${esc(L("waitingHost"))}</p>` : ""}
        <h3 style="text-align:left">${esc(L("players"))} (${s.players.length}/${num(s.maxPlayers)})</h3>
        ${playersList(s, false, true)}
        <p class="muted">${s.path === "partner" && s.players.length < 2 ? esc(L("waitingPartner")) : esc(L("waitingPlayers"))}</p>
        ${ui.isHost
          ? `<button class="btn block" data-act="toConfig" ${canStart ? "" : "disabled"}>${esc(L("startGame"))}</button>
             ${canStart ? "" : `<p class="muted">${esc(L("minPlayers", { n: s.path === "partner" ? 2 : game.min }))}</p>`}`
          : `<p class="muted">${esc(L("hostStarts"))}</p>`}
        <div class="btnrow"><button class="btn ghost" data-act="leave">${esc(L("leave"))}</button></div>
      </div>
      ${sideColumn(s)}
    </div>
  `);
}

function seg(name, options, selected) {
  return `<div class="seg">` + options.map(([v, label]) =>
    `<button type="button" class="${String(selected) === String(v) ? "sel" : ""}" data-act="seg" data-name="${name}" data-v="${v}">${esc(label)}</button>`
  ).join("") + `</div>`;
}

function renderConfig() {
  const s = ui.session;
  const game = gameById(s.gameId);
  const cfg = ui.form.config || (ui.form.config = {});
  const canEdit = s.device === "one" || ui.isHost;
  if (!canEdit) {
    return shell(`<div class="layout"><div class="card center">
      ${gameMark(game)}
      <h2>${X(game.name)}</h2><p class="muted">${esc(L("waitingHost"))}</p>
      ${playersList(s)}
    </div>${sideColumn(s)}</div>`);
  }
  let extra = "";
  if (s.gameId === "faking" || s.gameId === "maybe") {
    extra += `<div class="field"><label>${esc(L("clueMode"))}</label>
      ${seg("clueMode", [["speak", "" + L("speakMode")], ["type", L("typeMode")]], cfg.clueMode || "speak")}</div>`;
  }
  if (s.gameId === "faking") {
    extra += `<div class="field"><label>${esc(L("wordType"))}</label>
      ${seg("mode", [["word", L("wordMode")], ["location", L("locationMode")], ["number", L("numberMode")]], cfg.mode || "word")}</div>
      <div class="field"><label>${esc(L("pack"))}</label>
      ${seg("pack", [["bd", "BD"], ["global", "Global"], ["anime", "Anime"], ["custom", "Custom"]], cfg.pack || "bd")}</div>
      ${(cfg.pack === "custom") ? `<div class="field"><label>${esc(L("customWords"))}</label>
        <input class="input" id="customWords" value="${esc(cfg.customWords || ui.form.customWords || "")}" placeholder="cha, rickshaw, Eid"></div>` : ""}`;
  }
  if (s.gameId === "maybe" || s.gameId === "forehead") {
    const packs = s.gameId === "forehead"
      ? [["bd", "BD"], ["global", "Global"], ["anime", "Anime"], ["food", "Food"]]
      : [["bd", "BD"], ["global", "Global"], ["anime", "Anime"]];
    extra += `<div class="field"><label>${esc(L("pack"))}</label>
      ${seg("pack", packs, cfg.pack || "bd")}</div>`;
  }
  if (s.gameId === "truthdare") {
    const decks = s.path === "partner"
      ? [["sweet", "Sweet"], ["flirty", "Flirty"], ["bold", "Bold"]]
      : [["friends", "Friends"], ["family", "Family"], ["cousin", "Cousin Chaos"]];
    extra += `<div class="field"><label>${s.path === "partner" ? esc(L("intensity")) : esc(L("deck"))}</label>
      ${seg("deck", decks, cfg.deck || decks[0][0])}</div>
      ${s.path === "partner" ? `<p class="muted">${ui.lang === "bn" ? "দুইজনই রাজি হলেই লেভেলটা চলবে। সন্দেহ হলে নিচেরটা নাও।" : "Only pick a level both of you agree on. When unsure, pick lower."}</p>` : ""}`;
  }
  if (s.gameId === "wouldrather") {
    extra += `<div class="field"><label>${esc(L("deck"))}</label>
      ${seg("deck", [["sweet", "Sweet"], ["funny", "Funny"], ["flirty", "Flirty"], ["tenBut", "10 But…"], ["redFlag", "Red-Green Flags"]], cfg.deck || "sweet")}</div>`;
  }
  return shell(`
    <div class="layout">
      <div class="card">
        <div class="center">${gameMark(game)}
        <h2 style="margin:6px 0">${X(game.name)}</h2>
        <p class="muted">${esc(L(game.how))}</p></div>
        <div class="field"><label>${esc(L("rounds"))}</label>
          ${seg("rounds", [[1, "1"], [3, "3"], [5, "5"], [8, "8"]], cfg.rounds || 3)}</div>
        ${extra}
        <button class="btn block" data-act="applyConfig">${esc(L("start"))} →</button>
        ${ui.error ? `<p class="error-box" style="margin-top:14px">${esc(ui.error)}</p>` : ""}
      </div>
      ${sideColumn(s)}
    </div>
  `);
}

function lockedList(session, map, exceptId = "") {
  return `<div class="locked-list">` + session.players
    .filter((p) => p.id !== exceptId)
    .map((p) => `<span class="tag ${map && map[p.id] !== undefined ? "solid" : ""}">${esc(p.avatar)} ${esc(p.name)} ${map && map[p.id] !== undefined ? "✓" : "…"}</span>`)
    .join("") + `</div>`;
}

function passScreen(actor) {
  return `<div class="card pass-screen">
    <div style="font-size:52px">${esc(actor.avatar)}</div>
    <p class="muted" style="margin-bottom:0">${esc(L("passTo"))}</p>
    <div class="who">${esc(actor.name)}</div>
    <button class="btn marigold" data-act="passReady">${esc(L("tapWhenReady"))}</button>
  </div>`;
}

function secretBox(secretHtml) {
  return `<div class="secret-box" id="secretBox">
    <p class="muted" style="margin-top:0">${esc(L("yourSecret"))}</p>
    <div class="secret-text" id="secretText">••••••</div>
    <p class="muted" style="margin-bottom:0">${esc(L("holdReveal"))} · ${esc(L("releaseHide"))}</p>
    <template id="secretTpl">${secretHtml}</template>
  </div>`;
}

function mySecret(session, actor) {
  const d = session.data;
  if (session.device === "separate" && !ui.isHost && d.mySecret) return d.mySecret;
  return (d.secrets || {})[actor];
}

// on separate phones, let a player re-check their own secret mid-round
function secretReminder(session) {
  if (session.device !== "separate") return "";
  const secret = mySecret(session, ui.myId);
  if (!secret) return "";
  if (secret.mission) return secretBox("" + X(secret.mission));
  if (secret.faker) return secretBox("" + esc(L("youAreFaker")));
  if (secret.text) return secretBox("✓ " + X(secret.text));
  return "";
}

function roundHeader(session) {
  const game = gameById(session.gameId);
  return `<div class="center">
    <span class="badge">${X(game.name)}</span>
    <span class="badge">${esc(L("round"))} ${num(session.round)} ${esc(L("of"))} ${num(session.totalRounds)}</span>
    ${session.device === "separate" ? `<span class="badge">${esc(L("roomCode"))} ${esc(formatCode(session.code))}</span>` : ""}
  </div>`;
}

function nextButton(session) {
  const canNext = session.device === "one" || ui.isHost;
  return canNext
    ? `<div class="btnrow"><button class="btn block" data-act="next">${num(session.round) >= num(session.totalRounds) ? esc(L("results")) : esc(L("nextRound"))} →</button></div>`
    : `<p class="center muted">${esc(L("hostNext"))}</p>`;
}

function voteOptions(session, actor, targets, actName) {
  return `<div class="options">` + targets.map((p) =>
    `<button class="option" data-act="${actName}" data-v="${esc(p.id)}" ${p.id === actor ? "disabled style='opacity:.45'" : ""}>
      ${esc(p.avatar)} ${esc(p.name)}</button>`).join("") + `</div>`;
}

function bars(session, votes) {
  const tally = tallyVotes(votes || {});
  const max = Math.max(1, ...Object.values(tally).map((v) => num(v)));
  return session.players.map((p) => `
    <div class="bar-row">
      <div class="bar-label"><span>${esc(p.avatar)} ${esc(p.name)}</span><span>${num(tally[p.id])}</span></div>
      <div class="bar"><div style="width:${(num(tally[p.id]) / max) * 100}%"></div></div>
    </div>`).join("");
}

function resultHtml(session) {
  const d = session.data;
  const r = d.result || {};
  const name = (id, fallback) => esc(playerName(id) !== "?" ? playerName(id) : (fallback || "?"));
  switch (session.gameId) {
    case "faking":
      return `<div class="prompt">${r.caught ? esc(L("caughtFaker")) : esc(L("fakerEscaped"))}${r.tied && !r.caught ? " · " + esc(L("tie")) : ""}</div>
        <p class="center">${esc(L("fakerWas"))}: <b>${name(r.fakerId, r.fakerName)}</b><br>
        ${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.item)}</b>
        ${r.lastGuessRight ? "<br>" + (ui.lang === "bn" ? "শেষ আন্দাজে ধরে ফেলেছে!" : "Last guess saved the faker!") : ""}</p>${bars(session, r.votes)}`;
    case "maybe": {
      const label = { bothKnow: L("bothKnow"), oneFaking: L("oneFaking"), bothFaking: L("bothFaking") }[r.truth];
      return `<div class="prompt">${esc(label)}</div>
        <p class="center">${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.word)}</b>
        ${r.fakerId ? "<br>" + esc(L("fakerWas")) + ": <b>" + name(r.fakerId, r.fakerName) + "</b>" : ""}</p>`;
    }
    case "secret":
      return `<div class="prompt">${esc(L("results"))}</div>` + session.players.map((p) => {
        const claim = (r.claims || {})[p.id];
        const mission = (r.missions || {})[p.id] || ((d.secrets || {})[p.id] || {}).mission;
        return `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${esc(p.avatar)}</span>
          <span class="name">${esc(p.name)}<span class="sub muted" style="display:block;font-weight:600;font-size:13px">${mission ? X(mission) : ""}</span></span>
          <span>${claim ? (claim.counted ? "✅" : "❌") : "—"}</span></div>`;
      }).join("");
    case "forehead":
      return `<div class="prompt">${name(r.holderId, r.holderName)}: ${num(r.correctCount)} ${esc(L("correct"))}</div>`;
    case "bomb":
      return `<div class="prompt">${esc(L("exploded"))}</div>
        <p class="center"><b>${name(r.loserId, r.loserName)}</b> ${esc(L("bombHolder"))}<br><span class="muted">${X(r.category)}</span></p>`;
    case "justone":
      return `<div class="prompt">${r.right ? esc(L("correct")) : esc(L("miss"))}</div>
        <p class="center">${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.word)}</b><br>
        <span class="muted">${esc(L("yourGuess"))}: ${esc(r.guess || "")}</span></p>`;
    case "emoji":
      return `<div class="emoji-big">${esc((r.item && r.item.e) || "😀")}</div>
        <p class="center">${r.winnerId ? "<b>" + name(r.winnerId) + "</b> · " + esc(L("firstCorrect")) : esc(L("nobody"))}<br>
        ${esc(L("correctAnswer"))}: <b style="color:var(--marigold)">${X(r.item)}</b></p>`;
    case "caption":
      return `<div class="prompt">${X(r.prompt)}${r.tied ? " · " + esc(L("tie")) : ""}</div>` + (r.options || []).map((o) =>
        `<div class="player-row ${(r.winnerIds || []).includes(o.id) ? "winner" : ""}" style="margin-bottom:8px"><span class="avatar">${playerAvatar(o.id)}</span>
         <span class="name">${esc(o.text)}<span class="sub muted" style="display:block;font-size:13px">${name(o.id, o.name)}</span></span>
         <span class="score">${num(tallyVotes(r.votes)[o.id])}</span></div>`).join("");
    case "lie":
      return `<div class="prompt">${X(r.prompt.q)}</div>
        <p class="center">${esc(L("realAnswer"))}: <b style="color:var(--marigold)">${X(r.prompt.a)}</b></p>` +
        (r.options || []).map((o) =>
          `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${o.real ? "✓" : playerAvatar(o.id)}</span>
           <span class="name">${o.real ? X(r.prompt.a) : esc(o.text)}<span class="sub muted" style="display:block;font-size:13px">${o.real ? esc(L("real")) : name(o.id, o.name)}</span></span>
           <span class="score">${num(tallyVotes(r.votes)[o.id])}</span></div>`).join("");
    case "mostlikely": {
      const winners = (r.winnerIds && r.winnerIds.length ? r.winnerIds : [r.winnerId]).filter(Boolean);
      return `<div class="prompt">${X(r.prompt)}${r.tied ? " · " + esc(L("tie")) : ""}</div>
        <p class="center"><b style="color:var(--marigold)">${winners.map((id) => name(id)).join(" · ")}</b></p>${bars(session, r.votes)}`;
    }
    case "truthdare":
      return `<div class="prompt">${name(r.currentId)}</div>
        <p class="center" style="font-size:19px">${X(r.card)}</p>
        <p class="center">${r.done ? "✓ " + esc(L("done")) : esc(L("skip"))}</p>`;
    case "twotruths":
      return `<div class="prompt">${name(r.subjectId, r.subjectName)}${r.tied ? " · " + esc(L("tie")) : ""}</div>` + (r.statements || []).map((s, i) =>
        `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${i === r.lieIndex ? "✕" : "✓"}</span>
         <span class="name">${esc(s)}</span>
         <span class="score">${num(Object.values(r.votes || {}).filter((v) => v === i).length)}</span></div>`).join("");
    case "knowme": {
      const [a, b] = session.players;
      const sub = r.submissions || {};
      const row = (p, other) => `
        <div class="card" style="margin-bottom:10px">
          <b>${esc(p.avatar)} ${esc(p.name)}</b> ${r.right[p.id] ? esc(L("match")) : esc(L("miss"))}
          <p class="muted" style="margin:8px 0 2px">${esc(L("yourAnswer"))}: <b style="color:var(--paper)">${esc(sub[p.id]?.answer || "")}</b></p>
          <p class="muted" style="margin:2px 0">${esc(L("yourGuessOfThem"))}: <b style="color:var(--paper)">${esc(sub[p.id]?.guess || "")}</b></p>
          <p class="muted" style="margin:2px 0">${esc(L("partnerAnswer"))}: <b style="color:var(--marigold)">${esc(sub[other.id]?.answer || "")}</b></p>
        </div>`;
      return `<div class="prompt">${X(r.prompt)}</div>${row(a, b)}${row(b, a)}
        <p class="center muted">${esc(L("compatibility"))}: <b style="color:var(--marigold)">${compatibility(session.compat.matches, session.compat.total)}%</b></p>`;
    }
    case "deeptalk":
      return `<div class="prompt">${X(r.prompt)}</div>` + session.players.map((p) =>
        `<div class="card" style="margin-bottom:10px"><b>${esc(p.avatar)} ${esc(p.name)}</b>
         <p style="margin:8px 0 0">${esc((r.submissions || {})[p.id] || "")}</p></div>`).join("");
    case "wouldrather": {
      const picks = r.submissions || {};
      return `<div class="prompt">${r.same ? esc(L("sameChoice")) : esc(L("diffChoice"))}</div>
        <div class="options">
          <div class="option ${Object.values(picks).includes("a") ? "sel" : ""}">A · ${X(r.prompt.a)}</div>
          <div class="option ${Object.values(picks).includes("b") ? "sel" : ""}">B · ${X(r.prompt.b)}</div>
        </div>
        <p class="center muted">${session.players.map((p) => esc(p.name) + ": " + String(picks[p.id] || "").toUpperCase()).join(" · ")}
        <br>${esc(L("streak"))}: ${num(session.streak)} · ${esc(L("compatibility"))}: ${compatibility(session.compat.matches, session.compat.total)}%</p>`;
    }
    case "whoami":
      return `<div class="prompt">${r.right ? esc(L("correct")) : esc(L("wrongGuess"))}</div>
        <p class="center">${name(r.turnId, r.turnName)} · ${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.card)}</b><br>
        <span class="muted">${esc(L("questionsLeft"))}: ${num(r.questions)}</span></p>`;
    default:
      return `<div class="prompt">${esc(L("results"))}</div>`;
  }
}

function inputBlock(id, label, placeholder, buttonLabel, actName, textarea = false) {
  const val = esc(ui.form[id] || "");
  return `<div class="field"><label>${esc(label)}</label>
    ${textarea
      ? `<textarea class="input" id="${id}" rows="3" maxlength="400" placeholder="${esc(placeholder)}">${val}</textarea>`
      : `<input class="input" id="${id}" maxlength="160" value="${val}" placeholder="${esc(placeholder)}">`}
  </div>
  <button class="btn block" data-act="${actName}">${esc(buttonLabel)}</button>`;
}

function waitingBlock(session, map, exceptId = "") {
  return `<p class="center muted">${esc(L("waitingOthers"))}</p>${lockedList(session, map, exceptId)}`;
}

function renderGameBody(session) {
  const d = session.data;
  const actor = actorId(session);
  const isActor = session.device === "one" || actor === ui.myId;
  const submitted = (map) => map && map[actor] !== undefined;

  if (d.phase === "roundEnd") {
    return `<div class="card">${roundHeader(session)}${resultHtml(session)}${nextButton(session)}</div>`;
  }

  switch (session.gameId) {
    case "faking":
    case "maybe": {
      if (d.phase === "secret") {
        if (session.device === "separate" && d.ready[ui.myId]) {
          return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.ready)}</div>`;
        }
        const secret = mySecret(session, actor);
        if (!secret || (secret.faker === false && !secret.text)) {
          return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.ready)}</div>`;
        }
        const html = secret.faker
          ? (session.gameId === "faking" && d.mode === "number"
              ? `${X(secret.text)}<br><small>${esc(L("youAreFaker"))}</small>`
              : `${esc(L("youAreFaker"))}`)
          : `✓ ${X(secret.text)}<br><small>${esc(L("youKnow"))}</small>`;
        return `<div class="card">${roundHeader(session)}
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          ${secretBox(html)}
          <div class="btnrow"><button class="btn block" data-act="ready">${esc(L("ready"))}</button></div>
          ${lockedList(session, d.ready)}</div>`;
      }
      if (d.phase === "clues") {
        const clues = Object.entries(d.submissions || {});
        let inner = `<div class="card">${roundHeader(session)}
          <div class="prompt"> ${esc(L("clueFeed"))}</div>
          ${clues.map(([id, text]) => `<div class="feed-item" style="margin-bottom:8px"><span>${playerAvatar(id)}</span><span><b>${esc(playerName(id))}:</b> ${esc(text)}</span></div>`).join("")}`;
        if (!submitted(d.submissions)) {
          inner += inputBlock("clueInput", L("yourClue"), L("typeHere"), L("submitClue"), "sendClue");
        } else inner += waitingBlock(session, d.submissions);
        return inner + `</div>`;
      }
      if (d.phase === "discuss") {
        const canMove = session.device === "one" || ui.isHost;
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${esc(L("discuss"))}</div>
          <div class="timer" id="discussTimer">1:30</div>
          ${secretReminder(session)}
          ${lockedList(session, Object.fromEntries(session.players.map((p) => [p.id, 1])))}
          ${canMove ? `<button class="btn block" data-act="toVote">${esc(L("vote"))} →</button>` : `<p class="muted">${esc(L("waitingHost"))}</p>`}
        </div>`;
      }
      if (d.phase === "vote") {
        if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes)}</div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${ui.lang === "bn" ? "কে ফাঁকি দিচ্ছে?" : "Who is faking?"}</div>
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          ${secretReminder(session)}
          ${voteOptions(session, actor, session.players, "votePlayer")}
          ${lockedList(session, d.votes)}</div>`;
      }
      if (d.phase === "call") {
        if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes)}</div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${esc(L("callPartner"))}</div>
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          <div class="options">
            <button class="option" data-act="call" data-v="faking">${esc(L("faking"))}</button>
            <button class="option" data-act="call" data-v="real">✓ ${esc(L("real"))}</button>
          </div>${lockedList(session, d.votes)}</div>`;
      }
      if (d.phase === "lastGuess") {
        const amFaker = session.device === "one" || !!(mySecret(session, ui.myId) || {}).faker;
        if (!amFaker) return `<div class="card center">${roundHeader(session)}<div class="prompt">${esc(L("caughtFaker"))}</div><p class="muted">${esc(L("waitingOthers"))}</p></div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${esc(L("lastGuess"))}</div>
          ${inputBlock("guessInput", L("yourGuess"), L("typeHere"), L("guess"), "lastGuess")}</div>`;
      }
      break;
    }
    case "secret": {
      if (d.phase === "secret") {
        if (session.device === "separate" && d.ready[ui.myId]) {
          return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.ready)}</div>`;
        }
        const secret = mySecret(session, actor);
        if (!secret || !secret.mission) {
          return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.ready)}</div>`;
        }
        return `<div class="card">${roundHeader(session)}
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          ${secretBox("" + X(secret.mission))}
          <p class="center muted">${esc(L("secretMissionHelp"))}</p>
          <div class="btnrow"><button class="btn block" data-act="ready">${esc(L("ready"))}</button></div>
          ${lockedList(session, d.ready)}</div>`;
      }
      const claims = d.claims || {};
      const canEnd = session.device === "one" || ui.isHost;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">${esc(L("secretHelp"))}</div>
        ${secretReminder(session)}
        ${session.players.map((p) => {
          const claim = claims[p.id];
          return `<div class="player-row" style="margin-bottom:8px">
            <span class="avatar">${esc(p.avatar)}</span><span class="name">${esc(p.name)}</span>
            ${claim ? `<span class="tag ${claim.status === "settled" ? "solid" : "coral"}">${claim.status === "settled" ? (claim.counted ? "✅" : "❌") : "🙋"}</span>` : ""}
          </div>
          ${claim && claim.status === "pending" && p.id !== actor && session.device === "separate"
            ? `<button class="btn ghost block" data-act="caught" data-v="${esc(p.id)}" style="margin-bottom:8px">${esc(L("caught"))} — ${esc(p.name)}</button>` : ""}
          ${!claim && session.device === "one"
            ? `<button class="btn ghost block" data-act="claim" data-v="${esc(p.id)}" style="margin-bottom:8px">${esc(p.name)} — ${esc(L("claim"))}</button>` : ""}
          ${claim && claim.status !== "settled" && (session.device === "one" || p.id !== ui.myId)
            ? `<div class="btnrow" style="margin:0 0 10px">
                 <button class="btn marigold" data-act="settle" data-v="${esc(p.id)}" data-counted="1">✓ ${esc(L("missionDone"))}</button>
                 <button class="btn ghost" data-act="settle" data-v="${esc(p.id)}" data-counted="0">❌ ${esc(L("missionCaught"))}</button>
               </div>` : ""}`;
        }).join("")}
        ${session.device === "separate" && !claims[actor] ? `<button class="btn block" data-act="claim">${esc(L("claim"))}</button>` : ""}
        ${canEnd ? `<div class="btnrow"><button class="btn plum block" data-act="endMissions">${esc(L("results"))} →</button></div>` : ""}
      </div>`;
    }
    case "forehead": {
      const holder = session.players.find((p) => p.id === d.holderId) || {};
      const iAmHolder = session.device === "separate" && ui.myId === d.holderId;
      const word = session.device === "one" || ui.isHost ? d.word : (mySecret(session, ui.myId) || {}).word;
      return `<div class="card center">${roundHeader(session)}
        <p class="muted">${esc(holder.avatar || "")} ${esc(holder.name || "")} · ${esc(L("foreheadHelp"))}</p>
        ${iAmHolder
          ? `<div class="compat-big">?</div><p class="muted">${ui.lang === "bn" ? "কার্ডটা তোমার কপালে। বাকিরা ক্লু দিচ্ছে!" : "The card is on your forehead. Listen to the clues!"}</p>`
          : `<div class="prompt" style="font-size:clamp(36px,9vw,56px)">${word ? X(word) : "…"}</div>`}
        <div class="timer" id="gameTimer">1:00</div>
        <p class="muted">${esc(L("correct"))}: <b style="color:var(--marigold)">${num(d.correctCount)}</b></p>
        ${session.device === "one" || ui.myId === (session.players.find((p) => p.id !== d.holderId) || {}).id ? `
        <div class="btnrow">
          <button class="btn marigold" data-act="foreCorrect">✓ ${esc(L("correct"))}</button>
          <button class="btn ghost" data-act="forePass">${esc(L("pass"))}</button>
        </div>` : ""}
      </div>`;
    }
    case "bomb": {
      const holder = session.players.find((p) => p.id === d.holderId) || {};
      const iHold = session.device === "one" || ui.myId === d.holderId;
      return `<div class="card center">${roundHeader(session)}
        <div class="compat-big" style="color:var(--coral)">!</div>
        <div class="prompt">${X(d.category)}</div>
        <p style="font-size:20px"><b>${esc(holder.avatar || "")} ${esc(holder.name || "")}</b> ${esc(L("bombHolder"))}</p>
        <p class="muted">${esc(L("bombHelp"))}</p>
        ${iHold ? `<button class="btn block" data-act="passBomb">${esc(L("passBomb"))}</button>` : `<p class="muted">${esc(L("waitingTurn"))}</p>`}
      </div>`;
    }
    case "justone": {
      if (d.phase === "clues") {
        if (actor === d.guesserId && session.device === "separate") {
          return `<div class="card center">${roundHeader(session)}<div class="prompt">☝️ ${esc(L("guesserIs"))}: ${esc(playerName(d.guesserId))}</div>${waitingBlock(session, d.submissions, d.guesserId)}</div>`;
        }
        if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.submissions, d.guesserId)}</div>`;
        const word = session.device === "one" || ui.isHost ? d.word : (mySecret(session, ui.myId) || {}).word;
        return `<div class="card">${roundHeader(session)}
          <p class="center muted">${esc(L("guesserIs"))}: <b>${esc(playerName(d.guesserId))}</b></p>
          <div class="prompt">${word ? X(word) : "…"}</div>
          ${inputBlock("clueInput", L("clueOneWord"), L("typeHere"), L("submitClue"), "sendClue")}
          ${lockedList(session, d.submissions, d.guesserId)}</div>`;
      }
      if (d.phase === "guess") {
        const clues = (d.surviving || []).map((c) => `<span class="tag solid" style="font-size:16px;padding:8px 16px">${esc(c.text)}</span>`).join(" ");
        const cancelled = d.cancelledCount
          ? `<p class="center muted">${esc(L("cluesCancelled"))}: ${num(d.cancelledCount)}</p>` : "";
        const amGuesser = session.device === "one" || ui.myId === d.guesserId;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">☝️ ${esc(L("guesserIs"))}: ${esc(playerName(d.guesserId))}</div>
          <div class="center" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">${clues || "<span class='muted'>—</span>"}</div>
          ${cancelled}
          ${amGuesser ? inputBlock("guessInput", L("yourGuess"), L("typeHere"), L("guess"), "justGuess") : `<p class="center muted">${esc(L("waitingTurn"))}</p>`}
        </div>`;
      }
      break;
    }
    case "emoji": {
      const wrongNote = d.lastWrong === actor ? `<p class="center" style="color:var(--marigold);font-weight:800">${esc(L("tryAgain"))}</p>` : "";
      return `<div class="card">${roundHeader(session)}
        <div class="emoji-big">${esc((d.item && d.item.e) || "😀")}</div>
        <p class="center muted">${esc(L("emojiHelp"))}${session.device === "one" ? " · " + esc(playerName(actor)) : ""}</p>
        ${wrongNote}
        ${inputBlock("guessInput", L("yourGuess"), L("typeHere"), L("guess"), "emojiGuess")}
        ${session.device === "one" || ui.isHost ? `<div class="btnrow"><button class="btn ghost block" data-act="revealEmoji">${esc(L("reveal"))}</button></div>` : ""}
      </div>`;
    }
    case "caption":
    case "lie": {
      if (d.phase === "input") {
        if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt.q || d.prompt)}</div>${waitingBlock(session, d.submissions)}</div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${X(d.prompt.q || d.prompt)}</div>
          ${inputBlock("answerInput", L("writeAnswer"), L("typeHere"), L("locked"), "submitAnswer")}
          ${lockedList(session, d.submissions)}</div>`;
      }
      if (d.phase === "vote") {
        if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes)}</div>`;
        const ownIndex = (mySecret(session, actor) || {}).optionIndex;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${X(d.prompt.q || d.prompt)}</div>
          <p class="center muted">${esc(L(session.gameId === "lie" ? "voteReal" : "voteFunniest"))}</p>
          <div class="options">${(d.options || []).map((o, i) =>
            `<button class="option" data-act="voteOption" data-v="${i}" ${i === ownIndex ? "disabled style='opacity:.45'" : ""}>${typeof o.text === "string" ? esc(o.text) : X(o.text)}</button>`).join("")}</div>
          ${lockedList(session, d.votes)}</div>`;
      }
      break;
    }
    case "mostlikely": {
      if (d.phase === "hostPick") {
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${X(d.prompt)}</div>
          <p class="center muted">${ui.lang === "bn" ? "সবাই আঙুল দিয়ে দেখাও! হোস্ট জয়ীকে ট্যাপ করো।" : "Everyone point! Host taps the winner."}</p>
          ${voteOptions(session, "", session.players, "hostPick")}</div>`;
      }
      if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div>${waitingBlock(session, d.votes)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">${X(d.prompt)}</div>
        <p class="center muted">${esc(L("voteMostLikely"))}</p>
        ${voteOptions(session, "", session.players, "votePlayer")}
        ${lockedList(session, d.votes)}</div>`;
    }
    case "truthdare": {
      if (d.phase === "spin") {
        const canSpin = session.device === "one" || ui.isHost;
        return `<div class="card center">${roundHeader(session)}
          <div class="wheel ${ui.spinning ? "spinning" : ""}">?</div>
          ${canSpin ? `<button class="btn block" data-act="spin">${esc(L("spin"))}</button>` : `<p class="muted">${esc(L("waitingHost"))}</p>`}
        </div>`;
      }
      if (d.phase === "choose") {
        const mine = session.device === "one" || ui.myId === d.currentId;
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${playerAvatar(d.currentId)} ${esc(playerName(d.currentId))}</div>
          ${mine ? `<div class="options">
            <button class="option" data-act="tdChoose" data-v="truth"> ${esc(L("truth"))}</button>
            <button class="option" data-act="tdChoose" data-v="dare"> ${esc(L("dare"))}</button>
          </div>` : `<p class="muted">${esc(L("waitingTurn"))}</p>`}
        </div>`;
      }
      if (d.phase === "card") {
        const mine = session.device === "one" || ui.myId === d.currentId || ui.isHost;
        return `<div class="card center">${roundHeader(session)}
          <span class="badge">${d.choice === "dare" ? " " + esc(L("dare")) : " " + esc(L("truth"))} · ${esc(playerName(d.currentId))}</span>
          <div class="prompt">${X(d.card)}</div>
          ${mine ? `<div class="btnrow">
            <button class="btn marigold" data-act="tdDone" data-v="1">✓ ${esc(L("done"))}</button>
            <button class="btn ghost" data-act="tdDone" data-v="0">${esc(L("skip"))}</button>
          </div>` : `<p class="muted">${esc(L("waitingTurn"))}</p>`}
        </div>`;
      }
      break;
    }
    case "twotruths": {
      if (d.phase === "subjectInput") {
        const mine = session.device === "one" || ui.myId === d.subjectId;
        if (!mine) return `<div class="card center">${roundHeader(session)}<div class="prompt">${esc(playerName(d.subjectId))}</div><p class="muted">${esc(L("waitingTurn"))}</p></div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${esc(playerName(d.subjectId))}</div>
          <p class="center muted">${esc(L("twoTruthsHelp"))}</p>
          ${[0, 1, 2].map((i) => `
            <div class="field"><label>${esc(L("statement"))} ${i + 1}</label>
              <input class="input" id="stmt${i}" maxlength="120" value="${esc(ui.form["stmt" + i] || "")}">
              <label class="checkline"><input type="radio" name="lieIndex" value="${i}" ${String(ui.form.lieIndex ?? "0") === String(i) ? "checked" : ""}> ${esc(L("thisIsLie"))}</label>
            </div>`).join("")}
          <button class="btn block" data-act="submitStatements">${esc(L("locked"))}</button>
        </div>`;
      }
      if (d.phase === "vote") {
        if (actor === d.subjectId && session.device === "separate") {
          return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes, d.subjectId)}</div>`;
        }
        if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes, d.subjectId)}</div>`;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${esc(L("voteLie"))}</div>
          <p class="center muted">${esc(L("subjectIs"))} ${esc(playerName(d.subjectId))}</p>
          <div class="options">${(d.statements || []).map((s, i) =>
            `<button class="option" data-act="voteStatement" data-v="${i}">${esc(s)}</button>`).join("")}</div>
          ${lockedList(session, d.votes, d.subjectId)}</div>`;
      }
      break;
    }
    case "knowme": {
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div><p class="center muted">${esc(L("answerLocked"))}</p>${lockedList(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">${X(d.prompt)}</div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("knowMeHelp"))}</p>
        <div class="field"><label>${esc(L("yourAnswer"))}</label>
          <input class="input" id="knowAnswer" maxlength="120" value="${esc(ui.form.knowAnswer || "")}"></div>
        <div class="field"><label>${esc(L("guessTheirs"))}</label>
          <input class="input" id="knowGuess" maxlength="120" value="${esc(ui.form.knowGuess || "")}"></div>
        <button class="btn block" data-act="submitKnow">${esc(L("locked"))}</button>
        ${lockedList(session, d.submissions)}</div>`;
    }
    case "deeptalk": {
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div><p class="center muted">${esc(L("answerLocked"))}</p>${lockedList(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        ${d.daily ? `<p class="center"><span class="badge gold">${esc(L("dailyQuestion"))}</span></p>` : ""}
        <div class="prompt">${X(d.prompt)}</div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("deepHelp"))}</p>
        ${inputBlock("deepInput", L("yourAnswer"), L("typeHere"), L("locked"), "submitDeep", true)}
        ${lockedList(session, d.submissions)}</div>`;
    }
    case "wouldrather": {
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<p class="center muted">${esc(L("answerLocked"))}</p>${lockedList(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">⚖️ ${esc(L("ratherHelp"))}</div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
        <div class="options">
          <button class="option" data-act="ratherPick" data-v="a">A · ${X(d.prompt.a)}</button>
          <button class="option" data-act="ratherPick" data-v="b">B · ${X(d.prompt.b)}</button>
        </div>${lockedList(session, d.submissions)}</div>`;
    }
    case "whoami": {
      const turn = session.players.find((p) => p.id === d.turnId) || {};
      // only other phones privately get the turn card. on one phone
      // it stays hidden, the others just answer out loud / tap yes-no
      const card = ui.isHost && session.device === "separate"
        ? (d.cards || {})[d.turnId]
        : (mySecret(session, ui.myId) || {}).card;
      const iAmTurn = session.device === "one" || ui.myId === d.turnId;
      const eliminated = new Set(d.eliminated || []);
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">❓ ${esc(turn.avatar || "")} ${esc(turn.name || "")}</div>
        ${session.device === "one" || ui.myId === d.turnId
          ? `<p class="center muted">${ui.lang === "bn" ? "কার্ডটা বাকিরা জানে, যার পালা সে না। প্রশ্ন করো!" : "Everyone else knows the card. Ask questions!"}</p>`
          : `<p class="center"><span class="badge gold">${esc(L("yourCard"))}: ${card ? X(card) : "…"}</span></p>`}
        <div class="feed" style="margin-bottom:12px">
          ${(d.questions || []).map((q) => `<div class="feed-item"><span>❓</span><span>${esc(q.text)} ${q.answer ? "— <b>" + esc(q.answer === "yes" ? L("yes") : L("no")) + "</b>" : ""}</span></div>`).join("")}
        </div>
        ${iAmTurn ? `
          ${inputBlock("questionInput", L("askQuestion"), L("typeHere"), L("submit"), "askQuestion")}
          <h3>${esc(L("guessCard"))}</h3>
          <div class="board">${(d.board || []).map((c) => `
            <button class="${eliminated.has(normalize(c.en)) ? "out" : ""}" data-act="boardCard" data-v="${esc(c.en)}">
              ${X(c)}<small>${X(c.tag)}</small></button>`).join("")}</div>
          <p class="center muted">${ui.lang === "bn" ? "কার্ডে ট্যাপ = আন্দাজ। লম্বা চাপ দিলে বাদ।" : "Tap a card to guess it. Long-press to cross one out."}</p>
          ${session.device === "one" ? `<div class="btnrow">
            <button class="btn marigold" data-act="answerYN" data-v="yes">✓ ${esc(L("yes"))}</button>
            <button class="btn ghost" data-act="answerYN" data-v="no">❌ ${esc(L("no"))}</button>
          </div>` : ""}
          <div class="btnrow"><button class="btn ghost block" data-act="giveUp">${esc(L("reveal"))}</button></div>
        ` : `
          <p class="center muted">${esc(L("askFirst"))}</p>
          ${ui.myId === (session.players.find((p) => p.id !== d.turnId) || {}).id ? `<div class="btnrow">
            <button class="btn marigold" data-act="answerYN" data-v="yes">✓ ${esc(L("yes"))}</button>
            <button class="btn ghost" data-act="answerYN" data-v="no">❌ ${esc(L("no"))}</button>
          </div>` : ""}
          <div class="board" style="margin-top:14px">${(d.board || []).map((c) => `
            <button class="${eliminated.has(normalize(c.en)) ? "out" : ""}" disabled>${X(c)}<small>${X(c.tag)}</small></button>`).join("")}</div>
        `}
      </div>`;
    }
  }
  return `<div class="card center">${roundHeader(session)}<p class="muted">${esc(L("waitingOthers"))}</p></div>`;
}

function renderPlay() {
  const s = ui.session;
  let body;
  const actor = currentActor(s);
  const passKey = actor ? [s.round, s.data.phase, actor.id, Object.keys(s.data.submissions || {}).length, Object.keys(s.data.votes || {}).length, Object.keys(s.data.ready || {}).length].join("-") : "";
  if (s.device === "one" && actor && PRIVATE_PHASES.includes(s.data.phase) && ui.passKey !== passKey) {
    body = passScreen(actor);
    ui.pendingPassKey = passKey;
  } else {
    body = renderGameBody(s);
  }
  return shell(`<div class="layout"><div>${body}
    <div class="btnrow"><button class="btn ghost" data-act="leave">${esc(L("leave"))}</button></div>
  </div>${sideColumn(s)}</div>`);
}

function renderResults() {
  const s = ui.session;
  const sorted = sortedPlayers(s.players);
  const medals = ["1", "2", "3"];
  const topScore = sorted.length ? num(sorted[0].score) : 0;
  const winners = sorted.filter((p) => num(p.score) === topScore);
  const short = s.players.length < minPlayers(s);
  const compat = s.path === "partner" && s.compat.total
    ? `<div class="compat-big">${compatibility(s.compat.matches, s.compat.total)}%</div>
       <p class="center muted">${esc(L("compatibility"))}</p>` : "";
  return shell(`
    <div class="layout">
      <div class="card reveal">
        <div class="center">
        <h2 style="margin:6px 0">${esc(L("results"))}</h2>
        <p class="muted">${esc(L("winner"))}${winners.length > 1 ? " · " + esc(L("tie")) : ""}: <b style="color:var(--marigold)">${winners.map((p) => esc(p.name)).join(" · ")}</b></p></div>
        ${compat}
        <div class="podium">
          ${sorted.map((p, i) => `<div class="player-row ${num(p.score) === topScore ? "winner" : ""}">
            <span class="medal">${medals[i] || (i + 1)}</span>
            <span class="avatar">${esc(p.avatar)}</span><span class="name">${esc(p.name)}</span>
            <span class="score">${num(p.score)} ${esc(L("points"))}</span></div>`).join("")}
        </div>
        <div class="btnrow">
          ${s.device === "one" || ui.isHost ? `<button class="btn marigold" data-act="rematch">${esc(short ? L("backToLobby") : L("rematch"))}</button>` : ""}
          <button class="btn paper" data-act="downloadCard">${esc(L("downloadCard"))}</button>
          <button class="btn ghost" data-act="leave">${esc(L("home"))}</button>
        </div>
      </div>
      ${sideColumn(s)}
    </div>
  `);
}

function render() {
  const root = $("#app");
  if (ui.session) sanitizeSessionNumbers(ui.session);
  document.documentElement.lang = ui.lang;
  let html = "";
  if (ui.session) {
    if (ui.session.phase === "lobby") html = renderLobby();
    else if (ui.session.phase === "config") html = renderConfig();
    else if (ui.session.phase === "results") html = renderResults();
    else html = renderPlay();
  } else if (ui.screen === "device") html = renderDevice();
  else if (ui.screen === "shelf") html = renderShelf();
  else if (ui.screen === "oneSetup") html = renderOneSetup();
  else if (ui.screen === "create") html = renderCreate();
  else if (ui.screen === "join") html = renderJoin();
  else html = renderHome();
  // a live update must not steal the keyboard mid-typing
  const active = document.activeElement;
  const focusId = active && active.id && /INPUT|TEXTAREA/.test(active.tagName) ? active.id : "";
  const caret = focusId && typeof active.selectionStart === "number" ? active.selectionStart : null;
  root.innerHTML = html;
  bindSecretBox();
  const scrollKey = ui.session
    ? [ui.session.phase, ui.session.data && ui.session.data.phase, num(ui.session.round), ui.session.gameId,
       ui.session.device === "one" ? ui.passKey + "|" + (ui.pendingPassKey || "") : ""].join("-")
    : ui.screen;
  if (ui.scrollKey && scrollKey !== ui.scrollKey) window.scrollTo(0, 0);
  ui.scrollKey = scrollKey;
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) {
      el.focus();
      if (caret !== null && el.setSelectionRange) {
        try { el.setSelectionRange(caret, caret); } catch {}
      }
    }
  }
}

function bindSecretBox() {
  const box = $("#secretBox");
  if (!box) return;
  const text = $("#secretText");
  const tpl = $("#secretTpl");
  const show = (e) => { e.preventDefault(); text.innerHTML = tpl.innerHTML; buzz(25); };
  const hide = () => { text.textContent = "••••••"; };
  box.addEventListener("pointerdown", show);
  box.addEventListener("pointerup", hide);
  box.addEventListener("pointerleave", hide);
  box.addEventListener("pointercancel", hide);
  box.addEventListener("contextmenu", (e) => e.preventDefault());
}

function resetToHome() {
  transport.clearPresence();
  transport.close();
  ui.session = null;
  ui.myId = "";
  ui.isHost = false;
  ui.screen = "home";
  ui.error = "";
  ui.passKey = "";
  render();
}

async function createRoom() {
  if (ui.busy) return;
  const name = cleanName(ui.form.createName || $("#createName")?.value);
  if (!name) { ui.error = L("nameFirst"); render(); return; }
  ui.busy = "create";
  ui.error = "";
  render();
  try {
    const host = newPlayer(name, ui.avatar, true);
    if (IS_LIVE) { await transport.auth(); host.uid = transport.uid; }
    const maxPlayers = ui.path === "partner" ? 2 : Number($("#maxPlayers")?.value || ui.form.maxPlayers || 8);
    let session = null;
    // a live room with this code, or an expired doc the rules
    // will not let us overwrite, just means try another code
    for (let i = 0; i < 8 && !session; i++) {
      const code = makeRoomCode();
      const existing = await transport.fetchRoom(code);
      if (existing && !roomExpired(existing)) continue;
      const candidate = newSession({ path: ui.path, device: "separate", gameId: ui.gameId, hostPlayer: host, code, maxPlayers });
      const res = await transport.create(candidate);
      if (res && res.ok === false) continue;
      session = candidate;
    }
    if (!session) throw new Error("no free room code");
    ui.session = session;
    ui.myId = host.id;
    ui.isHost = true;
    ui.error = "";
    transport.listen(session.code, null, hostOnAction, host.id);
    sessionStorage.setItem("pd_identity_" + session.code, JSON.stringify({ playerId: host.id, name }));
    saveHostSession();
    transport.heartbeat(session.players.length);
    blip(880); buzz(60);
  } catch (err) {
    console.error(err);
    ui.session = null;
    ui.error = L("syncError");
  }
  ui.busy = "";
  render();
}

function joinAttemptsBlocked() {
  const now = Date.now();
  const tries = JSON.parse(localStorage.getItem("pd_join_tries") || "[]").filter((x) => now - x < 60000);
  return tries.length >= 8;
}

function noteJoinTry() {
  const now = Date.now();
  const tries = JSON.parse(localStorage.getItem("pd_join_tries") || "[]").filter((x) => now - x < 60000);
  tries.push(now);
  localStorage.setItem("pd_join_tries", JSON.stringify(tries));
}

async function joinRoom() {
  if (ui.busy) return;
  const code = String(ui.form.joinCode || $("#joinCode")?.value || "").replace(/\D/g, "");
  const name = cleanName(ui.form.joinName || $("#joinName")?.value);
  if (!isValidCode(code)) { ui.error = L("wrongCode"); render(); return; }
  if (!name) { ui.error = L("nameFirst"); render(); return; }
  if (joinAttemptsBlocked()) { ui.error = L("tooManyTries"); render(); return; }
  ui.busy = "join";
  ui.error = "";
  render();
  const fail = (msg) => { ui.busy = ""; ui.error = msg; render(); };
  let room;
  try {
    room = await transport.fetchRoom(code);
  } catch (err) {
    console.error(err);
    fail(L("syncError"));
    return;
  }
  if (!room) { noteJoinTry(); fail(L("wrongCode")); return; }
  if (roomExpired(room)) { fail(L("roomExpired")); return; }

  const saved = JSON.parse(sessionStorage.getItem("pd_identity_" + code) || "null");
  const existing = saved && room.players.find((p) => p.id === saved.playerId);
  ui.path = room.path;
  ui.device = "separate";
  ui.gameId = room.gameId;
  ui.error = "";

  const onState = (state) => {
    if (ui.isHost) return; // host keeps its own full copy
    sanitizeSessionNumbers(state);
    const wasIn = ui.session && ui.session.players.some((p) => p.id === ui.myId);
    if (state.data && state.data.mySecret) {
      state.data.secrets = { ...(state.data.secrets || {}), [ui.myId]: state.data.mySecret };
    }
    ui.session = state;
    const stillIn = state.players.some((p) => p.id === ui.myId);
    if (wasIn && !stillIn) {
      resetToHome();
      toast(L("kicked"));
      return;
    }
    // the old host left and host duty landed on this phone
    if (stillIn && state.hostId === ui.myId && !ui.isHost) {
      ui.isHost = true;
      transport.listen(code, null, hostOnAction, ui.myId);
      toast(L("youAreHost"));
      // pick up the full room copy the old host left behind.
      // adoptHandover writes the room doc first, while the
      // handover doc still exists, then deletes it
      if (IS_LIVE) {
        adoptHandover(transport, code, ui.session, transport.uid)
          .then(({ session }) => { ui.session = session; saveHostSession(); render(); })
          .catch(() => {});
      } else {
        const full = JSON.parse(localStorage.getItem("pd_room_" + code) || "null");
        if (full && full.hostId === ui.myId) ui.session = full;
        transport.publish(ui.session);
        saveHostSession();
      }
    }
    render();
  };

  if (existing) {
    ui.myId = existing.id;
    ui.isHost = room.hostId === existing.id;
    if (ui.isHost) {
      // restore the host full copy when this phone has one
      const snapshot = JSON.parse(localStorage.getItem("pd_host_" + code) || "null");
      ui.session = snapshot && snapshot.players.some((p) => p.id === existing.id) ? snapshot : room;
      transport.listen(code, null, hostOnAction, ui.myId);
      transport.publish(ui.session);
    } else {
      // guests only ever hold public state plus their own secret
      const mine = room.data && room.data.secrets ? room.data.secrets[existing.id] : null;
      ui.session = publicSession(room);
      if (mine) {
        ui.session.data.mySecret = mine;
        ui.session.data.secrets = { [existing.id]: mine };
      }
      transport.listen(code, onState, null, ui.myId);
    }
    toast(L("rejoin"));
  } else {
    if (room.locked || room.phase !== "lobby") { fail(L("roomLocked")); return; }
    if (num(room.players.length) >= num(room.maxPlayers)) { fail(L("roomFull")); return; }
    const player = newPlayer(name, ui.avatar, false);
    try {
      if (IS_LIVE) { await transport.auth(); player.uid = transport.uid; }
    } catch (err) {
      console.error(err);
      fail(L("syncError"));
      return;
    }
    ui.session = publicSession(room);
    ui.myId = player.id;
    ui.isHost = false;
    sessionStorage.setItem("pd_identity_" + code, JSON.stringify({ playerId: player.id, name }));
    transport.code = code;
    transport.listen(code, onState, null, ui.myId);
    // host applies the join and publishes back
    setTimeout(() => transport.sendAction({ type: "join", playerId: player.id, player }), 60);
    toast(L("waitingHost"));
  }
  ui.busy = "";
  render();
}

function startOne() {
  const game = gameById(ui.gameId);
  const need = ui.path === "partner" ? 2 : game.min;
  const rows = ui.names.map((r) => ({ name: cleanName(r.name), avatar: r.avatar })).filter((r) => r.name);
  if (rows.length < need) { ui.error = L("needPlayers", { n: need }); render(); return; }
  const players = [];
  for (const row of rows) {
    const p = newPlayer(uniqueName(row.name, players), row.avatar, players.length === 0);
    players.push(p);
  }
  const session = newSession({ path: ui.path, device: "one", gameId: ui.gameId, hostPlayer: players[0], maxPlayers: game.max });
  session.players = players;
  session.phase = "config";
  session.locked = true;
  ui.session = session;
  ui.myId = players[0].id;
  ui.isHost = true;
  ui.error = "";
  ui.emojiTurn = 0;
  blip(880); buzz(60);
  render();
}

function downloadCard() {
  const s = ui.session;
  const sorted = sortedPlayers(s.players);
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  // flat poster: cobalt field, marigold door slab, coral wedge
  ctx.fillStyle = "#1d3fe0"; ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "#ffc531"; ctx.fillRect(756, 72, 252, 252);
  ctx.fillStyle = "#101e6e"; ctx.fillRect(828, 108, 108, 216);
  ctx.fillStyle = "#ff5a4e";
  ctx.beginPath(); ctx.moveTo(882, 108); ctx.lineTo(936, 324); ctx.lineTo(882, 324); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff7e8";
  ctx.beginPath(); ctx.arc(920, 208, 10, 0, 7); ctx.fill();
  ctx.textAlign = "left";
  ctx.font = "190px Anton, 'Archivo Black', Arial, sans-serif";
  ctx.fillStyle = "#fff7e8"; ctx.fillText("PARTY", 64, 252);
  ctx.fillStyle = "#ffc531"; ctx.fillText("DOOR", 64, 428);
  const doorW = ctx.measureText("DOOR").width;
  ctx.fillStyle = "#ff5a4e"; ctx.fillText(".", 64 + doorW, 428);
  ctx.font = "700 46px 'Hind Siliguri', system-ui, sans-serif";
  ctx.fillStyle = "#c9d2ff";
  ctx.fillText(pickText(ui.lang, gameById(s.gameId).name) + " · " + L("results"), 68, 516);
  let y = 600;
  if (s.path === "partner" && s.compat.total) {
    ctx.font = "150px Anton, 'Archivo Black', Arial, sans-serif";
    ctx.fillStyle = "#ffc531";
    ctx.fillText(compatibility(s.compat.matches, s.compat.total) + "%", 64, y + 90);
    ctx.font = "700 42px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = "#fff7e8";
    ctx.fillText(L("compatibility"), 68, y + 152);
    y += 230;
  }
  const step = Math.min(104, Math.floor((1180 - y) / Math.max(1, sorted.length)));
  for (const [i, p] of sorted.entries()) {
    const tiedTop = sorted.length && num(p.score) === num(sorted[0].score);
    if (tiedTop) { ctx.fillStyle = "#ffc531"; ctx.fillRect(48, y - step * 0.72, 984, step * 0.92); }
    ctx.font = "800 " + Math.min(58, Math.floor(step * 0.6)) + "px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = tiedTop ? "#101e6e" : "#fff7e8";
    ctx.fillText(`${i + 1}  ${p.avatar} ${p.name}`, 76, y);
    ctx.textAlign = "right";
    ctx.fillText(String(num(p.score)), 1004, y);
    ctx.textAlign = "left";
    y += step;
  }
  ctx.font = "700 40px 'Hind Siliguri', system-ui, sans-serif";
  ctx.fillStyle = "#c9d2ff";
  ctx.fillText(L("tagline"), 68, 1278);
  const a = document.createElement("a");
  a.download = "partydoor-result.png";
  a.href = canvas.toDataURL("image/png");
  a.click();
  blip(990);
}

const ACTIONS = {
  lang() {
    ui.lang = ui.lang === "bn" ? "en" : "bn";
    localStorage.setItem("pd_lang", ui.lang);
    render();
  },
  sound() {
    ui.sound = !ui.sound;
    localStorage.setItem("pd_sound", ui.sound ? "on" : "off");
    render();
  },
  async install() {
    if (ui.installPrompt) { ui.installPrompt.prompt(); ui.installPrompt = null; render(); }
  },
  home: resetToHome,
  path(el) { ui.path = el.dataset.v; ui.screen = "device"; render(); },
  homePath(el) { ui.homePath = el.dataset.v; render(); },
  homeDevice(el) { ui.path = ui.homePath || "friends"; ui.device = el.dataset.v; ui.screen = "shelf"; render(); },
  device(el) { ui.device = el.dataset.v; ui.screen = "shelf"; render(); },
  backDevice() { ui.screen = "device"; render(); },
  backShelf() { ui.screen = "shelf"; ui.error = ""; render(); },
  goJoin() { ui.screen = "join"; ui.error = ""; render(); },
  game(el) {
    ui.gameId = el.dataset.v;
    ui.error = "";
    ui.form.config = {};
    if (ui.device === "one") {
      const game = gameById(ui.gameId);
      const count = ui.path === "partner" ? 2 : Math.max(game.min, 3);
      ui.names = Array.from({ length: count }, (_, i) => ({ name: "", avatar: AVATARS[i % AVATARS.length] }));
      ui.screen = "oneSetup";
    } else ui.screen = "create";
    render();
  },
  avatar(el) { ui.avatar = el.dataset.v; render(); },
  nameAvatar(el) { ui.names[Number(el.dataset.i)].avatar = el.dataset.v; render(); },
  addName() { ui.names.push({ name: "", avatar: AVATARS[ui.names.length % AVATARS.length] }); render(); },
  removeName(el) { ui.names.splice(Number(el.dataset.i), 1); render(); },
  startOne,
  createRoom,
  joinRoom,
  async leave() {
    const session = ui.session;
    if (session && session.device === "separate") {
      if (ui.isHost) {
        const nextHost = session.players.find((p) => p.id !== ui.myId);
        if (nextHost) {
          const copy = JSON.parse(JSON.stringify(session));
          applyAction(copy, { type: "leave", playerId: ui.myId });
          try { await transport.handOver(copy, nextHost); } catch {}
        }
      }
      myAction("leave");
      sessionStorage.removeItem("pd_identity_" + session.code);
    }
    resetToHome();
  },
  kick(el) { myAction("kick", el.dataset.v); },
  toConfig() { myAction("toConfig"); },
  seg(el) {
    ui.error = "";
    ui.form.config = ui.form.config || {};
    // keep typed custom words when another setting is tapped
    const words = $("#customWords");
    if (words) ui.form.config.customWords = words.value;
    ui.form.config[el.dataset.name] = el.dataset.name === "rounds" ? Number(el.dataset.v) : el.dataset.v;
    render();
  },
  applyConfig() {
    const cfg = { ...(ui.form.config || {}) };
    cfg.rounds = cfg.rounds || 3;
    if ($("#customWords")) cfg.customWords = $("#customWords").value;
    else if (ui.form.customWords) cfg.customWords = ui.form.customWords;
    if (cfg.pack === "custom" && !parseCustomWords(cfg.customWords).length) {
      ui.error = L("customWordsError");
      render();
      return;
    }
    ui.error = "";
    ui.passKey = "";
    ui.emojiTurn = 0;
    myAction("config", cfg);
    if (ui.session && ui.session.phase === "play") {
      transport.bumpStat("played");
      transport.heartbeat(ui.session.players.length);
    }
    buzz(70);
  },
  passReady() { ui.passKey = ui.pendingPassKey; blip(700); render(); },
  react(el) { myAction("react", el.dataset.v); },
  ready() { act({ type: "ready", playerId: actorId(ui.session) }); },
  sendClue() {
    const value = ($("#clueInput")?.value || "").trim();
    if (!value) return;
    ui.form.clueInput = "";
    act({ type: "clue", playerId: actorId(ui.session), value });
  },
  toVote() { myAction("toVote"); },
  votePlayer(el) { act({ type: "vote", playerId: actorId(ui.session), value: el.dataset.v }); },
  call(el) { act({ type: "call", playerId: actorId(ui.session), value: el.dataset.v }); },
  lastGuess() {
    const value = ($("#guessInput")?.value || "").trim();
    if (!value) return;
    ui.form.guessInput = "";
    act({ type: "lastGuess", playerId: ui.session.device === "one" ? ui.session.data.fakerId : ui.myId, value });
  },
  claim(el) { act({ type: "claim", playerId: el.dataset.v || actorId(ui.session) }); },
  caught(el) { myAction("caught", el.dataset.v); },
  settle(el) {
    const targetId = el.dataset.v;
    // on one phone the tapper is someone other than the claimer
    const settler = ui.session.device === "one"
      ? (ui.session.players.find((p) => p.id !== targetId) || {}).id
      : ui.myId;
    act({ type: "settle", playerId: settler, value: { targetId, counted: el.dataset.counted === "1" } });
  },
  endMissions() { myAction("endMissions"); },
  foreCorrect() {
    const judge = ui.session.players.find((p) => p.id !== ui.session.data.holderId);
    act({ type: "correct", playerId: ui.session.device === "one" ? (judge || {}).id : ui.myId });
    blip(990); buzz(40);
  },
  forePass() {
    const judge = ui.session.players.find((p) => p.id !== ui.session.data.holderId);
    act({ type: "passWord", playerId: ui.session.device === "one" ? (judge || {}).id : ui.myId });
  },
  passBomb() { act({ type: "passBomb", playerId: ui.session.data.holderId }); buzz(30); },
  justGuess() {
    const value = ($("#guessInput")?.value || "").trim();
    if (!value) return;
    ui.form.guessInput = "";
    act({ type: "guess", playerId: ui.session.data.guesserId, value });
  },
  emojiGuess() {
    const value = ($("#guessInput")?.value || "").trim();
    if (!value) return;
    ui.form.guessInput = "";
    const actor = actorId(ui.session);
    act({ type: "guess", playerId: actor, value });
    if (ui.session.device === "one") {
      if (ui.session.data.phase === "guess" && ui.session.data.lastWrong === actor) toast(L("tryAgain"));
      ui.emojiTurn = ((ui.emojiTurn || 0) + 1) % ui.session.players.length;
      render();
    }
  },
  revealEmoji() { myAction("revealEmoji"); },
  submitAnswer() {
    const value = ($("#answerInput")?.value || "").trim();
    if (!value) return;
    ui.form.answerInput = "";
    act({ type: "submit", playerId: actorId(ui.session), value });
  },
  voteOption(el) { act({ type: "vote", playerId: actorId(ui.session), value: el.dataset.v }); },
  hostPick(el) { act({ type: "hostPick", playerId: ui.myId, value: el.dataset.v }); },
  spin() {
    ui.spinning = true;
    render();
    setTimeout(() => { ui.spinning = false; myAction("spin"); buzz(80); }, 1150);
  },
  tdChoose(el) { act({ type: "choose", playerId: ui.session.data.currentId, value: el.dataset.v }); },
  tdDone(el) { act({ type: "tdDone", playerId: ui.session.data.currentId, value: el.dataset.v === "1" }); },
  submitStatements() {
    const texts = [0, 1, 2].map((i) => ($("#stmt" + i)?.value || "").trim());
    if (texts.some((x) => !x)) { toast(L("typeHere")); return; }
    const lieIndex = Number(document.querySelector("input[name=lieIndex]:checked")?.value || 0);
    ui.form.stmt0 = ui.form.stmt1 = ui.form.stmt2 = "";
    act({ type: "statements", playerId: ui.session.data.subjectId, value: { texts, lieIndex } });
  },
  voteStatement(el) { act({ type: "vote", playerId: actorId(ui.session), value: Number(el.dataset.v) }); },
  submitKnow() {
    const answer = ($("#knowAnswer")?.value || "").trim();
    const guess = ($("#knowGuess")?.value || "").trim();
    if (!answer || !guess) { toast(L("typeHere")); return; }
    ui.form.knowAnswer = ""; ui.form.knowGuess = "";
    act({ type: "submit", playerId: actorId(ui.session), value: { answer, guess } });
  },
  submitDeep() {
    const value = ($("#deepInput")?.value || "").trim();
    if (!value) return;
    ui.form.deepInput = "";
    act({ type: "submit", playerId: actorId(ui.session), value });
  },
  ratherPick(el) { act({ type: "pick", playerId: actorId(ui.session), value: el.dataset.v }); },
  askQuestion() {
    const value = ($("#questionInput")?.value || "").trim();
    if (!value) return;
    ui.form.questionInput = "";
    act({ type: "question", playerId: ui.session.data.turnId, value });
  },
  answerYN(el) { myAction("answerYN", el.dataset.v); },
  boardCard(el) {
    act({ type: "guessCard", playerId: ui.session.data.turnId, value: el.dataset.v });
    buzz(50);
  },
  giveUp() { act({ type: "giveUp", playerId: ui.session.data.turnId }); },
  next() { ui.passKey = ""; ui.emojiTurn = 0; myAction("next"); },
  rematch() { ui.form.config = {}; myAction("rematch"); },
  downloadCard,
};

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (!el || el.disabled) return;
  // a long-press on a who-am-i card crosses it out, not a guess
  if (el.dataset.act === "boardCard" && Date.now() - (ui.longPressAt || 0) < 400) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) fn(el);
});

let boardPressTimer = null;
document.addEventListener("pointerdown", (event) => {
  const el = event.target.closest('[data-act="boardCard"]');
  if (!el || el.disabled) return;
  boardPressTimer = setTimeout(() => {
    ui.longPressAt = Date.now();
    buzz(40);
    act({ type: "eliminate", playerId: ui.session.data.turnId, value: el.dataset.v });
  }, 550);
});
for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
  document.addEventListener(type, () => {
    if (boardPressTimer) clearTimeout(boardPressTimer);
    boardPressTimer = null;
  });
}

// keep typed text across live re-renders
document.addEventListener("input", (event) => {
  const el = event.target;
  if (el.id) ui.form[el.id] = el.value;
  if (el.id === "customWords") {
    ui.form.config = ui.form.config || {};
    ui.form.config.customWords = el.value;
  }
  if (el.dataset && el.dataset.nameInput !== undefined) {
    ui.names[Number(el.dataset.nameInput)].name = el.value;
  }
  if (el.name === "lieIndex") ui.form.lieIndex = el.value;
});
document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.name === "lieIndex") ui.form.lieIndex = el.value;
});

// timers: forehead, bomb, discuss clock
let discussLeft = 90;
setInterval(() => {
  const s = ui.session;
  if (!s || s.phase !== "play") return;
  const d = s.data;
  const hostSide = s.device === "one" || ui.isHost;
  if (s.gameId === "forehead" && d.phase === "play") {
    const left = Math.max(0, Math.ceil((d.endsAt - Date.now()) / 1000));
    const el = $("#gameTimer");
    if (el) {
      el.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      el.classList.toggle("low", left <= 10);
    }
    if (left <= 0 && hostSide) { buzz([80, 60, 80]); myAction("timeUp"); }
  }
  if (s.gameId === "bomb" && d.phase === "play" && hostSide && Date.now() >= d.explodeAt) {
    buzz([120, 60, 160]);
    myAction("explode");
  }
  if (d.phase === "discuss") {
    const el = $("#discussTimer");
    if (el) {
      discussLeft = Math.max(0, discussLeft - 1);
      el.textContent = Math.floor(discussLeft / 60) + ":" + String(discussLeft % 60).padStart(2, "0");
      el.classList.toggle("low", discussLeft <= 10);
      if (discussLeft === 0) buzz([80, 60, 80]);
    }
  } else discussLeft = 90;
}, 1000);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  ui.installPrompt = event;
  render();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// counters: visited counts each device once, presence is the
// host reporting how many are in the room. all fail-soft
async function loadStats() {
  const st = await transport.fetchStats();
  if (st) {
    ui.stats = st;
    if (!ui.session && ui.screen === "home") render();
  }
}
if (IS_LIVE) {
  if (!localStorage.getItem("pd_visited_counted")) {
    transport.bumpStat("visited").then((ok) => {
      if (ok) localStorage.setItem("pd_visited_counted", "1");
      loadStats();
    });
  }
  loadStats();
  setInterval(() => { if (!ui.session && ui.screen === "home") loadStats(); }, 30000);
  setInterval(() => {
    const s = ui.session;
    if (s && (s.device === "one" || ui.isHost)) transport.heartbeat(s.players.length);
  }, 45000);
}

render();
