// partydoor ui. one phone runs locally, separate phones sync via transport.
import { CONTENT } from "./content.js?v=12";
import {
  AVATARS, COMING_SOON, GAMES, POSTER_AVATARS, REACTIONS, applyAction, computeAwards,
  gameById, minPlayers, newPlayer, newSession,
} from "./games.js?v=12";
import { STRINGS, pickText, t } from "./i18n.js?v=12";
import {
  PHOTO_AVATAR_MAX, QUICK_PHRASES, buildShareText, checkActionSender, cleanAvatar, cleanName,
  compatibility, escapeHtml, formatCode, formatCount, isPhotoAvatar, isValidCode, makeRoomCode,
  normalize, num, parseCustomWords, parseSavedSession, pendingPlayers, pickSplit, posterAvatar,
  roomExpired, sanitizeSessionNumbers, sortedPlayers, tallyVotes, uniqueName,
} from "./logic.js?v=12";
import { IS_LIVE, adoptHandover, makeTransport, publicSession } from "./transport.js?v=12";
import { createSolo } from "./solo.js?v=12";
import { helpFor } from "./help.js?v=12";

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
  names: [
    { name: "", avatar: POSTER_AVATARS[0].id },
    { name: "", avatar: POSTER_AVATARS[1].id },
    { name: "", avatar: POSTER_AVATARS[2].id },
  ],
  avatar: POSTER_AVATARS[0].id,
  avatarTarget: null,
  crop: null,
  chatOpen: false,
  chatSeenId: "",
  chatScrollCount: -1,
  lastChatAt: 0,
  showChangeGame: false,
  passKey: "",
  error: "",
  toast: "",
  spinning: false,
  busy: "",
  scrollKey: "",
  installPrompt: null,
  stats: null,
  online: navigator.onLine !== false,
  confirmLeave: false,
  updateReady: false,
  restoring: false,
  lastTurnKey: "",
  helpId: "",
  helpPaused: false,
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

// soft ui cues, synth only. sine/triangle through a warm
// lowpass, gentle attack, pentatonic steps, master gain low.
// sound only where it helps: tap, join, turn, reveal, win, error
let audioCtx = null;
let audioMaster = null;
function audio() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2400;
      filter.Q.value = 0.4;
      audioMaster = audioCtx.createGain();
      audioMaster.gain.value = 0.3;
      filter.connect(audioMaster).connect(audioCtx.destination);
      audioMaster.filter = filter;
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}
// ios unlock: first touch wakes the context
window.addEventListener("pointerdown", () => { if (ui.sound) audio(); }, { passive: true });

function tone(freq, { dur = 0.22, gain = 0.5, type = "sine", delay = 0, glideTo = 0 } = {}) {
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, now + dur);
  // gentle attack, long soft tail, never a click
  env.gain.setValueAtTime(0.001, now);
  env.gain.exponentialRampToValueAtTime(gain, now + 0.018);
  env.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(env).connect(audioMaster.filter);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

const CUES = {
  tap() { tone(523.25, { dur: 0.16, gain: 0.28, glideTo: 659.25 }); },
  join() { tone(659.25, { dur: 0.28, gain: 0.4 }); tone(783.99, { dur: 0.34, gain: 0.36, delay: 0.09 }); },
  turn() { tone(440, { dur: 0.26, gain: 0.38, type: "triangle" }); tone(659.25, { dur: 0.36, gain: 0.38, delay: 0.11 }); },
  reveal() {
    tone(392, { dur: 0.4, gain: 0.36 });
    tone(493.88, { dur: 0.44, gain: 0.34, delay: 0.08 });
    tone(587.33, { dur: 0.55, gain: 0.34, delay: 0.16 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, { dur: 0.55, gain: 0.36, delay: i * 0.1 }));
  },
  error() { tone(329.63, { dur: 0.3, gain: 0.32, type: "triangle", glideTo: 261.63 }); },
  pop() { tone(880, { dur: 0.14, gain: 0.34, glideTo: 587.33 }); },
};
function cue(name) {
  if (!ui.sound) return;
  try { CUES[name] && CUES[name](); } catch {}
}
// old call sites keep working, mapped to the tap cue
function blip() { cue("tap"); }

function buzz(pattern = 40) {
  if (!ui.sound) return;
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function toast(msg) {
  ui.toast = msg;
  render();
  setTimeout(() => { ui.toast = ""; render(); }, 2600);
}

// solo shelf lives in its own module, wired in here
async function shareSoloText(text) {
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    throw new Error("no share");
  } catch (err) {
    if (err && err.name === "AbortError") return;
    try { await navigator.clipboard.writeText(text); toast(L("shareCopied")); }
    catch { toast(text); }
  }
}
const solo = createSolo({
  lang: () => ui.lang, esc, cue, toast,
  rerender: () => render(),
  goHome: () => { solo.unmount(); ui.soloId = ""; ui.screen = "home"; render(); },
  invite: () => { solo.unmount(); ui.soloId = ""; ui.screen = "home"; render(); toast(L("soloInvite")); },
  shareText: shareSoloText,
  openSolo: (id) => {
    ui.soloId = id || "";
    ui.screen = id ? "soloGame" : "solo";
    render();
  },
});

function me() {
  return ui.session && ui.session.players.find((p) => p.id === ui.myId);
}

function playerName(id) {
  const p = ui.session && ui.session.players.find((x) => x.id === id);
  return p ? p.name : "?";
}

function playerAvatar(id) {
  const p = ui.session && ui.session.players.find((x) => x.id === id);
  return avatarHtml(p ? p.avatar : POSTER_AVATARS[0].id, "av-inline");
}

// poster faces: one flat style, drawn from small codes so
// room state only ever carries the id
const AV_BG = {
  marigold: "#ffc531", coral: "#ff5a4e", paper: "#fff7e8",
  teal: "#19b8a6", plum: "#7b4bd6", cobalt: "#1d3fe0",
};
function posterSvg(a) {
  const bg = AV_BG[a.bg] || AV_BG.marigold;
  const hc = a.hairColor;
  const skin = a.skin;
  let back = "";
  let hair = "";
  const cap = `<path d="M15 34a17 16 0 0 1 34 0z" fill="${hc}"/>`;
  switch (a.hair) {
    case "flat": hair = cap; break;
    case "spikes":
      hair = `<path d="M16 32l3-12 5 8 4-13 5 11 5-10 4 11 6-6-1 11z" fill="${hc}"/>`; break;
    case "cap":
      hair = cap + `<rect x="13" y="29" width="38" height="5" rx="2.5" fill="${hc}"/>`; break;
    case "bun":
      hair = `<circle cx="32" cy="14" r="7" fill="${hc}"/>` + cap; break;
    case "long":
      back = `<rect x="12" y="20" width="40" height="38" rx="14" fill="${hc}"/>`;
      hair = cap; break;
    case "bob":
      back = `<circle cx="32" cy="34" r="21" fill="${hc}"/>`;
      hair = cap; break;
    case "ponytail":
      back = `<ellipse cx="50" cy="36" rx="6" ry="16" fill="${hc}"/>`;
      hair = cap; break;
    case "curly":
      hair = [22, 32, 42].map((x) => `<circle cx="${x}" cy="21" r="8" fill="${hc}"/>`).join(""); break;
    case "mohawk":
      hair = `<rect x="27" y="6" width="10" height="24" rx="5" fill="${hc}"/>`; break;
    case "hijab":
      back = `<circle cx="32" cy="35" r="23" fill="${hc}"/>`;
      break;
    case "bald":
      hair = `<path d="M22 24a12 10 0 0 1 8-5" stroke="rgba(255,255,255,.55)" stroke-width="3" fill="none" stroke-linecap="round"/>`; break;
    case "mask":
      hair = cap; break;
    case "catears":
      hair = `<path d="M18 24l-3-13 13 6zM46 24l3-13-13 6z" fill="${hc}"/>` + cap; break;
    case "bunnyears":
      hair = `<ellipse cx="22" cy="12" rx="5" ry="13" fill="${hc}" stroke="#101e6e" stroke-width="2"/>
        <ellipse cx="42" cy="12" rx="5" ry="13" fill="${hc}" stroke="#101e6e" stroke-width="2"/>`; break;
    case "pandaears":
      hair = `<circle cx="17" cy="20" r="8" fill="${hc}"/><circle cx="47" cy="20" r="8" fill="${hc}"/>`; break;
    case "bandana":
      hair = cap + `<circle cx="49" cy="30" r="4" fill="${hc}"/>`; break;
    case "antenna":
      hair = `<path d="M32 20V9" stroke="#101e6e" stroke-width="3" stroke-linecap="round"/>
        <circle cx="32" cy="7" r="4.5" fill="${hc}" stroke="#101e6e" stroke-width="2"/>`; break;
    case "chefhat":
      hair = `<circle cx="22" cy="19" r="8" fill="${hc}"/><circle cx="32" cy="15" r="9" fill="${hc}"/>
        <circle cx="42" cy="19" r="8" fill="${hc}"/><rect x="17" y="20" width="30" height="7" fill="${hc}"/>`; break;
    default: hair = cap;
  }
  const eyeY = 37;
  let eyes = "";
  if (a.hair === "mask") {
    eyes = `<rect x="14" y="31" width="36" height="11" rx="5.5" fill="#ff5a4e"/>
      <circle cx="25" cy="36.5" r="2.6" fill="#fff7e8"/><circle cx="39" cy="36.5" r="2.6" fill="#fff7e8"/>`;
  } else if (a.expr === "wink") {
    eyes = `<circle cx="25" cy="${eyeY}" r="2.4" fill="#141414"/>
      <path d="M36 ${eyeY}h7" stroke="#141414" stroke-width="2.6" stroke-linecap="round"/>`;
  } else {
    eyes = `<circle cx="25" cy="${eyeY}" r="2.4" fill="#141414"/><circle cx="39" cy="${eyeY}" r="2.4" fill="#141414"/>`;
  }
  let mouth = "";
  if (a.expr === "grin") mouth = `<path d="M24 44a8 7 0 0 0 16 0z" fill="#7a2d12"/>`;
  else if (a.expr === "wow") mouth = `<circle cx="32" cy="47" r="3.6" fill="#7a2d12"/>`;
  else if (a.expr === "smirk") mouth = `<path d="M26 46q7 4 12-1" stroke="#141414" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  else mouth = `<path d="M25 45q7 6 14 0" stroke="#141414" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  let acc = "";
  if (a.acc === "glasses") {
    acc = `<g fill="none" stroke="#101e6e" stroke-width="2.4">
      <circle cx="25" cy="${eyeY}" r="6.5"/><circle cx="39" cy="${eyeY}" r="6.5"/>
      <path d="M31.5 ${eyeY}h1M18.5 ${eyeY}l-4-2M45.5 ${eyeY}l4-2"/></g>`;
  } else if (a.acc === "sunglasses") {
    acc = `<rect x="17" y="32" width="13" height="9" rx="3" fill="#141414"/>
      <rect x="34" y="32" width="13" height="9" rx="3" fill="#141414"/>
      <rect x="29" y="35" width="6" height="3" fill="#141414"/>`;
    eyes = "";
  } else if (a.acc === "earring") {
    acc = `<circle cx="48" cy="44" r="3" fill="#ffc531" stroke="#101e6e" stroke-width="1.6"/>`;
  } else if (a.acc === "beard" || a.acc === "beardGrey") {
    acc = `<path d="M18 42a15 14 0 0 0 28 0l-3 10a13 10 0 0 1-22 0z" fill="${a.acc === "beard" ? "#241105" : "#e8e8e8"}"/>`;
    mouth = `<path d="M27 45q5 4 10 0" stroke="#fff7e8" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  } else if (a.acc === "eyepatch") {
    acc = `<path d="M15 30l34 12" stroke="#141414" stroke-width="3"/>
      <circle cx="39" cy="${eyeY}" r="6" fill="#141414"/>`;
    eyes = `<circle cx="25" cy="${eyeY}" r="2.4" fill="#141414"/>`;
  } else if (a.acc === "headphones") {
    acc = `<path d="M14 38a18 18 0 0 1 36 0" fill="none" stroke="#101e6e" stroke-width="4"/>
      <rect x="10" y="35" width="8" height="14" rx="3" fill="#ff5a4e"/>
      <rect x="46" y="35" width="8" height="14" rx="3" fill="#ff5a4e"/>`;
  } else if (a.acc === "star") {
    acc = `<path d="M47 42l1.8 3.8 4.2.5-3 2.9.8 4.1-3.8-2-3.8 2 .8-4.1-3-2.9 4.2-.5z" fill="#ffc531" stroke="#101e6e" stroke-width="1.4"/>`;
  } else if (a.acc === "cha") {
    acc = `<path d="M44 50h13l-2 10H46z" fill="#fff7e8" stroke="#101e6e" stroke-width="2"/>
      <path d="M47 46q2-3 0-6M52 46q2-3 0-6" stroke="#101e6e" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  const cheeks = `<circle cx="20" cy="44" r="3.4" fill="rgba(255,90,78,.45)"/>
    <circle cx="44" cy="44" r="3.4" fill="rgba(255,90,78,.45)"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/>
    ${back}<circle cx="32" cy="37" r="17" fill="${skin}"/>${hair}${cheeks}${eyes}${mouth}${acc}</svg>`;
}

function avatarHtml(value, cls = "") {
  const v = cleanAvatar(value);
  if (isPhotoAvatar(v)) return `<img class="av-img ${cls}" src="${esc(v)}" alt="">`;
  const poster = posterAvatar(v);
  if (poster) return `<span class="av-poster ${cls}">${posterSvg(poster)}</span>`;
  return `<span class="av-emoji ${cls}">${esc(v)}</span>`;
}

// the host phone keeps a full copy, so reopening it mid-game
// restores the round instead of the stripped public state
function saveHostSession() {
  if (!ui.session || ui.session.device !== "separate" || !ui.isHost) return;
  try {
    localStorage.setItem("pd_host_" + ui.session.code, JSON.stringify(ui.session));
  } catch {}
}

// the seat on this phone. refresh, tab kill, browser restart:
// same room, same player, no re-typing the code. explicit
// leave or a dead room clears it
function saveSeat() {
  const s = ui.session;
  try {
    if (!s) return;
    if (s.device === "one") {
      localStorage.setItem("pd_one_session", JSON.stringify({ session: s, passKey: ui.passKey, savedAt: Date.now() }));
      return;
    }
    const meNow = s.players.find((p) => p.id === ui.myId);
    localStorage.setItem("pd_session", JSON.stringify({
      code: s.code, playerId: ui.myId,
      name: meNow ? meNow.name : "", avatar: meNow ? meNow.avatar : ui.avatar,
      isHost: ui.isHost, uid: IS_LIVE ? transport.uid || "" : "",
      savedAt: Date.now(),
    }));
  } catch {}
}

function clearSeat(code = "") {
  try {
    localStorage.removeItem("pd_session");
    localStorage.removeItem("pd_one_session");
    if (code) {
      sessionStorage.removeItem("pd_identity_" + code);
      localStorage.removeItem("pd_host_" + code);
    }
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
    saveSeat();
    maybeCueReveal(session);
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
  saveSeat();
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
    </div>
  </footer>`;
}

function helpBtn(id) {
  return `<button class="help-btn" data-act="helpOpen" data-v="${esc(id)}" aria-label="${esc(L("helpBtn"))}" title="${esc(L("helpBtn"))}">?</button>`;
}
function helpModal() {
  if (!ui.helpId) return "";
  const h = helpFor(ui.helpId);
  if (!h) return "";
  const game = gameById(ui.helpId);
  const title = game ? X(game.name) : esc(ui.helpId);
  const pick = (v) => esc(ui.lang === "bn" ? v.bn : v.en);
  const steps = (ui.lang === "bn" ? h.steps.bn : h.steps.en)
    .map((x, i) => `<li><b>${i + 1}.</b> ${esc(x)}</li>`).join("");
  const timed = ui.session && ui.session.phase === "play" && ui.session.data && ui.session.data.endsAt;
  const note = timed
    ? `<p class="chat-note">${esc(L(ui.helpPaused ? "helpPaused" : "helpClockRuns"))}</p>` : "";
  return `
  <div class="modal-back" data-act="helpClose">
    <div class="modal help-modal" role="dialog" aria-modal="true" aria-label="${esc(L("helpBtn"))}">
      <div class="help-head"><h3>${title}</h3>
      <button class="pill" data-act="helpClose" aria-label="${esc(L("helpClose"))}">✕</button></div>
      ${note}
      <h4>${esc(L("helpGoal"))}</h4><p>${pick(h.goal)}</p>
      <h4>${esc(L("helpSteps"))}</h4><ol class="help-steps">${steps}</ol>
      <h4>${esc(L("helpControls"))}</h4><p>${pick(h.controls)}</p>
      <h4>${esc(L("helpScoring"))}</h4><p>${pick(h.scoring)}</p>
      <h4>${esc(L("helpExample"))}</h4><p>${pick(h.example)}</p>
      <button class="btn block" data-act="helpClose">${esc(L("helpClose"))}</button>
    </div>
  </div>`;
}

function shell(inner) {
  const offline = ui.session && ui.session.device === "separate" && !ui.online;
  const banner = offline
    ? `<div class="conn-banner" role="status">${esc(L("reconnecting"))}</div>` : "";
  // a new version waits for a tap. never reload mid-game
  // on our own, the player picks the moment
  const update = ui.updateReady
    ? `<div class="update-banner" role="status"><span>${esc(L("updateReady"))}</span><button data-act="updateNow">${esc(L("updateBtn"))}</button></div>` : "";
  const confirm = ui.confirmLeave ? `
    <div class="modal-back" data-act="stay">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(L("leaveConfirmTitle"))}">
        <h3>${esc(L("leaveConfirmTitle"))}</h3>
        <p>${esc(L("leaveConfirmBody"))}</p>
        <div class="btnrow">
          <button class="btn marigold" data-act="stay">${esc(L("stay"))}</button>
          <button class="btn ghost" data-act="leaveYes">${esc(L("leaveYes"))}</button>
        </div>
      </div>
    </div>` : "";
  const paused = ui.session && ui.session.paused
    ? `<div class="conn-banner paused-banner" role="status">${esc(L("pausedByHost"))}</div>` : "";
  return header() + banner + paused + update + `<main class="wrap">${inner}</main>` + footer() + confirm + helpModal() +
    chatLayer() + avatarModal() +
    (ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : "");
}

// room chat: bottom sheet on phones, side panel on desktop.
// one phone gets reactions only, talking beats typing
function chatUnread(session) {
  const chat = session.chat || [];
  if (ui.chatOpen) return 0;
  let count = 0;
  let seen = !ui.chatSeenId;
  for (const msg of chat) {
    if (seen && msg.pid !== ui.myId) count += 1;
    if (msg.id === ui.chatSeenId) seen = true;
  }
  return count;
}

const SECRET_HINT_PHASES = ["secret", "clues", "input", "vote", "call", "pick", "subjectInput", "choose", "lastGuess", "guess"];
function chatLayer() {
  const s = ui.session;
  if (!s) return "";
  const unread = chatUnread(s);
  const fab = `<button class="chat-fab" data-act="chatOpen" aria-label="${esc(L("chat"))}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/></svg>
    ${unread ? `<span class="chat-badge">${unread > 9 ? "9+" : unread}</span>` : ""}
  </button>`;
  if (!ui.chatOpen) return fab;
  const one = s.device === "one";
  const chatOff = s.chatOn === false;
  const canChat = !one && (!chatOff || ui.isHost);
  const secretPhase = s.phase === "play" && SECRET_HINT_PHASES.includes((s.data || {}).phase);
  const msgs = (s.chat || []).map((msg) => {
    const mine = msg.pid === ui.myId && !one;
    const sender = s.players.find((x) => x.id === msg.pid);
    const when = msg.at ? new Date(num(msg.at)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
    return `<div class="chat-msg ${mine ? "mine" : ""}">
      <span class="avatar">${avatarHtml(sender ? sender.avatar : POSTER_AVATARS[0].id)}</span>
      <span class="chat-bubble"><b>${esc(msg.name)}</b><span>${esc(msg.phrase ? L(msg.phrase) : msg.text)}</span>
      <small>${esc(when)}</small></span>
    </div>`;
  }).join("");
  return fab + `
  <div class="chat-back" data-act="chatClose"></div>
  <section class="chat-panel" role="dialog" aria-label="${esc(L("chat"))}">
    <div class="chat-head">
      <h3>${esc(L("chat"))}</h3>
      ${!one && ui.isHost ? `<button class="pill ${chatOff ? "" : "solid"}" data-act="chatToggle">${esc(L("chatToggle"))}: ${chatOff ? esc(L("chatOff")) : "✓"}</button>` : ""}
      <button class="pill" data-act="chatClose" aria-label="${esc(L("back"))}">✕</button>
    </div>
    ${secretPhase ? `<p class="chat-note">${esc(L("noHints"))}</p>` : ""}
    ${one ? `<p class="chat-note">${esc(L("chatOnePhone"))}</p>` : ""}
    ${chatOff && !one ? `<p class="chat-note">${esc(L("chatOffNote"))}</p>` : ""}
    <div class="chat-msgs" id="chatMsgs">${msgs || `<p class="muted center">${esc(L("chatEmpty"))}</p>`}</div>
    <div class="chat-reacts" aria-label="${esc(L("reactionsLabel"))}">
      ${REACTIONS.map((e) => `<button data-act="react" data-v="${e}">${e}</button>`).join("")}
    </div>
    ${canChat ? `
    <div class="chat-quick">
      ${QUICK_PHRASES.map((key) => `<button data-act="quickPhrase" data-v="${key}">${esc(L(key))}</button>`).join("")}
    </div>
    <div class="chat-compose">
      <input class="input" id="chatInput" maxlength="240" value="${esc(ui.form.chatInput || "")}"
        placeholder="${esc(L("chatPlaceholder"))}" autocomplete="off" enterkeyhint="send">
      <button class="btn marigold" data-act="chatSend">${esc(L("send"))}</button>
    </div>` : ""}
  </section>`;
}

// host bar: pause, skip, lock, chat — reachable mid-game,
// not buried under the scoreboard on phones
function hostBar(session) {
  const canHost = session.device === "one" || ui.isHost;
  if (!canHost) return "";
  const bits = [];
  if (session.phase === "play") {
    bits.push(`<button class="pill" data-act="pauseToggle">${esc(L(session.paused ? "resumeGame" : "pauseGame"))}</button>`);
    bits.push(`<button class="pill" data-act="skipRound">${esc(L("skipRound"))}</button>`);
  }
  if (session.device === "separate" && session.phase !== "play") {
    bits.push(`<button class="pill" data-act="lockRoom">${esc(L(session.joinLock ? "unlockRoom" : "lockRoom"))}</button>`);
  }
  if (!bits.length) return "";
  return `<div class="host-bar"><span>${esc(L("hostControls"))}</span>${bits.join("")}</div>`;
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
    <h2 class="section">${esc(L("playSolo"))}</h2>
    <button class="card join-card" data-act="goSolo">
      <span class="mark paper">${MARK.door}</span><h3>${esc(L("playSolo"))}</h3>
      <p>${esc(L("playSoloSub"))}</p>
      <div class="meta"><span class="tag">${esc(L("soloDaily", { n: ui.lang === "bn" ? solo.dailyStatus().count.toLocaleString("bn-BD") : solo.dailyStatus().count }))}</span>
      <span class="tag coral">${esc(L("soloStreak", { n: ui.lang === "bn" ? solo.dailyStatus().streak.toLocaleString("bn-BD") : solo.dailyStatus().streak }))}</span></div>
    </button>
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
    <div class="game-row-wrap">
    <button class="game-row" data-act="game" data-v="${game.id}">
      ${gameMark(game, i)}
      <span class="grow"><h3>${X(game.name)}</h3><p>${esc(L(game.how))}</p></span>
      <span class="row-meta"><span class="mins">${esc(L("minutes", { n: game.mins }))}</span><span class="players">${esc(players)}</span></span>
    </button>${helpBtn(game.id)}</div>`;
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

function avatarPicker(selected, kind, index = "") {
  return `<button type="button" class="avatar-current" data-act="avatarOpen" data-kind="${kind}" data-i="${index}">
    <span class="avatar big">${avatarHtml(selected)}</span>
    <span>${esc(L("changeAvatar"))}</span>
  </button>`;
}

function avatarTargetValue() {
  const target = ui.avatarTarget;
  if (!target) return ui.avatar;
  if (target.kind === "name") return (ui.names[target.i] || {}).avatar || ui.avatar;
  if (target.kind === "self") return (me() || {}).avatar || ui.avatar;
  return ui.avatar;
}

function applyAvatarValue(value) {
  const target = ui.avatarTarget || { kind: "form" };
  if (target.kind === "name" && ui.names[target.i]) ui.names[target.i].avatar = value;
  else if (target.kind === "self") myAction("avatar", value);
  else ui.avatar = value;
  ui.avatarTarget = null;
  ui.crop = null;
  render();
}

function avatarModal() {
  if (!ui.avatarTarget && !ui.crop) return "";
  if (ui.crop) {
    return `<div class="modal-back" data-act="cropCancel">
      <div class="modal avatar-modal" role="dialog" aria-modal="true" aria-label="${esc(L("cropTitle"))}">
        <h3>${esc(L("cropTitle"))}</h3>
        <div class="crop-wrap"><canvas id="cropCanvas" width="520" height="520"></canvas></div>
        <div class="field"><label>${esc(L("zoom"))}</label>
          <input type="range" id="cropZoom" min="1" max="3" step="0.01" value="${num(ui.crop.zoom, 1)}">
        </div>
        <p class="muted">${esc(L("photoPrivacy"))}</p>
        <div class="btnrow">
          <button class="btn marigold" data-act="cropUse">${esc(L("usePhoto"))}</button>
          <button class="btn ghost" data-act="cropCancel">${esc(L("back"))}</button>
        </div>
      </div>
    </div>`;
  }
  const selected = avatarTargetValue();
  return `<div class="modal-back" data-act="avatarClose">
    <div class="modal avatar-modal" role="dialog" aria-modal="true" aria-label="${esc(L("avatar"))}">
      <h3>${esc(L("avatar"))}</h3>
      <p class="muted" style="margin-bottom:10px">${esc(L("posterFaces"))}</p>
      <div class="avatars">` + POSTER_AVATARS.map((a) =>
        `<button type="button" class="${a.id === selected ? "sel" : ""}" data-act="avatarPick" data-v="${a.id}" aria-label="${esc(a.id.slice(3))}">${avatarHtml(a.id)}</button>`
      ).join("") + `</div>
      <div class="btnrow">
        <label class="btn paper photo-btn">${esc(L("takePhoto"))}
          <input type="file" id="photoCam" accept="image/*" capture="user" hidden>
        </label>
        <label class="btn ghost photo-btn">${esc(L("gallery"))}
          <input type="file" id="photoGal" accept="image/*" hidden>
        </label>
      </div>
      <p class="muted">${esc(L("photoPrivacy"))}</p>
      <div class="btnrow"><button class="btn ghost" data-act="avatarClose">${esc(L("back"))}</button></div>
    </div>
  </div>`;
}

// photo -> tiny jpeg. canvas redraw strips exif, the loop
// shrinks until the data url fits the room budget
function drawCrop(ctx, size) {
  const crop = ui.crop;
  if (!crop || !crop.img) return;
  const img = crop.img;
  const side = Math.min(img.width, img.height) / crop.zoom;
  const maxOffX = Math.max(0, (img.width - side) / 2);
  const maxOffY = Math.max(0, (img.height - side) / 2);
  const ox = Math.max(-maxOffX, Math.min(maxOffX, crop.ox));
  const oy = Math.max(-maxOffY, Math.min(maxOffY, crop.oy));
  const sx = (img.width - side) / 2 + ox;
  const sy = (img.height - side) / 2 + oy;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
}

function bindCrop() {
  const canvas = $("#cropCanvas");
  if (!canvas || !ui.crop) return;
  drawCrop(canvas.getContext("2d"), canvas.width);
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, ox: ui.crop.ox, oy: ui.crop.oy };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const img = ui.crop.img;
    const scale = (Math.min(img.width, img.height) / ui.crop.zoom) / canvas.clientWidth;
    ui.crop.ox = drag.ox - (e.clientX - drag.x) * scale;
    ui.crop.oy = drag.oy - (e.clientY - drag.y) * scale;
    drawCrop(canvas.getContext("2d"), canvas.width);
  });
  const stop = () => { drag = null; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
}

async function loadPhotoFile(file) {
  if (!file) return;
  try {
    let img;
    if (window.createImageBitmap) {
      try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); }
      catch { img = await createImageBitmap(file); }
    } else {
      img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = URL.createObjectURL(file);
      });
    }
    ui.crop = { img, zoom: 1, ox: 0, oy: 0 };
    render();
  } catch {
    toast(L("photoError"));
  }
}

function cropToDataUrl() {
  for (const size of [96, 80, 64]) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    drawCrop(canvas.getContext("2d"), size);
    for (const quality of [0.82, 0.7, 0.58, 0.46, 0.36]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= PHOTO_AVATAR_MAX) return url;
    }
  }
  return "";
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
      ${avatarPicker(row.avatar, "name", i)}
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
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "form")}</div>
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
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "form")}</div>
      <button class="btn block" data-act="joinRoom" ${ui.busy ? "disabled" : ""}>${esc(ui.busy === "join" ? L("joining") : L("join"))}</button>
      <p class="center" style="margin-top:12px">${syncBadge()}</p>
      ${ui.error ? `<p class="error-box" style="margin-top:12px">${esc(ui.error)}</p>` : ""}
    </div>
  `);
}

function playersList(session, showScore = false, showKick = false) {
  return `<div class="players">` + session.players.map((p) => `
    <div class="player-row">
      <span class="avatar">${avatarHtml(p.avatar)}</span>
      <span class="name">${esc(p.name)}${p.id === ui.myId && session.device === "separate" ? " (" + esc(L("you")) + ")" : ""}</span>
      ${p.host ? `<span class="tag solid">${esc(L("host"))}</span>` : ""}
      ${showScore ? `<span class="score">${num(p.score)}</span>` : ""}
      ${showKick && ui.isHost && !p.host ? `<button class="kick" data-act="makeHost" data-v="${esc(p.id)}">${esc(L("makeHost"))}</button>
      <button class="kick" data-act="kick" data-v="${esc(p.id)}">${esc(L("kick"))}</button>` : ""}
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
      <div class="reacts" aria-label="${esc(L("reactionsLabel"))}">
        ${REACTIONS.map((e) => `<button data-act="react" data-v="${e}">${e}</button>`).join("")}
      </div>
    </div>`;
}

function scoreBox(session) {
  const sorted = sortedPlayers(session.players);
  return `
    <div class="card">
      <h3 style="margin-top:0">${esc(L("scoreboard"))}</h3>
      <div class="players">
        ${sorted.map((p) => `
          <div class="player-row"><span class="avatar">${avatarHtml(p.avatar)}</span>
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
        <button class="code-copy" data-act="copyCode" aria-label="${esc(L("copyCode"))}">
          <span class="code-big">${esc(formatCode(s.code))}</span>
          <span class="code-copy-hint">${esc(L("copyCode"))}</span>
        </button>
        <p class="muted">${esc(L("shareCode"))}</p>
        ${syncBadge()}
        <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
        ${s.joinLock ? `<p class="muted" style="margin-top:10px">🔒 ${esc(L("roomLockedNote"))}</p>` : ""}
        ${me() ? `<div style="margin-top:14px">${avatarPicker(me().avatar, "self")}</div>` : ""}
        ${s.device === "separate" && !me() ? `<p class="error-box" style="margin-top:14px">${esc(L("waitingHost"))}</p>` : ""}
        <h3 style="text-align:left">${esc(L("players"))} (${s.players.length}/${num(s.maxPlayers)})</h3>
        ${playersList(s, false, true)}
        <p class="muted">${s.path === "partner" && s.players.length < 2 ? esc(L("waitingPartner")) : esc(L("waitingPlayers"))}</p>
        ${ui.isHost
          ? `<button class="btn block" data-act="toConfig" ${canStart ? "" : "disabled"}>${esc(L("startGame"))}</button>
             ${canStart ? "" : `<p class="muted">${esc(L("minPlayers", { n: s.path === "partner" ? 2 : game.min }))}</p>`}`
          : `<p class="muted">${esc(L("hostStarts"))}</p>`}
        ${hostBar(s)}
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

function deckLabelKey(deck) {
  return {
    family: "deckFamily", friends: "deckFriends", cousin: "deckCousin",
    sweet: "deckSweet", flirty: "deckFlirty", bold: "deckBold",
    funny: "deckFunny", tenBut: "deckTenBut", redFlag: "deckRedFlag",
  }[deck] || "deck";
}

function saveGameConfig() {
  const s = ui.session;
  if (!s) return;
  try { localStorage.setItem("pd_cfg_" + s.gameId, JSON.stringify(ui.form.config || {})); } catch {}
}
function loadGameConfig(gameId) {
  try {
    const saved = JSON.parse(localStorage.getItem("pd_cfg_" + gameId) || "null");
    if (saved && typeof saved === "object") { ui.form.config = saved; return; }
  } catch {}
  ui.form.config = {};
}

function renderConfig() {
  const s = ui.session;
  const game = gameById(s.gameId);
  const cfg = ui.form.config || (ui.form.config = {});
  const canEdit = s.device === "one" || ui.isHost;
  if (!canEdit) {
    const prev = s.configPreview || {};
    const bits = [];
    if (prev.rounds) bits.push(esc(L("rounds")) + ": " + num(prev.rounds));
    if (prev.deck) bits.push(esc(L(deckLabelKey(prev.deck))));
    if (prev.pack) bits.push(esc(L("pack")) + ": " + esc(prev.pack.toUpperCase()));
    if (prev.mode) bits.push(esc(L(prev.mode + "Mode")));
    if (prev.discussSecs) bits.push(esc(L("timerDiscuss")) + ": " + esc(L("seconds", { n: num(prev.discussSecs) })));
    if (prev.answerSecs) bits.push(esc(L("timerAnswer")) + ": " + esc(L("seconds", { n: num(prev.answerSecs) })));
    if (prev.foreheadSecs) bits.push(esc(L("timerForehead")) + ": " + esc(L("seconds", { n: num(prev.foreheadSecs) })));
    if (prev.bombFuse) bits.push(esc(L("timerBomb")) + ": " + esc(L("fuse" + prev.bombFuse[0].toUpperCase() + prev.bombFuse.slice(1))));
    if (prev.preset) bits.push(esc(L("preset" + prev.preset[0].toUpperCase() + prev.preset.slice(1))));
    if (prev.difficulty) bits.push(esc(L("diff" + prev.difficulty[0].toUpperCase() + prev.difficulty.slice(1))));
    if (prev.scoring) bits.push(esc(L(prev.scoring === "off" ? "scoringOff" : "scoringOn")));
    if (prev.useCustom === "yes") bits.push(esc(L("useCustom")));
    if (prev.maxPlayers) bits.push(esc(L("maxPlayers")) + ": " + num(prev.maxPlayers));
    return shell(`<div class="layout"><div class="card center">
      ${gameMark(game)}
      <h2>${X(game.name)}</h2><p class="muted">${esc(L("waitingHost"))}</p>
      <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
      ${bits.length ? `<h3 style="text-align:left">${esc(L("settingsLabel"))}</h3>
      <div class="locked-list" style="justify-content:flex-start">${bits.map((b) => `<span class="tag solid">${b}</span>`).join("")}</div>` : ""}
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
    const deckIds = s.path === "partner" ? ["sweet", "flirty", "bold"] : ["friends", "family", "cousin"];
    const decks = deckIds.map((id) => [id, L(deckLabelKey(id))]);
    const picked = deckIds.includes(cfg.deck) ? cfg.deck : deckIds[0];
    const spice = { family: "spiceSafe", friends: "spiceMid", cousin: "spiceMid",
      sweet: "spiceSafe", flirty: "spiceMid", bold: "spiceHot" }[picked];
    extra += `<div class="field"><label>${s.path === "partner" ? esc(L("intensity")) : esc(L("deck"))}</label>
      ${seg("deck", decks, picked)}</div>
      <p class="muted">${esc(L(spice))}${s.path === "partner" ? " · " + esc(ui.lang === "bn" ? "দুইজনই রাজি হলেই লেভেলটা চলবে। সন্দেহ হলে নিচেরটা নাও।" : "Only pick a level both of you agree on. When unsure, pick lower.") : ""}</p>`;
  }
  if (s.gameId === "wouldrather") {
    const deckIds = ["sweet", "funny", "flirty", "tenBut", "redFlag"];
    extra += `<div class="field"><label>${esc(L("deck"))}</label>
      ${seg("deck", deckIds.map((id) => [id, L(deckLabelKey(id))]), deckIds.includes(cfg.deck) ? cfg.deck : "sweet")}</div>
      <p class="muted">${esc(L("spiceMid"))}</p>`;
  }
  // timer controls, only the clock this game actually uses
  const secOpts = (list) => list.map((n) => [n, n === 0 ? L("timerOff") : L("seconds", { n })]);
  if (s.gameId === "faking" || s.gameId === "maybe") {
    extra += `<div class="field"><label>${esc(L("timerDiscuss"))}</label>
      ${seg("discussSecs", secOpts([30, 60, 90, 120]), cfg.discussSecs || 90)}</div>`;
  }
  if (["caption", "lie", "knowme", "deeptalk", "justone"].includes(s.gameId)) {
    extra += `<div class="field"><label>${esc(L("timerAnswer"))}</label>
      ${seg("answerSecs", secOpts([0, 30, 60, 90]), cfg.answerSecs || 0)}</div>`;
  }
  if (s.gameId === "forehead") {
    extra += `<div class="field"><label>${esc(L("timerForehead"))}</label>
      ${seg("foreheadSecs", secOpts([30, 60, 90, 120]), cfg.foreheadSecs || 60)}</div>`;
  }
  if (s.gameId === "bomb") {
    extra += `<div class="field"><label>${esc(L("timerBomb"))}</label>
      ${seg("bombFuse", [["calm", L("fuseCalm")], ["normal", L("fuseNormal")], ["fast", L("fuseFast")]], cfg.bombFuse || "normal")}</div>`;
  }

  // make it yours: presets first, then the tweaks that
  // actually fit this game. saved per game on this phone
  const promptGames = ["caption", "mostlikely", "knowme", "deeptalk", "bomb", "forehead", "truthdare"];
  let tweak = `<h3 style="margin:18px 0 4px">${esc(L("customize"))}</h3>
    <div class="field"><label>${esc(L("preset"))}</label>
      ${seg("preset", [["quick", L("presetQuick")], ["classic", L("presetClassic")], ["chaos", L("presetChaos")], ["custom", L("presetCustom")]], cfg.preset || "classic")}</div>
    <div class="field"><label>${esc(L("difficulty"))}</label>
      ${seg("difficulty", [["easy", L("diffEasy")], ["normal", L("diffNormal")], ["chaos", L("diffChaos")]], cfg.difficulty || "normal")}</div>
    <div class="field"><label>${esc(L("scoring"))}</label>
      ${seg("scoring", [["on", L("scoringOn")], ["off", L("scoringOff")]], cfg.scoring || "on")}</div>`;
  if (s.gameId === "forehead") {
    tweak += `<div class="field"><label>${esc(L("passLimit"))}</label>
      ${seg("passLimit", [[-1, L("passUnlimited")], [5, "5"], [3, "3"], [0, L("passNone")]], cfg.passLimit === undefined ? -1 : cfg.passLimit)}</div>`;
  }
  if (s.path !== "partner" && s.device === "separate") {
    const caps = [4, 6, 8, 10, 12].filter((n) => n <= game.max && n >= s.players.length);
    if (caps.length > 1) tweak += `<div class="field"><label>${esc(L("maxPlayers"))}</label>
      ${seg("maxPlayers", caps.map((n) => [n, String(n)]), cfg.maxPlayers || s.maxPlayers)}</div>`;
  }
  if (promptGames.includes(s.gameId)) {
    tweak += `<div class="field"><label>${esc(L("customPrompts"))}</label>
      ${seg("useCustom", [["no", L("useBuiltIn")], ["yes", L("useCustom")]], cfg.useCustom || "no")}
      <textarea class="input" id="customPrompts" rows="4" maxlength="1200"
        placeholder="${esc(L("customPromptsHint"))}">${esc(cfg.customPrompts || "")}</textarea>
      <p class="muted">${esc(L("customPromptsHint"))}</p></div>`;
  }
  if (s.gameId === "truthdare") tweak += `<p class="muted">${esc(L("skipFree"))}</p>`;
  return shell(`
    <div class="layout">
      <div class="card">
        <div class="center">${gameMark(game)}
        <h2 style="margin:6px 0">${X(game.name)} ${helpBtn(game.id)}</h2>
        <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
        <p class="muted">${esc(L(game.how))}</p></div>
        <div class="field"><label>${esc(L("rounds"))}</label>
          ${seg("rounds", [[1, "1"], [3, "3"], [5, "5"], [8, "8"]], cfg.rounds || 3)}</div>
        ${extra}
        ${tweak}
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
    .map((p) => `<span class="tag ${map && map[p.id] !== undefined ? "solid" : ""}">${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)} ${map && map[p.id] !== undefined ? "✓" : "…"}</span>`)
    .join("") + `</div>`;
}

function passScreen(actor) {
  return `<div class="card pass-screen">
    <div class="pass-avatar">${avatarHtml(actor.avatar, "av-big")}</div>
    <p class="muted" style="margin-bottom:0">${esc(L("passTo"))}</p>
    <div class="who">${esc(actor.name)}</div>
    <button class="btn marigold" data-act="passReady">${esc(L("tapWhenReady"))}</button>
    <div style="margin-top:14px">${helpBtn(ui.session.gameId)}</div>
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
  const d = session.data || {};
  const showClock = d.endsAt && ["input", "clues"].includes(d.phase);
  const h = helpFor(session.gameId);
  const firstTime = h && !localStorage.getItem("pd_seen_" + session.gameId);
  return `<div class="center">
    <span class="badge">${X(game.name)}</span>${helpBtn(session.gameId)}
    ${firstTime ? `<p class="hint-line">${esc(ui.lang === "bn" ? h.hint.bn : h.hint.en)}</p>` : ""}
    <span class="badge">${esc(L("round"))} ${num(session.round)} ${esc(L("of"))} ${num(session.totalRounds)}</span>
    ${session.device === "separate" ? `<span class="badge">${esc(L("roomCode"))} ${esc(formatCode(session.code))}</span>` : ""}
    ${showClock ? `<span class="badge live" id="answerTimer">${fmtClock(d.endsAt)}</span>` : ""}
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
      ${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)}</button>`).join("") + `</div>`;
}

function bars(session, votes) {
  const tally = tallyVotes(votes || {});
  const max = Math.max(1, ...Object.values(tally).map((v) => num(v)));
  return session.players.map((p) => `
    <div class="bar-row">
      <div class="bar-label"><span>${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)}</span><span>${num(tally[p.id])}</span></div>
      <div class="bar"><div style="width:${(num(tally[p.id]) / max) * 100}%"></div></div>
    </div>`).join("");
}

// clock display guard. the old bug: a rebuild could paint
// the full starting time (1:00) for a frame before the tick
// corrected it. now the shown seconds only ever count down
// inside one round, and every render re-syncs from endsAt
let clockGuard = { key: "", endsAt: 0, shown: Infinity, text: "" };
function clockLeft(endsAt) {
  const s = ui.session;
  const key = s ? [s.gameId, s.round, s.data && s.data.phase].join("-") : "";
  const end = num(endsAt, 0);
  let left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  if (clockGuard.key === key && clockGuard.endsAt === end && left > clockGuard.shown) {
    left = clockGuard.shown;
  }
  if (clockGuard.key !== key || clockGuard.endsAt !== end || left < clockGuard.shown) {
    clockGuard = { key, endsAt: end, shown: left, text: "" };
  }
  clockGuard.text = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  return left;
}
function fmtClock(endsAt) {
  clockLeft(endsAt);
  return clockGuard.text;
}
function syncClocks() {
  const s = ui.session;
  if (!s || s.phase !== "play" || !s.data || !s.data.endsAt) return;
  if (!["play", "discuss", "input", "clues"].includes(s.data.phase)) return;
  const left = clockLeft(s.data.endsAt);
  for (const id of ["#gameTimer", "#discussTimer", "#answerTimer"]) {
    const el = $(id);
    if (el && el.textContent !== clockGuard.text) el.textContent = clockGuard.text;
    if (el) el.classList.toggle("low", left <= 10);
  }
}

function resultHtml(session) {
  const d = session.data;
  const r = d.result || {};
  if (r.skipped) return `<div class="prompt">${esc(L("skipped"))}</div>`;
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
        return `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${avatarHtml(p.avatar)}</span>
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
          <b>${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)}</b> ${r.right[p.id] ? esc(L("match")) : esc(L("miss"))}
          <p class="muted" style="margin:8px 0 2px">${esc(L("yourAnswer"))}: <b style="color:var(--paper)">${esc(sub[p.id]?.answer || "")}</b></p>
          <p class="muted" style="margin:2px 0">${esc(L("yourGuessOfThem"))}: <b style="color:var(--paper)">${esc(sub[p.id]?.guess || "")}</b></p>
          <p class="muted" style="margin:2px 0">${esc(L("partnerAnswer"))}: <b style="color:var(--marigold)">${esc(sub[other.id]?.answer || "")}</b></p>
        </div>`;
      return `<div class="prompt">${X(r.prompt)}</div>${row(a, b)}${row(b, a)}
        <p class="center muted">${esc(L("compatibility"))}: <b style="color:var(--marigold)">${compatibility(session.compat.matches, session.compat.total)}%</b></p>`;
    }
    case "deeptalk":
      return `<div class="prompt">${X(r.prompt)}</div>` + session.players.map((p) =>
        `<div class="card" style="margin-bottom:10px"><b>${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)}</b>
         <p style="margin:8px 0 0">${esc((r.submissions || {})[p.id] || "")}</p></div>`).join("");
    case "wouldrather": {
      const picks = r.submissions || {};
      const split = pickSplit(picks);
      const pct = (n) => ui.lang === "bn" ? formatCount(n, "bn") + "%" : n + "%";
      return `<div class="prompt">${esc(L("ratherPrompt"))}<br><small>${r.same ? esc(L("sameChoice")) : esc(L("diffChoice"))}</small></div>
        <div class="options">
          <div class="option ${Object.values(picks).includes("a") ? "sel" : ""}">A · ${X(r.prompt.a)}<span class="sub">${pct(split.aPct)}</span>
            <span class="split-bar"><span style="width:${split.aPct}%"></span></span></div>
          <div class="option ${Object.values(picks).includes("b") ? "sel" : ""}">B · ${X(r.prompt.b)}<span class="sub">${pct(split.bPct)}</span>
            <span class="split-bar"><span style="width:${split.bPct}%"></span></span></div>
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
  const pending = pendingPlayers(session.players, map, exceptId);
  const names = pending.map((p) => avatarHtml(p.avatar, "av-inline") + " " + esc(p.name)).join(" · ");
  return `<p class="center muted">${esc(L("waitingOthers"))}${names ? `<br><b style="color:var(--marigold)">${esc(L("waitingFor"))}: ${names}</b>` : ""}</p>${lockedList(session, map, exceptId)}`;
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
          <div class="timer" id="discussTimer">${fmtClock(d.endsAt)}</div>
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
            <span class="avatar">${avatarHtml(p.avatar)}</span><span class="name">${esc(p.name)}</span>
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
        <p class="muted">${avatarHtml(holder.avatar || "", "av-inline")} ${esc(holder.name || "")} · ${esc(L("foreheadHelp"))}</p>
        ${iAmHolder
          ? `<div class="compat-big">?</div><p class="muted">${ui.lang === "bn" ? "কার্ডটা তোমার কপালে। বাকিরা ক্লু দিচ্ছে!" : "The card is on your forehead. Listen to the clues!"}</p>`
          : `<div class="prompt" style="font-size:clamp(36px,9vw,56px)">${word ? X(word) : "…"}</div>`}
        <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div>
        <p class="muted">${esc(L("correct"))}: <b style="color:var(--marigold)">${num(d.correctCount)}</b>${d.passesLeft > 0 ? ` · ${esc(L("passLimit"))}: <b>${num(d.passesLeft)}</b>` : ""}</p>
        ${session.device === "one" || ui.myId === (session.players.find((p) => p.id !== d.holderId) || {}).id ? `
        <div class="btnrow">
          <button class="btn marigold" data-act="foreCorrect">✓ ${esc(L("correct"))}</button>
          <button class="btn ghost" data-act="forePass" ${d.passesLeft === 0 ? "disabled" : ""}>${esc(L("pass"))}</button>
        </div>` : ""}
      </div>`;
    }
    case "bomb": {
      const holder = session.players.find((p) => p.id === d.holderId) || {};
      const iHold = session.device === "one" || ui.myId === d.holderId;
      return `<div class="card center">${roundHeader(session)}
        <div class="compat-big" style="color:var(--coral)">!</div>
        <div class="prompt">${X(d.category)}</div>
        <p style="font-size:20px"><b>${avatarHtml(holder.avatar || "", "av-inline")} ${esc(holder.name || "")}</b> ${esc(L("bombHolder"))}</p>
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
        const bottle = d.bottle;
        const n = Math.max(1, session.players.length);
        const seats = session.players.map((p, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const x = 50 + Math.cos(a) * 42;
          const y = 50 + Math.sin(a) * 42;
          const landed = bottle && bottle.targetId === p.id;
          return `<span class="bottle-seat ${landed ? "landed" : ""}" style="left:${x}%;top:${y}%">
            ${avatarHtml(p.avatar, "av-inline")}<small>${esc(p.name)}</small></span>`;
        }).join("");
        const deg = bottle ? num(bottle.deg) : 0;
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${esc(L(bottle ? "bottleSpinning" : "bottleSpin"))}</div>
          <div class="bottle-ring">${seats}
            <div class="bottle ${bottle ? "spun" : ""}" style="transform:rotate(${deg}deg)" aria-hidden="true">
              <svg viewBox="0 0 40 120"><path d="M16 4h8v22c0 6 8 10 8 20v62a8 8 0 0 1-8 8h-8a8 8 0 0 1-8-8V46c0-10 8-14 8-20z" fill="#1d7a4f" stroke="#101e6e" stroke-width="3"/><rect x="14" y="52" width="12" height="34" rx="3" fill="#ffc531" stroke="#101e6e" stroke-width="2"/><circle cx="20" cy="10" r="4" fill="#ff5a4e"/></svg>
            </div>
          </div>
          ${bottle
            ? `<p class="muted">${esc(L("bottleSpinning"))}</p>`
            : canSpin
              ? `<button class="btn block" data-act="spin">${esc(L("bottleSpin"))}</button><p class="muted">${esc(L("skipFree"))}</p>`
              : `<p class="muted">${esc(L("waitingHost"))}</p>`}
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
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${esc(L("ratherPrompt"))}</div><p class="center muted">${esc(L("answerLocked"))}</p>${waitingBlock(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("ratherHelp"))}</p>
        <div class="prompt" style="padding-bottom:4px">${esc(L("ratherPrompt"))}</div>
        <div class="options" style="margin-top:6px">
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
        <div class="prompt">❓ ${avatarHtml(turn.avatar || "", "av-inline")} ${esc(turn.name || "")}</div>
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
  return shell(`<div class="layout"><div>${hostBar(s)}${body}
    <div class="btnrow"><button class="btn ghost" data-act="leave">${esc(L("leave"))}</button></div>
  </div>${sideColumn(s)}</div>`);
}

function renderResults() {
  const s = ui.session;
  const rows = computeAwards(s);
  const medals = ["1", "2", "3"];
  const topScore = rows.length ? rows[0].score : 0;
  const winners = rows.filter((r) => r.score === topScore);
  const short = s.players.length < minPlayers(s);
  const compat = s.path === "partner" && s.compat.total
    ? `<div class="compat-big">${compatibility(s.compat.matches, s.compat.total)}%</div>
       <p class="center muted">${esc(L("compatibility"))}</p>` : "";
  const votes = Object.values(s.againVotes || {});
  const againCount = votes.filter((v) => v === "again").length;
  const changeCount = votes.filter((v) => v === "change").length;
  const myVote = (s.againVotes || {})[ui.myId];
  const canHost = s.device === "one" || ui.isHost;
  const changeList = ui.showChangeGame && canHost ? `
    <h3>${esc(L("changeGame"))}</h3>
    <div class="options">
      ${GAMES.filter((g) => g.paths.includes(s.path) && g.id !== s.gameId && s.players.length <= g.max)
        .map((g) => `<button class="option" data-act="changeGamePick" data-v="${g.id}">${X(g.name)}</button>`).join("")}
    </div>` : "";
  return shell(`
    <div class="layout">
      <div class="card reveal">
        <div class="center">
        <h2 style="margin:6px 0">${esc(L("results"))}</h2>
        <p class="muted">${esc(L("winner"))}${winners.length > 1 ? " · " + esc(L("tie")) : ""}: <b style="color:var(--marigold)">${winners.map((r) => esc(r.name)).join(" · ")}</b></p></div>
        ${compat}
        <h3>${esc(L("recap"))}</h3>
        <div class="podium">
          ${rows.map((r, i) => `<div class="player-row ${r.score === topScore ? "winner" : ""}">
            <span class="medal">${medals[i] || (i + 1)}</span>
            <span class="avatar">${avatarHtml(r.avatar)}</span>
            <span class="name">${esc(r.name)}<span class="sub" style="display:block;font-size:13px;font-weight:700;opacity:.85">${esc(L(r.titleKey))}</span></span>
            <span class="score">${r.score} ${esc(L("points"))}</span></div>`).join("")}
        </div>
        ${s.device === "separate" ? `
        <h3>${esc(L("playAgainQ"))}</h3>
        <div class="seg">
          <button class="${myVote === "again" ? "sel" : ""}" data-act="againVote" data-v="again">${esc(L("voteAgain"))}</button>
          <button class="${myVote === "change" ? "sel" : ""}" data-act="againVote" data-v="change">${esc(L("voteChange"))}</button>
        </div>
        ${votes.length ? `<p class="muted center">${esc(L("againVotes", { a: againCount, b: changeCount }))}</p>` : ""}` : ""}
        <div class="btnrow">
          ${canHost ? `<button class="btn marigold" data-act="rematch">${esc(short ? L("backToLobby") : L("rematch"))}</button>
          <button class="btn paper" data-act="changeGameToggle">${esc(L("changeGame"))}</button>` : ""}
          <button class="btn paper" data-act="shareResults">${esc(L("shareResults"))}</button>
          <button class="btn paper" data-act="downloadCard">${esc(L("downloadCard"))}</button>
          <button class="btn ghost" data-act="leave">${esc(L("home"))}</button>
        </div>
        ${changeList}
        ${hostBar(s)}
      </div>
      ${sideColumn(s)}
    </div>
  `);
}

// last painted html. live polls land every 1.5s whether
// anything changed or not, and rebuilding the dom each
// time made cards blink out and replay their entrance
// animation. same html, same dom: leave it alone
let lastHtml = "";
let lastAnimKey = "";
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
  else if (ui.screen === "solo") html = shell(solo.renderShelf());
  else if (ui.screen === "soloGame") html = shell(solo.renderGame(ui.soloId));
  else html = renderHome();
  // pull-to-refresh stays free on home and setup screens.
  // inside a room it is blocked, so a stray pull mid-game
  // cannot yank the player out of the round
  document.documentElement.classList.toggle("in-room", !!ui.session);
  document.body.classList.toggle("in-room", !!ui.session);
  const scrollKey = ui.session
    ? [ui.session.phase, ui.session.data && ui.session.data.phase, num(ui.session.round), ui.session.gameId,
       ui.session.device === "one" ? ui.passKey + "|" + (ui.pendingPassKey || "") : ""].join("-")
     : ui.screen + (ui.soloId || "");
  // entrance animations play once per screen or phase.
  // a rebuild on the same screen (toast, a vote landing)
  // must not replay the results slam from invisible
  const animKey = scrollKey + "|" + (ui.confirmLeave ? "leave" : "");
  root.classList.toggle("no-anim", !!lastHtml && animKey === lastAnimKey);
  if (html === lastHtml) {
    if (ui.scrollKey && scrollKey !== ui.scrollKey) window.scrollTo(0, 0);
    ui.scrollKey = scrollKey;
    lastAnimKey = animKey;
    floatNewReactions();
    return;
  }
  lastHtml = html;
  lastAnimKey = animKey;
  // a live update must not steal the keyboard mid-typing
  const active = document.activeElement;
  const focusId = active && active.id && /INPUT|TEXTAREA/.test(active.tagName) ? active.id : "";
  const caret = focusId && typeof active.selectionStart === "number" ? active.selectionStart : null;
  root.innerHTML = html;
  bindSecretBox();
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
  afterRender();
}

// things that live outside the html string: crop canvas,
// chat scroll position, floating reactions. none of them
// may force a rebuild on their own
const seenReactions = new Set();
let reactionsPrimedFor = "";
function floatNewReactions() {
  const s = ui.session;
  if (!s) return;
  const key = s.code || "one";
  if (reactionsPrimedFor !== key) {
    reactionsPrimedFor = key;
    for (const r of s.reactions || []) seenReactions.add(r.id);
    return;
  }
  let layer = document.getElementById("floatLayer");
  for (const r of s.reactions || []) {
    if (seenReactions.has(r.id)) continue;
    seenReactions.add(r.id);
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "floatLayer";
      document.body.appendChild(layer);
    }
    const el = document.createElement("span");
    el.className = "float-react";
    el.textContent = r.icon;
    el.style.left = (8 + Math.random() * 78) + "vw";
    layer.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }
}

function afterRender() {
  syncClocks();
  if (ui.screen === "soloGame" && ui.soloId) solo.mount(ui.soloId);
  bindCrop();
  floatNewReactions();
  const s = ui.session;
  if (s && ui.chatOpen) {
    const chat = s.chat || [];
    if (chat.length) ui.chatSeenId = chat[chat.length - 1].id;
    if (chat.length !== ui.chatScrollCount) {
      ui.chatScrollCount = chat.length;
      const box = $("#chatMsgs");
      if (box) box.scrollTop = box.scrollHeight;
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
  lastGuestStamp = "";
  const code = ui.session && ui.session.code;
  clearSeat(code);
  transport.clearPresence();
  transport.close();
  ui.session = null;
  ui.myId = "";
  ui.isHost = false;
  ui.screen = "home";
  ui.error = "";
  ui.passKey = "";
  ui.confirmLeave = false;
  ui.chatOpen = false;
  ui.chatSeenId = "";
  ui.chatScrollCount = -1;
  ui.avatarTarget = null;
  ui.crop = null;
  ui.showChangeGame = false;
  reactionsPrimedFor = "";
  releaseWakeLock();
  render();
}

function onSyncStatus(ok) {
  const was = ui.online;
  ui.online = !!ok && navigator.onLine !== false;
  if (ui.online && !was && ui.session) toast(L("backOnline"));
  if (was !== ui.online) render();
}

function attachHost(code) {
  transport.listen(code, null, hostOnAction, ui.myId, onSyncStatus);
}

function attachGuest(code) {
  transport.listen(code, guestOnState, null, ui.myId, onSyncStatus);
}

// stamp of the last guest state we actually painted.
// the poller hands us the same room every 1.5s; identical
// state needs no repaint, no seat rewrite, nothing
let lastGuestStamp = "";
// every public state the host publishes lands here
function guestOnState(state) {
  if (ui.isHost || !state) return; // host keeps its own full copy
  const code = state.code;
  sanitizeSessionNumbers(state);
  const wasIn = ui.session && ui.session.players.some((p) => p.id === ui.myId);
  if (state.data && state.data.mySecret) {
    state.data.secrets = { ...(state.data.secrets || {}), [ui.myId]: state.data.mySecret };
  }
  const stamp = JSON.stringify(state);
  if (stamp === lastGuestStamp && ui.session) return;
  lastGuestStamp = stamp;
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
    attachHost(code);
    toast(L("youAreHost"));
    // pick up the full room copy the old host left behind.
    // adoptHandover writes the room doc first, while the
    // handover doc still exists, then deletes it
    if (IS_LIVE) {
      adoptHandover(transport, code, ui.session, transport.uid)
        .then(({ session }) => { ui.session = session; saveHostSession(); saveSeat(); render(); })
        .catch(() => {});
    } else {
      const full = JSON.parse(localStorage.getItem("pd_room_" + code) || "null");
      if (full && full.hostId === ui.myId) ui.session = full;
      transport.publish(ui.session);
      saveHostSession();
    }
  }
  saveSeat();
  maybeBuzzTurn();
  maybeCueReveal(state);
  render();
}

// sit back down in a room this phone already belongs to.
// used by manual rejoin and by auto-restore after refresh
function sitInRoom(room, playerId) {
  const player = room.players.find((x) => x.id === playerId);
  if (!player) return false;
  ui.path = room.path;
  ui.device = "separate";
  ui.gameId = room.gameId;
  ui.myId = player.id;
  ui.isHost = room.hostId === player.id;
  ui.error = "";
  if (ui.isHost) {
    // restore the host full copy when this phone has one,
    // so secrets and the round survive the refresh
    let snapshot = null;
    try { snapshot = JSON.parse(localStorage.getItem("pd_host_" + room.code) || "null"); } catch {}
    ui.session = snapshot && snapshot.hostId === player.id &&
      snapshot.players.some((x) => x.id === player.id) ? snapshot : room;
    attachHost(room.code);
    transport.publish(ui.session);
    saveHostSession();
    transport.heartbeat(ui.session.players.length);
  } else {
    // guests only ever hold public state plus their own secret,
    // re-fetched by the poller from the private doc
    const mine = room.data && room.data.secrets ? room.data.secrets[player.id] : null;
    ui.session = publicSession(room);
    if (mine) {
      ui.session.data.mySecret = mine;
      ui.session.data.secrets = { [player.id]: mine };
    }
    attachGuest(room.code);
  }
  saveSeat();
  armBackGuard();
  requestWakeLock();
  return true;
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
    attachHost(session.code);
    sessionStorage.setItem("pd_identity_" + session.code, JSON.stringify({ playerId: host.id, name }));
    saveHostSession();
    saveSeat();
    armBackGuard();
    requestWakeLock();
    transport.heartbeat(session.players.length);
    cue("join"); buzz(50);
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
  const fail = (msg) => { ui.busy = ""; ui.error = msg; cue("error"); render(); };
  let room;
  try {
    if (IS_LIVE) await transport.auth();
    room = await transport.fetchRoom(code);
  } catch (err) {
    console.error(err);
    fail(L("syncError"));
    return;
  }
  if (!room) { noteJoinTry(); fail(L("wrongCode")); return; }
  if (roomExpired(room)) { fail(L("roomExpired")); return; }

  // same phone, same seat: saved seat first, old tab identity next
  const seat = parseSavedSession(localStorage.getItem("pd_session"));
  const tabSaved = JSON.parse(sessionStorage.getItem("pd_identity_" + code) || "null");
  const savedId = (seat && seat.code === code && seat.playerId) ||
    (tabSaved && tabSaved.playerId) || "";
  const existing = savedId && room.players.find((x) => x.id === savedId);
  ui.error = "";

  if (existing) {
    // live seat belongs to one anonymous uid. if this phone
    // lost that identity, the seat cannot be claimed again
    if (IS_LIVE && seat && seat.code === code && seat.uid && seat.uid !== transport.uid) {
      clearSeat(code);
      fail(L("sessionExpired"));
      return;
    }
    sitInRoom(room, existing.id);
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
    ui.path = room.path;
    ui.device = "separate";
    ui.gameId = room.gameId;
    ui.session = publicSession(room);
    ui.myId = player.id;
    ui.isHost = false;
    sessionStorage.setItem("pd_identity_" + code, JSON.stringify({ playerId: player.id, name }));
    transport.code = code;
    attachGuest(code);
    saveSeat();
    armBackGuard();
    requestWakeLock();
    // host applies the join and publishes back
    setTimeout(() => transport.sendAction({ type: "join", playerId: player.id, player }), 60);
    toast(L("waitingHost"));
  }
  ui.busy = "";
  render();
}

// refresh, tab kill, browser restart: walk straight back in.
// a dead room or a lost identity lands home with a clear word,
// never a ghost seat and never someone else's seat
async function restoreSeat() {
  // one phone game first, it never leaves this device
  try {
    const one = JSON.parse(localStorage.getItem("pd_one_session") || "null");
    if (one && one.session && one.session.device === "one" &&
        one.session.players && one.session.players.length &&
        Date.now() - num(one.savedAt) < 6 * 60 * 60 * 1000) {
      ui.session = sanitizeSessionNumbers(one.session);
      ui.myId = ui.session.players[0].id;
      ui.isHost = true;
      ui.path = ui.session.path;
      ui.device = "one";
      ui.gameId = ui.session.gameId;
      ui.passKey = one.passKey || "";
      armBackGuard();
      requestWakeLock();
      render();
      toast(L("rejoin"));
      return;
    }
    if (one) localStorage.removeItem("pd_one_session");
  } catch {}

  const seat = parseSavedSession(localStorage.getItem("pd_session"));
  if (!seat) { render(); return; }
  ui.restoring = true;
  ui.toast = L("restoring");
  render();
  try {
    if (IS_LIVE) await transport.auth();
    if (IS_LIVE && seat.uid && seat.uid !== transport.uid) {
      clearSeat(seat.code);
      ui.restoring = false;
      render();
      toast(L("sessionExpired"));
      return;
    }
    const { status, room } = await transport.fetchRoomStatus(seat.code);
    ui.restoring = false;
    if (!room) {
      // 404 is a dead room. anything else is probably the
      // network, so keep the seat and let them retry by hand
      if (status === 404) {
        clearSeat(seat.code);
        render();
        toast(L("sessionEnded"));
      } else {
        render();
        toast(L("syncError"));
      }
      return;
    }
    if (roomExpired(room)) {
      clearSeat(seat.code);
      render();
      toast(L("roomExpired"));
      return;
    }
    if (!room.players.some((x) => x.id === seat.playerId)) {
      clearSeat(seat.code);
      render();
      toast(L("sessionEnded"));
      return;
    }
    sitInRoom(room, seat.playerId);
    render();
    toast(L("rejoin"));
  } catch (err) {
    ui.restoring = false;
    render();
    toast(L("syncError"));
  }
}

// browser back must not silently kill a live room.
// one guard entry sits behind the game; back asks first
let backGuardArmed = false;
function armBackGuard() {
  if (backGuardArmed) return;
  backGuardArmed = true;
  try { history.pushState({ pdGuard: true }, ""); } catch {}
}
window.addEventListener("popstate", () => {
  backGuardArmed = false;
  if (!ui.session) return;
  if (ui.session.phase === "play" || ui.session.phase === "config") {
    ui.confirmLeave = true;
    render();
  } else {
    ACTIONS.leave();
  }
});

// keep the screen awake mid-game where the phone allows it.
// fail-soft everywhere, released on leave and when hidden
let wakeLock = null;
async function requestWakeLock() {
  try {
    if (wakeLock || !navigator.wakeLock || document.visibilityState !== "visible") return;
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch { wakeLock = null; }
}
function releaseWakeLock() {
  try { if (wakeLock) wakeLock.release(); } catch {}
  wakeLock = null;
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && ui.session) {
    requestWakeLock();
    // coming back from another app: poll right away instead
    // of waiting for the next tick, timers catch up too
    if (ui.session.device === "separate" && !ui.isHost) {
      transport.fetchRoom(ui.session.code).then((room) => {
        if (room) guestOnState(room);
      }).catch(() => {});
    }
  }
});
window.addEventListener("online", () => onSyncStatus(true));
window.addEventListener("offline", () => onSyncStatus(false));

let lastRevealKey = "";
function maybeCueReveal(state) {
  const s = state || ui.session;
  if (!s || !s.data) return;
  const key = [s.round, s.phase, s.data.phase].join("-");
  if (key === lastRevealKey) return;
  lastRevealKey = key;
  if (s.data.phase === "roundEnd") cue("reveal");
  if (s.phase === "results") cue("win");
}

// a soft buzz when the turn lands on this phone.
// sound toggle governs it, same as blips
function maybeBuzzTurn() {
  const s = ui.session;
  if (!s || s.device !== "separate" || s.phase !== "play" || !ui.sound) return;
  const d = s.data || {};
  const mine = d.currentId === ui.myId || d.turnId === ui.myId || d.holderId === ui.myId;
  const key = [s.round, d.phase, d.currentId || "", d.turnId || "", d.holderId || ""].join("-");
  if (mine && key !== ui.lastTurnKey) {
    ui.lastTurnKey = key;
    buzz([50, 40, 50]);
    cue("turn");
  }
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
  loadGameConfig(ui.gameId);
  ui.myId = players[0].id;
  ui.isHost = true;
  ui.error = "";
  ui.emojiTurn = 0;
  saveSeat();
  armBackGuard();
  requestWakeLock();
  cue("join"); buzz(50);
  render();
}

async function makeCardCanvas() {
  const s = ui.session;
  const rows = computeAwards(s);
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
  ctx.fillText(pickText(ui.lang, gameById(s.gameId).name) + " · " + L("recap"), 68, 516);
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
  const step = Math.min(118, Math.floor((1180 - y) / Math.max(1, rows.length)));
  for (const [i, row] of rows.entries()) {
    const tiedTop = rows.length && row.score === rows[0].score;
    if (tiedTop) { ctx.fillStyle = "#ffc531"; ctx.fillRect(48, y - step * 0.72, 984, step * 0.94); }
    // avatar tile: photo when we have one, poster colour
    // plus initial otherwise, legacy emoji as itself
    const tile = Math.min(72, step * 0.72);
    const tx = 68;
    const ty = y - tile * 0.82;
    let drew = false;
    if (isPhotoAvatar(row.avatar)) {
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = row.avatar;
        });
        ctx.save();
        ctx.beginPath(); ctx.arc(tx + tile / 2, ty + tile / 2, tile / 2, 0, 7); ctx.clip();
        ctx.drawImage(img, tx, ty, tile, tile);
        ctx.restore();
        drew = true;
      } catch {}
    }
    if (!drew) {
      const poster = posterAvatar(row.avatar);
      ctx.fillStyle = poster ? (AV_BG[poster.bg] || "#ffc531") : "#fff7e8";
      ctx.fillRect(tx, ty, tile, tile);
      ctx.font = "800 " + Math.floor(tile * 0.62) + "px 'Hind Siliguri', system-ui, sans-serif";
      ctx.fillStyle = "#101e6e";
      ctx.textAlign = "center";
      ctx.fillText(poster ? (row.name || "?").slice(0, 1).toUpperCase() : row.avatar,
        tx + tile / 2, ty + tile * 0.72);
      ctx.textAlign = "left";
    }
    ctx.font = "800 " + Math.min(54, Math.floor(step * 0.5)) + "px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = tiedTop ? "#101e6e" : "#fff7e8";
    ctx.fillText(`${i + 1}  ${row.name}`, tx + tile + 24, y - step * 0.12);
    ctx.font = "700 " + Math.min(36, Math.floor(step * 0.34)) + "px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = tiedTop ? "#45509e" : "#ffc531";
    ctx.fillText(L(row.titleKey), tx + tile + 24, y + step * 0.3);
    ctx.font = "800 " + Math.min(58, Math.floor(step * 0.55)) + "px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = tiedTop ? "#101e6e" : "#fff7e8";
    ctx.textAlign = "right";
    ctx.fillText(String(row.score), 1004, y);
    ctx.textAlign = "left";
    y += step;
  }
  ctx.font = "700 40px 'Hind Siliguri', system-ui, sans-serif";
  ctx.fillStyle = "#c9d2ff";
  ctx.fillText(L("tagline"), 68, 1278);
  return canvas;
}

async function downloadCard() {
  const canvas = await makeCardCanvas();
  const a = document.createElement("a");
  a.download = "partydoor-result.png";
  a.href = canvas.toDataURL("image/png");
  a.click();
  cue("win");
}

function shareText() {
  const s = ui.session;
  const rows = computeAwards(s).map((r) => ({
    name: r.name, score: r.score, title: L(r.titleKey),
  }));
  return buildShareText(ui.lang, {
    game: pickText(ui.lang, gameById(s.gameId).name),
    rows,
    compat: s.path === "partner" && s.compat.total
      ? compatibility(s.compat.matches, s.compat.total) : null,
    url: location.origin + location.pathname,
  });
}

async function shareResults() {
  const text = shareText();
  try {
    const canvas = await makeCardCanvas();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob && navigator.canShare) {
      const file = new File([blob], "partydoor-result.png", { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        cue("win");
        return;
      }
    }
    if (navigator.share) {
      await navigator.share({ text });
      cue("win");
      return;
    }
    throw new Error("no share");
  } catch (err) {
    if (err && err.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(text);
      toast(L("shareCopied"));
      cue("pop");
    } catch {
      toast(text.split("\n")[0]);
    }
  }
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
  goSolo() { ui.screen = "solo"; ui.soloId = ""; render(); },
  game(el) {
    ui.gameId = el.dataset.v;
    ui.error = "";
    ui.form.config = {};
    if (ui.device === "one") {
      const game = gameById(ui.gameId);
      const count = ui.path === "partner" ? 2 : Math.max(game.min, 3);
      ui.names = Array.from({ length: count }, (_, i) => ({ name: "", avatar: POSTER_AVATARS[i % POSTER_AVATARS.length].id }));
      ui.screen = "oneSetup";
    } else ui.screen = "create";
    render();
  },
  avatarOpen(el) {
    ui.avatarTarget = { kind: el.dataset.kind || "form", i: Number(el.dataset.i || 0) };
    render();
  },
  avatarClose() { ui.avatarTarget = null; render(); },
  avatarPick(el) { applyAvatarValue(el.dataset.v); },
  cropCancel() { ui.crop = null; render(); },
  cropUse() {
    const url = cropToDataUrl();
    if (!url) { toast(L("photoError")); return; }
    applyAvatarValue(url);
  },
  addName() { ui.names.push({ name: "", avatar: POSTER_AVATARS[ui.names.length % POSTER_AVATARS.length].id }); render(); },
  removeName(el) { ui.names.splice(Number(el.dataset.i), 1); render(); },
  startOne,
  createRoom,
  joinRoom,
  leave() {
    const session = ui.session;
    const midGame = session && (session.phase === "play" || session.phase === "config" ||
      (ui.isHost && session.players.length > 1 && session.phase === "lobby"));
    if (midGame && !ui.confirmLeave) {
      ui.confirmLeave = true;
      render();
      return;
    }
    return ACTIONS.leaveYes();
  },
  stay() { ui.confirmLeave = false; render(); },
  updateNow() {
    // the player tapped, so reloading now is their call.
    // the seat restore walks them straight back in
    updateTapped = true;
    if (waitingWorker) {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
      setTimeout(() => location.reload(), 2000);
    } else {
      location.reload();
    }
  },
  async leaveYes() {
    ui.confirmLeave = false;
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
    }
    resetToHome();
  },
  async copyCode() {
    const code = ui.session && ui.session.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast(L("codeCopied"));
      cue("pop");
    } catch {
      // clipboard blocked (old ios): show the code plainly
      toast(formatCode(code));
    }
  },
  kick(el) { myAction("kick", el.dataset.v); },
  toConfig() { loadGameConfig(ui.session.gameId); myAction("toConfig"); },
  seg(el) {
    ui.error = "";
    ui.form.config = ui.form.config || {};
    // keep typed custom words when another setting is tapped
    const words = $("#customWords");
    if (words) ui.form.config.customWords = words.value;
    const prompts = $("#customPrompts");
    if (prompts) ui.form.config.customPrompts = prompts.value;
    const numeric = ["rounds", "answerSecs", "discussSecs", "foreheadSecs", "passLimit", "maxPlayers"];
    ui.form.config[el.dataset.name] = numeric.includes(el.dataset.name)
      ? Number(el.dataset.v) : el.dataset.v;
    // presets set a bundle, any later tweak flips to custom
    if (el.dataset.name === "preset") {
      const bundles = {
        quick: { rounds: 1, discussSecs: 30, answerSecs: 30, foreheadSecs: 30, bombFuse: "fast", difficulty: "normal" },
        classic: { rounds: 3, discussSecs: 90, answerSecs: 0, foreheadSecs: 60, bombFuse: "normal", difficulty: "normal" },
        chaos: { rounds: 5, discussSecs: 60, answerSecs: 30, foreheadSecs: 90, bombFuse: "fast", difficulty: "chaos" },
      };
      Object.assign(ui.form.config, bundles[el.dataset.v] || {});
    } else if (ui.form.config.preset && ui.form.config.preset !== "custom") {
      ui.form.config.preset = "custom";
    }
    saveGameConfig();
    // guests watch the settings land, live
    if (ui.session && ui.session.phase === "config" && ui.isHost) {
      myAction("configPreview", { ...ui.form.config });
    }
    render();
  },
  applyConfig() {
    const cfg = { ...(ui.form.config || {}) };
    cfg.rounds = cfg.rounds || 3;
    if ($("#customWords")) cfg.customWords = $("#customWords").value;
    else if (ui.form.customWords) cfg.customWords = ui.form.customWords;
    if ($("#customPrompts")) cfg.customPrompts = $("#customPrompts").value;
    ui.form.config = { ...cfg };
    saveGameConfig();
    try { localStorage.setItem("pd_seen_" + ui.session.gameId, "1"); } catch {}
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
  helpOpen(el) {
    ui.helpId = el.dataset.v;
    try { localStorage.setItem("pd_seen_" + ui.helpId, "1"); } catch {}
    // host / one phone: pause the clock while reading.
    // guests cannot pause the room, the note says so
    const s = ui.session;
    ui.helpPaused = false;
    if (s && s.phase === "play" && s.data && s.data.endsAt && !s.paused
      && (s.device === "one" || ui.isHost)) {
      ui.helpPaused = true;
      myAction("pause", true);
    }
    cue("tap");
    render();
  },
  helpClose() {
    ui.helpId = "";
    if (ui.helpPaused && ui.session && ui.session.paused) myAction("pause", false);
    ui.helpPaused = false;
    render();
  },
  passReady() { ui.passKey = ui.pendingPassKey; cue("tap"); saveSeat(); render(); },
  react(el) {
    const pid = ui.session && ui.session.device === "one" ? actorId(ui.session) : ui.myId;
    act({ type: "react", playerId: pid, value: el.dataset.v });
    cue("pop");
  },
  chatOpen() {
    ui.chatOpen = true;
    const chat = (ui.session && ui.session.chat) || [];
    if (chat.length) ui.chatSeenId = chat[chat.length - 1].id;
    render();
    const input = $("#chatInput");
    if (input && window.innerWidth > 860) input.focus();
  },
  chatClose() { ui.chatOpen = false; render(); },
  chatSend() {
    const value = ($("#chatInput")?.value || ui.form.chatInput || "").trim();
    if (!value) return;
    if (Date.now() - ui.lastChatAt < 1500) return;
    ui.lastChatAt = Date.now();
    ui.form.chatInput = "";
    myAction("chat", { text: value });
    render();
  },
  quickPhrase(el) {
    if (Date.now() - ui.lastChatAt < 1500) return;
    ui.lastChatAt = Date.now();
    myAction("chat", { phrase: el.dataset.v });
  },
  chatToggle() { myAction("chatToggle", ui.session.chatOn === false); },
  lockRoom() { myAction("lockRoom", !ui.session.joinLock); },
  skipRound() { ui.passKey = ""; myAction("skip"); },
  pauseToggle() { myAction("pause", !ui.session.paused); },
  againVote(el) { myAction("againVote", el.dataset.v); },
  changeGameToggle() { ui.showChangeGame = !ui.showChangeGame; render(); },
  changeGamePick(el) {
    ui.showChangeGame = false;
    loadGameConfig(el.dataset.v);
    myAction("changeGame", el.dataset.v);
  },
  shareResults,
  async makeHost(el) {
    const session = ui.session;
    const nextHost = session.players.find((x) => x.id === el.dataset.v);
    if (!nextHost || !ui.isHost) return;
    // handover first, then publish the transfer, then sit
    // down as a guest. same order as leaving as host
    const copy = JSON.parse(JSON.stringify(session));
    applyAction(copy, { type: "transferHost", playerId: ui.myId, value: nextHost.id });
    try { await transport.handOver(copy, nextHost); } catch {}
    myAction("transferHost", nextHost.id);
    ui.isHost = false;
    attachGuest(session.code);
    saveSeat();
    toast(L("hostStarts"));
    render();
  },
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
    cue("pop"); buzz(35);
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
    cue("reveal"); buzz(40);
    myAction("spin");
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
  rematch() { loadGameConfig(ui.session.gameId); ui.showChangeGame = false; myAction("rematch"); },
  downloadCard,
};

document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-act]");
  if (!el || el.disabled) return;
  if (el.classList.contains("modal-back") && event.target !== el) return;
  // a long-press on a who-am-i card crosses it out, not a guess
  if (el.dataset.act === "boardCard" && Date.now() - (ui.longPressAt || 0) < 400) return;
  if (el.dataset.act.startsWith("solo:")) { solo.handle(el.dataset.act, el); return; }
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
// keyboard open on phones: keep the field and its button
// visible instead of buried under the keyboard
document.addEventListener("focusin", (event) => {
  const el = event.target;
  if (!el || !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
  setTimeout(() => {
    try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch {}
  }, 320);
});
document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.name === "lieIndex") ui.form.lieIndex = el.value;
  if ((el.id === "photoCam" || el.id === "photoGal") && el.files && el.files[0]) {
    loadPhotoFile(el.files[0]);
    el.value = "";
  }
});
document.addEventListener("input", (event) => {
  if (event.target.id === "cropZoom" && ui.crop) {
    ui.crop.zoom = Number(event.target.value) || 1;
    const canvas = $("#cropCanvas");
    if (canvas) drawCrop(canvas.getContext("2d"), canvas.width);
  }
});
document.addEventListener("keydown", (event) => {
  if (event.target.id === "chatInput" && event.key === "Enter") {
    event.preventDefault();
    ACTIONS.chatSend();
  }
  if (event.key === "Escape" && ui.helpId) ACTIONS.helpClose();
  else if (event.key === "Escape" && ui.chatOpen) ACTIONS.chatClose();
});

// timers: forehead, bomb, discuss and answer clocks all
// read endsAt, so every phone counts the same seconds.
// syncClocks guards the display so it never jumps back up
let lastBottleAt = 0;
setInterval(() => {
  const s = ui.session;
  if (!s || s.phase !== "play") return;
  const d = s.data;
  const hostSide = s.device === "one" || ui.isHost;
  // bottle: everyone hears the spin start, host opens choose
  if (s.gameId === "truthdare" && d.phase === "spin" && d.bottle) {
    if (d.bottle.at !== lastBottleAt) { lastBottleAt = d.bottle.at; cue("reveal"); buzz(35); }
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = reduced ? 500 : 2700;
    if (hostSide && !s.paused && Date.now() - num(d.bottle.at) > wait) myAction("bottleDone");
  }
  if (s.paused) return;
  syncClocks();
  if (d.endsAt && ["play", "discuss", "input", "clues"].includes(d.phase)) {
    const left = clockLeft(d.endsAt);
    if (left <= 0 && hostSide) {
      buzz([80, 60, 80]);
      if (s.gameId === "forehead" && d.phase === "play") myAction("timeUp");
      else if (d.phase !== "play") myAction("answerTimeUp");
    }
  }
  if (s.gameId === "bomb" && d.phase === "play" && hostSide && Date.now() >= d.explodeAt) {
    buzz([120, 60, 160]);
    myAction("explode");
  }
}, 200);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  ui.installPrompt = event;
  render();
});

// updates: a new service worker installs and waits.
// we show a tap-to-update banner and only reload when
// the player taps it, never mid-game on our own
let waitingWorker = null;
let updateTapped = false;
if ("serviceWorker" in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (updateTapped) location.reload();
  });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    const offer = (worker) => {
      if (!worker) return;
      waitingWorker = worker;
      if (!ui.updateReady) { ui.updateReady = true; render(); }
    };
    if (reg.waiting && hadController) offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
      });
    });
    // a phone can keep this page open for days. check for
    // a new version now and then, and on coming back
    const check = () => reg.update().catch(() => {});
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
  }).catch(() => {});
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
restoreSeat();
