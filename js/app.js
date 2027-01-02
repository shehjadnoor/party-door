// partydoor ui. one phone runs locally, separate phones sync via transport.
import {
  CUSTOM_GAMES, GAMES, POSTER_AVATARS, REACTIONS, applyAction, computeAwards, deckInfo,
  NO_POINT_GAMES, contentReady, gameById, minPlayers, newPlayer, newSession, pointsMatter, setContent,
} from "./games.js?v=36";
import { STRINGS, pickText, t } from "./i18n.js?v=36";
import {
  PHOTO_AVATAR_MAX, QUICK_PHRASES, buildShareText, chatUnread, checkActionSender, cleanAvatar, cleanName,
  cleanPack, cleanPairDoc, cleanPairText, cleanReveal, compatibility, dayKey, escapeHtml,
  formatCode, formatCount, guessMatches, isPhotoAvatar, isValidCode, makeRoomCode,
  normalize, num, pairCommitment, pairQuestionIndex, pairStreakNext, parseCustomWords,
  parseSavedSession, pendingPlayers, pickSplit, posterAvatar, roomExpired,
  sanitizeSessionNumbers, sortedPlayers, tallyVotes, uniqueName, validOneSession, verifyReveal,
} from "./logic.js?v=36";
import { DemoTransport, IS_LIVE, adoptHandover, makeTransport, publicSession } from "./transport.js?v=36";

const $ = (sel) => document.querySelector(sel);
const transport = makeTransport();
// demo pair/pack storage when live rules are not pasted yet
const demoTransport = new DemoTransport();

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
  chatOpen: true,
  chatSeenId: "",
  chatDividerId: "",
  chatNewCount: 0,
  chatAnchor: null,
  chatJustOpened: false,
  chatInView: false,
  chatRoomKey: "",
  lastChatAt: 0,
  showChangeGame: false,
  passKey: "",
  error: "",
  toast: "",
  spinning: false,
  busy: "",
  scrollKey: "",
  installPrompt: null,
  // true from the second visit on. first visit sets it
  returning: (() => {
    try {
      const seen = !!localStorage.getItem("pd_returning");
      localStorage.setItem("pd_returning", "1");
      return seen;
    } catch { return false; }
  })(),
  stats: null,
  online: navigator.onLine !== false,
  confirmLeave: false,
  updateReady: false,
  restoring: false,
  lastTurnKey: "",
  helpId: "",
  helpPaused: false,
  pair: null,
  pairDoc: null,
  pairEnded: false,
  pairError: "",
  pairBusy: "",
  pairConfirmLeave: false,
  pairVerified: null,
  packCode: "",
  packDemo: false,
};

const L = (key, vars) => t(ui.lang, key, vars);
const X = (item) => escapeHtml(pickText(ui.lang, item));
const esc = escapeHtml;
// display numbers in the ui language, sign kept
const fmt = (n) => (num(n) < 0 ? "-" : "") + formatCount(Math.abs(num(n)), ui.lang);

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

// soft ui cues, synth only. phone speakers are tiny, so the
// cues sit in the mid range phones actually reproduce, with a
// quiet octave harmonic on top and a compressor keeping the
// loud ones safe. sound only where it means something:
// correct, wrong, reveal, win, your turn, join, countdown,
// bottle landing. no click spam on every tap
let audioCtx = null;
let audioMaster = null;
function audio() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 6500;
      filter.Q.value = 0.4;
      // a little presence where phone speakers are strongest
      const presence = audioCtx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 1800;
      presence.Q.value = 0.8;
      presence.gain.value = 4;
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      audioMaster = audioCtx.createGain();
      audioMaster.gain.value = 0.85;
      filter.connect(presence).connect(comp).connect(audioMaster).connect(audioCtx.destination);
      audioMaster.filter = filter;
    }
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch { return null; }
}
// unlock inside a real gesture: create + resume + one silent
// buffer, which is what ios safari needs before any cue can
// sound. android chrome wants the resume in the gesture too.
// note: the ios silent switch still mutes webaudio and no
// web page can override it, so buzz + visuals stay as backup
function unlockAudio() {
  if (!ui.sound) return;
  if (audioCtx && audioCtx.state === "running") return;
  const ctx = audio();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
for (const type of ["pointerdown", "touchend", "click", "keydown"]) {
  window.addEventListener(type, unlockAudio, { passive: true });
}
// back from another app or a call: the context often lands
// in suspended/interrupted, wake it before the next cue
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && ui.sound && audioCtx) audioCtx.resume().catch(() => {});
});
window.addEventListener("pageshow", () => {
  if (ui.sound && audioCtx) audioCtx.resume().catch(() => {});
});

function tone(freq, { dur = 0.22, gain = 0.55, type = "sine", delay = 0, glideTo = 0 } = {}) {
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const env = ctx.createGain();
  // gentle attack, long soft tail, never a click
  env.gain.setValueAtTime(0.001, now);
  env.gain.exponentialRampToValueAtTime(gain, now + 0.018);
  env.gain.exponentialRampToValueAtTime(0.001, now + dur);
  env.connect(audioMaster.filter);
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, now + dur);
  osc.connect(env);
  osc.start(now);
  osc.stop(now + dur + 0.02);
  // quiet octave harmonic, helps small speakers hear the note
  const harm = ctx.createOscillator();
  const harmGain = ctx.createGain();
  harm.type = "sine";
  harm.frequency.setValueAtTime(freq * 2, now);
  if (glideTo) harm.frequency.exponentialRampToValueAtTime(glideTo * 2, now + dur);
  harmGain.gain.value = 0.32;
  harm.connect(harmGain).connect(env);
  harm.start(now);
  harm.stop(now + dur + 0.02);
}

const CUES = {
  join() { tone(784, { dur: 0.26, gain: 0.55 }); tone(1046.5, { dur: 0.32, gain: 0.5, delay: 0.09 }); },
  turn() { tone(659.25, { dur: 0.24, gain: 0.55, type: "triangle" }); tone(987.77, { dur: 0.34, gain: 0.55, delay: 0.11 }); },
  correct() { tone(784, { dur: 0.2, gain: 0.6 }); tone(1174.7, { dur: 0.34, gain: 0.6, delay: 0.08 }); },
  wrong() { tone(440, { dur: 0.28, gain: 0.42, type: "triangle", glideTo: 349.23 }); },
  reveal() {
    tone(659.25, { dur: 0.36, gain: 0.52 });
    tone(830.61, { dur: 0.4, gain: 0.5, delay: 0.08 });
    tone(1046.5, { dur: 0.5, gain: 0.5, delay: 0.16 });
  },
  win() {
    [784, 987.77, 1174.7, 1568].forEach((f, i) =>
      tone(f, { dur: 0.5, gain: 0.52, delay: i * 0.1 }));
  },
  daily() {
    [784, 987.77, 1174.7, 1568, 1174.7, 1568].forEach((f, i) =>
      tone(f, { dur: 0.45, gain: 0.52, delay: i * 0.11 }));
  },
  count() { tone(880, { dur: 0.16, gain: 0.55, type: "triangle" }); },
  land() { tone(587.33, { dur: 0.2, gain: 0.55, type: "triangle" }); tone(880, { dur: 0.32, gain: 0.55, delay: 0.09 }); },
  error() { tone(440, { dur: 0.28, gain: 0.45, type: "triangle", glideTo: 349.23 }); },
};
function cue(name) {
  if (!ui.sound) return;
  try { CUES[name] && CUES[name](); } catch {}
}

// the sound toggle gates vibration too, one switch for both
function buzz(pattern = 40) {
  if (!ui.sound) return;
  if (navigator.vibrate) navigator.vibrate(pattern);
}

let toastTimer = 0;
function toast(msg) {
  ui.toast = msg;
  render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast = ""; render(); }, 2600);
}

// sync failures surface, never vanish: the reconnect
// banner stays up (ui.online false) and a throttled toast
// says so. retryPending runs on reconnect + interval
// below, never inside onError, so a dead network cannot
// spin a retry loop
let lastSyncToastAt = 0;
let publishInFlight = 0;
function surfaceSyncError() {
  if (!ui.session || ui.session.device !== "separate") return;
  ui.online = false;
  if (Date.now() - lastSyncToastAt > 10000) {
    lastSyncToastAt = Date.now();
    toast(L("reconnecting"));
  } else render();
}
transport.onError = surfaceSyncError;
demoTransport.onError = surfaceSyncError;

// publish/send results checked, not just fired: a failed
// write surfaces even if onError was throttled. the
// in-flight count keeps retryPending from queueing a
// stale snapshot behind a newer publish still landing
function publishRoom(session) {
  publishInFlight += 1;
  return Promise.resolve(transport.publish(session))
    .then((res) => { if (res && res.ok === false) surfaceSyncError(); return res; })
    .catch(() => { surfaceSyncError(); return { ok: false, status: 0 }; })
    .finally(() => { publishInFlight -= 1; });
}
function sendRoomAction(action) {
  return Promise.resolve(transport.sendAction(action))
    .then((res) => { if (res && res.ok === false) surfaceSyncError(); return res; })
    .catch(() => { surfaceSyncError(); return { ok: false, status: 0 }; });
}
function retrySync() {
  if (!ui.session || ui.session.device !== "separate" || !transport.syncFailed) return;
  if (publishInFlight > 0 || navigator.onLine === false) return;
  publishInFlight += 1;
  Promise.resolve(transport.retryPending())
    .then((res) => { if (res && res.ok === false) surfaceSyncError(); })
    .catch(() => surfaceSyncError())
    .finally(() => { publishInFlight -= 1; });
}
setInterval(retrySync, 6000);

// heavy bits load on entry, not on home: party content at
// game pick, solo at solo entry, help at first help tap.
// the service worker runtime-caches each chunk, so one
// phone still works offline after the first load
let contentPromise = null;
let CONTENT = null;
function ensureContent() {
  if (!contentPromise) {
    contentPromise = import("./content.js?v=36").then((m) => {
      CONTENT = m.CONTENT;
      setContent(CONTENT);
      buildPairPool();
      render();
      return CONTENT;
    }).catch(() => { contentPromise = null; return null; });
  }
  return contentPromise;
}
let helpPromise = null;
let helpFor = () => null;
let SOLO_GAMES = [];
function ensureHelp() {
  if (!helpPromise) {
    helpPromise = import("./help.js?v=36").then((m) => {
      helpFor = m.helpFor;
      if (soloMod) soloMod.setSoloHelp(helpFor);
      render();
      return helpFor;
    }).catch(() => { helpPromise = null; return null; });
  }
  return helpPromise;
}
let soloMod = null;
let soloPromise = null;
let solo = null;
function ensureSolo() {
  if (!soloPromise) {
    ui.loading = "solo";
    soloPromise = Promise.all([
      import("./solo.js?v=36"), import("./solo-content.js?v=36"),
    ]).then(([mod, content]) => {
      soloMod = mod;
      SOLO_GAMES = mod.SOLO_GAMES;
      mod.setSoloContent(content);
      mod.setSoloHelp(helpFor);
      if (!document.querySelector('link[href^="css/solo.css"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "css/solo.css?v=36";
        document.head.appendChild(link);
      }
      solo = mod.createSolo(soloCtx());
      ui.loading = "";
      render();
      return solo;
    }).catch(() => { soloPromise = null; ui.loading = ""; render(); return null; });
  }
  return soloPromise;
}
// home only needs the daily count + streak. read the saved
// solo record directly so solo.js stays off the home load
function lightDailyStatus() {
  try {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
    const daily = JSON.parse(localStorage.getItem("pd_solo_daily") || "null");
    const streak = JSON.parse(localStorage.getItem("pd_solo_streak") || "null") || {};
    let count = 0;
    if (daily && daily.date === today) {
      if (daily.groups && daily.groups.status !== "playing") count += 1;
      if (daily.riddle && daily.riddle.status !== "playing") count += 1;
      if (daily.quiz && daily.quiz.status !== "playing") count += 1;
    }
    const gap = streak.lastDate
      ? Math.round((Date.parse(today) - Date.parse(streak.lastDate)) / 86400000) : 99;
    // same freeze rule as solo effectiveStreak: one missed
    // day keeps the streak only if that week's freeze is free
    const dayMs = (key) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d); };
    const weekOf = (ms) => {
      const dow = new Date(ms).getUTCDay();
      return new Date(ms - ((dow + 6) % 7) * 86400000).toISOString().slice(0, 10);
    };
    const freezeFree = gap === 2 && (streak.freezeWeek || "") !== weekOf(dayMs(today) - 86400000);
    const streakCount = gap <= 1 || freezeFree ? Number(streak.count) || 0 : 0;
    const badge = [14, 7, 3].find((m) => streakCount >= m) || 0;
    return { date: today, count, allDone: count === 3, streak: streakCount, badge };
  } catch {
    return { date: "", count: 0, allDone: false, streak: 0, badge: 0 };
  }
}
function dailyStatus() {
  return solo ? solo.dailyStatus() : lightDailyStatus();
}

// solo shelf lives in its own module, wired in here
async function shareSoloText(text) {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      transport.bumpStat("shares");
      return;
    }
    throw new Error("no share");
  } catch (err) {
    if (err && err.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(text);
      transport.bumpStat("shares");
      toast(L("shareCopied"));
    } catch { toast(text); }
  }
}
function soloCtx() {
  return {
    lang: () => ui.lang, esc, cue, toast,
    rerender: () => render(),
    goHome: () => { if (solo) solo.unmount(); ui.soloId = ""; ui.screen = "home"; render(); },
    invite: () => { if (solo) solo.unmount(); ui.soloId = ""; ui.screen = "home"; render(); toast(L("soloInvite")); },
    shareText: shareSoloText,
    siteUrl: () => location.origin + location.pathname,
    voteWyr: (itemId, side) => (transport.voteWyr ? transport.voteWyr(itemId, side) : null),
    dailyBucket: (date, bucket, submit) =>
      (transport.dailyBucket ? transport.dailyBucket(date, bucket, submit) : null),
    onDailyDone: (date) => {
      // once per day per phone, and only if the bump lands
      try {
        if (localStorage.getItem("pd_daily_counted") === date) return;
        transport.bumpStat("daily").then((ok) => {
          if (ok) try { localStorage.setItem("pd_daily_counted", date); } catch {}
        });
      } catch {}
    },
    openSolo: (id) => {
      if (!id && solo) solo.unmount();
      ui.soloId = id || "";
      ui.screen = id ? "soloGame" : "solo";
      render();
    },
  };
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
// leave or a dead room clears it. one seat only: saving a
// new game drops the other kind, so a stale save can never
// resurrect over the game actually being played
function saveSeat() {
  const s = ui.session;
  try {
    if (!s) return;
    if (s.device === "one") {
      const old = parseSavedSession(localStorage.getItem("pd_session"));
      if (old) localStorage.removeItem("pd_host_" + old.code);
      localStorage.removeItem("pd_session");
      localStorage.setItem("pd_one_session", JSON.stringify({ session: s, passKey: ui.passKey, savedAt: Date.now() }));
      return;
    }
    localStorage.removeItem("pd_one_session");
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
      publishRoom(session);
      saveHostSession();
    }
    saveSeat();
    maybeCueReveal(session);
    maybeBuzzTurn();
    render();
  } else {
    sendRoomAction(action);
  }
}

// a guest action only counts when it really comes from that
// player: uid in the action, uid on the action doc, and the
// player's uid must all match. missing uid means reject
function hostOnAction(action) {
  if (!ui.session || !action) return;
  if (IS_LIVE && !checkActionSender(action, ui.session.players)) return;
  applyAction(ui.session, action);
  publishRoom(ui.session);
  saveHostSession();
  saveSeat();
  maybeBuzzTurn();
  maybeCueReveal(ui.session);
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
    case "lastGuess": return session.players.find((p) => p.id === (d.guesserId || d.fakerId));
    case "story": return session.players.find((p) => p.id === d.subjectId);
    case "play":
      if (session.gameId === "whoami") return session.players.find((p) => p.id === d.turnId);
      return null;
    default: return null;
  }
}

const PRIVATE_PHASES = ["secret", "clues", "input", "vote", "call", "pick", "subjectInput", "choose", "lastGuess", "story"];

function actorId(session) {
  if (session.device === "one") {
    const actor = currentActor(session);
    return actor ? actor.id : "";
  }
  return ui.myId;
}

// install pill waits until the player has played a game
// or come back once. first visit stays uncluttered
function installVisible() {
  if (!ui.installPrompt) return false;
  try {
    return !!(localStorage.getItem("pd_played") || ui.returning);
  } catch { return false; }
}

function header() {
  return `
  <header class="topbar">
    <div class="brand">
      <img src="assets/logo.svg" alt="PartyDoor">
      <div><span class="wordmark">PartyDoor<span class="dot">.</span></span><small>${esc(L("tagline"))}</small></div>
    </div>
    <div class="spacer"></div>
    ${installVisible() ? `<button class="pill solid install-pill" data-act="install" aria-label="${esc(L("install"))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 21h16"/></svg><span class="install-label">${esc(L("install"))}</span></button>` : ""}
    <button class="pill" data-act="sound" aria-label="${esc(L("sound"))}" aria-pressed="${ui.sound}">${ui.sound ? MARK.soundOn : MARK.soundOff}</button>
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
  if (!h) return `<div class="modal-back" data-act="helpClose">
    <div class="modal help-modal" role="dialog" aria-modal="true" aria-label="${esc(L("helpBtn"))}">
      ${loadingHtml()}
      <button class="btn block" data-act="helpClose">${esc(L("helpClose"))}</button>
    </div></div>`;
  // solo games are not in the party list, look there too
  // or the heading falls back to the raw id
  const game = gameById(ui.helpId) || SOLO_GAMES.find((g) => g.id === ui.helpId);
  const title = game ? X(game.name)
    : esc(L(ui.helpId === "pair" ? "pairTitle" : ui.helpId === "pack" ? "packTitle" : ui.helpId));
  const pick = (v) => esc(ui.lang === "bn" ? v.bn : v.en);
  const steps = (ui.lang === "bn" ? h.steps.bn : h.steps.en)
    .map((x, i) => `<li><b>${fmt(i + 1)}.</b> ${esc(x)}</li>`).join("");
  const d0 = ui.session && ui.session.data;
  const timed = ui.session && ui.session.phase === "play" && d0
    && (d0.endsAt || d0.explodeAt || (d0.phase === "spin" && d0.bottle));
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
      ${h.extra ? `<p class="chat-note">${pick(h.extra)}</p>` : ""}
      <button class="btn block" data-act="helpClose">${esc(L("helpClose"))}</button>
    </div>
  </div>`;
}

// first separate room only: point at the chat fab once
function chatCoachVisible() {
  const s = ui.session;
  if (!s || s.device === "one") return false;
  try { return !localStorage.getItem("pd_chat_coach_seen"); } catch { return false; }
}
function chatCoach() {
  if (!chatCoachVisible()) return "";
  return `<div class="chat-coach" role="status">
    <span>${esc(L("chatCoach"))}</span>
    <button class="pill solid" data-act="chatCoachOk">${esc(L("chatCoachOk"))}</button>
  </div>`;
}

function shell(inner) {
  const inRoom = ui.session && ui.session.device === "separate";
  const offline = !ui.online && (inRoom || ["join", "create", "pair"].includes(ui.screen));
  const banner = offline
    ? `<div class="conn-banner" role="status"><span>${esc(L(inRoom ? "reconnecting" : "offlineNote"))}</span><button data-act="retryConn">${esc(L("retry"))}</button></div>` : "";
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
  // footer star stays on home and solo. setup and room
  // screens keep the thumb zone for the game itself
  const showFooter = !ui.session
    && !["device", "shelf", "oneSetup", "create", "join", "pair", "soloGame"].includes(ui.screen);
  return `<a class="skip-link" href="#main">${esc(L("pickGame"))}</a>` + header() + banner + paused + update + `<main class="wrap" id="main" tabindex="-1">${inner}</main>` + (showFooter ? footer() : "") + confirm + helpModal() +
    chatFab() + chatCoach() + avatarModal() +
    (ui.toast ? `<div class="toast" role="status" aria-live="polite">${esc(ui.toast)}</div>` : "");
}

// room chat lives in the page, not over it: desktop puts
// it in the side column under score + feed and stretches
// it to fill the dead space, phones stack it full-width
// below the game and feed. the fab only jumps to it.
// one phone gets reactions only, talking beats typing
// unread badge + divider come from logic.js chatUnread:
// if the last seen message fell off the 60-message cap,
// everything left counts instead of hiding both forever
function unreadChat(session) {
  return chatUnread(session ? session.chat : [], ui.chatSeenId, ui.myId);
}

function chatFab() {
  const s = ui.session;
  if (!s || s.device === "one") return "";
  const unread = unreadChat(s).count;
  return `<button class="chat-fab" data-act="chatOpen" aria-label="${esc(L("chat"))}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/></svg>
    <span class="chat-fab-label">${esc(L("chat"))}</span>
    <span class="chat-badge" ${unread ? "" : 'style="display:none"'}>${unread > 9 ? fmt(9) + "+" : fmt(unread)}</span>
  </button>`;
}

const SECRET_HINT_PHASES = ["secret", "clues", "input", "vote", "call", "pick", "subjectInput", "choose", "lastGuess", "guess"];
function chatCard(session) {
  const s = session;
  if (!s || s.device === "one") return "";
  const chatOff = s.chatOn === false;
  const canChat = !chatOff || ui.isHost;
  const secretPhase = s.phase === "play" && SECRET_HINT_PHASES.includes((s.data || {}).phase);
  const unread = unreadChat(s).count;
  const chat = s.chat || [];
  const msgs = chat.map((msg, i) => {
    const mine = msg.pid === ui.myId;
    const prev = chat[i - 1];
    const next = chat[i + 1];
    // same sender in a row = one group: name + avatar once,
    // time only under the last bubble of the group
    const grouped = prev && prev.pid === msg.pid && num(msg.at) - num(prev.at) < 120000;
    const lastOfGroup = !next || next.pid !== msg.pid || num(next.at) - num(msg.at) >= 120000;
    const sender = s.players.find((x) => x.id === msg.pid);
    const when = msg.at ? new Date(num(msg.at)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
    const divider = msg.id === ui.chatDividerId
      ? `<div class="chat-divider" id="chatDivider"><span>${esc(L("chatNew"))}</span></div>` : "";
    return divider + `<div class="chat-msg ${mine ? "mine" : ""}${grouped ? " grouped" : ""}" data-mid="${esc(msg.id)}">
      ${mine ? "" : `<span class="avatar${grouped ? " ghost-av" : ""}">${grouped ? "" : avatarHtml(sender ? sender.avatar : POSTER_AVATARS[0].id)}</span>`}
      <span class="chat-bubble">${mine || grouped ? "" : `<b>${esc(msg.name)}</b>`}<span>${esc(msg.phrase ? L(msg.phrase) : msg.text)}</span>
      ${lastOfGroup ? `<small>${esc(when)}</small>` : ""}</span>
    </div>`;
  }).join("");
  const last = chat[chat.length - 1];
  const preview = !ui.chatOpen && last
    ? `<p class="chat-preview">${esc(last.name)}: ${esc(last.phrase ? L(last.phrase) : last.text)}</p>` : "";
  return `
  <section class="card chat-card${ui.chatOpen ? "" : " collapsed"}" id="chatCard" aria-label="${esc(L("chat"))}">
    <div class="chat-head">
      <h3>${esc(L("chat"))}${unread && !ui.chatOpen ? ` <span class="chat-badge inline">${unread > 9 ? fmt(9) + "+" : fmt(unread)}</span>` : ""}</h3>
      ${ui.isHost ? `<button class="pill ${chatOff ? "" : "solid"}" data-act="chatToggle" aria-label="${esc(L("chatToggle"))}">${chatOff ? esc(L("chatOff")) : "✓ " + esc(L("chatOn"))}</button>` : ""}
      <button class="pill chat-collapse" data-act="${ui.chatOpen ? "chatClose" : "chatOpen"}"
        aria-expanded="${ui.chatOpen}" aria-label="${esc(L(ui.chatOpen ? "chatCollapse" : "chatExpand"))}">${ui.chatOpen ? "▾" : "▴"}</button>
    </div>
    ${preview}
    ${ui.chatOpen ? `
    ${secretPhase ? `<p class="chat-note">${esc(L("noHints"))}</p>` : ""}
    ${chatOff ? `<p class="chat-note">${esc(L("chatOffNote"))}</p>` : ""}
    <div class="chat-msgs-wrap">
      <div class="chat-msgs" id="chatMsgs" role="log" aria-live="polite" aria-label="${esc(L("chat"))}">${msgs || `<p class="muted center">${esc(L("chatEmpty"))}</p>`}</div>
      ${ui.chatNewCount ? `<button class="chat-new-pill" data-act="chatJumpNew">↓ ${esc(L("chatNewCount", { n: fmt(ui.chatNewCount) }))}</button>` : ""}
    </div>
    <div class="chat-reacts" aria-label="${esc(L("reactionsLabel"))}">
      ${REACTIONS.map((e) => `<button data-act="react" data-v="${e}" aria-label="${esc(L("reactionsLabel"))} ${e}">${e}</button>`).join("")}
    </div>
    ${canChat ? `
    <div class="chat-quick">
      ${QUICK_PHRASES.map((key) => `<button data-act="quickPhrase" data-v="${key}">${esc(L(key))}</button>`).join("")}
    </div>
    <div class="chat-compose">
      <input class="input" id="chatInput" maxlength="240" aria-label="${esc(L("chatPlaceholder"))}" value="${esc(ui.form.chatInput || "")}"
        placeholder="${esc(L("chatPlaceholder"))}" autocomplete="off" enterkeyhint="send">
      <button class="btn marigold" data-act="chatSend">${esc(L("send"))}</button>
    </div>` : ""}` : ""}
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
  if (session.device === "separate") {
    bits.push(`<button class="pill" data-act="lockRoom">${esc(L(session.joinLock ? "unlockRoom" : "lockRoom"))}</button>`);
  }
  if (!bits.length) return "";
  return `<div class="host-bar"><span>${esc(L("hostControls"))}</span>${bits.join("")}</div>`;
}

// visited / games started / now playing, words not icons
function statsStrip() {
  const st = ui.stats || {};
  const cell = (value, label, tone) => {
    const ready = value !== null && value !== undefined && Number.isFinite(Number(value));
    return `
    <div class="stat ${tone}">
      ${ready ? `<strong>${formatCount(value, ui.lang)}</strong>`
        : `<strong class="stat-skeleton" aria-hidden="true"></strong><span class="sr-only">${esc(L("statsLoading"))}</span>`}
      <span>${esc(L(label))}</span>
    </div>`;
  };
  return `<section class="stats" aria-label="PartyDoor stats" ${ui.stats ? "" : 'aria-busy="true"'}>
    ${cell(st.visited, "statVisited", "")}
    ${cell(st.played, "statPlayed", "coral")}
    ${cell(st.now, "statNow", "paper")}
  </section>
  ${(ui.statsError || (ui.stats && [st.visited, st.played, st.now].some((v) => v === null || v === undefined)))
    ? `<p class="center"><button class="pill" data-act="retryStats">${esc(L("retry"))}</button></p>` : ""}`;
}

function syncBadge() {
  // real users do not need a sync pill. demo still warns,
  // because demo rooms only work across tabs on one device
  return IS_LIVE ? "" : `<span class="badge">${esc(L("demoSync"))}</span>`;
}

function loadingHtml() {
  return `<div class="loading-box" role="status" aria-live="polite">
    <span class="load-dots" aria-hidden="true"><i></i><i></i><i></i></span>
    <p>${esc(L("loading"))}</p>
    <p class="muted">${esc(L("loadingSub"))}</p>
  </div>`;
}

// every form error gets the same plain box + retry button
function errorBox(msg) {
  if (!msg) return "";
  return `<div class="error-box error-retry" role="alert">
    <p>${esc(msg)}</p>
    <button type="button" class="btn paper" data-act="retryError">${esc(L("retry"))}</button>
  </div>`;
}

// three easy picks, one tap to the shelf flow for that game
function quickStartHtml(path) {
  const ids = path === "partner"
    ? ["truthdare", "knowme", "wouldrather"]
    : ["faking", "truthdare", "bomb"];
  const picks = ids.map(gameById).filter(Boolean);
  return `<h2 class="section">${esc(L("quickStart"))}</h2>
    <p class="path-sub">${esc(L("quickStartSub"))}</p>
    <div class="quick-row">${picks.map((g, i) => `
      <button class="quick-card" data-act="quickGame" data-v="${g.id}">
        ${gameMark(g, i)}<span>${X(g.name)}</span>
        <small>${esc(L("minutes", { n: fmt(g.mins) }))}</small>
      </button>`).join("")}
    </div>`;
}

// today's 3 as dots, done ones filled with a check
function dailyDots(count) {
  const done = Math.max(0, Math.min(3, num(count)));
  return `<span class="daily-dots" role="img" aria-label="${esc(L("soloDaily", { n: fmt(done) }))}">`
    + [0, 1, 2].map((i) => `<i class="${i < done ? "done" : ""}">${i < done ? "✓" : ""}</i>`).join("")
    + `</span>`;
}

function renderHome() {
  const path = ui.homePath || "friends";
  const daily = dailyStatus();
  return shell(`
    <section class="hero">
      <h1>Party<br><span class="door-line">Door</span><span class="dot">.</span></h1>
      <img class="logo-big" src="assets/logo.svg" alt="">
      <p>${esc(L("tagline"))}</p>
      <p class="games-line">${fmt(GAMES.length)} ${ui.lang === "bn" ? "টা গেম, একটা কোডেই সবাই ঢুকে যাবে" : "games, everyone in with one code"}</p>
    </section>
    ${statsStrip()}
    ${quickStartHtml(path)}
    <h2 class="section">${esc(L("playSolo"))}</h2>
    <button class="card join-card solo-home" data-act="goSolo">
      <span class="mark">${MARK.door}</span>
      <h3>${esc(L("playSolo"))}</h3>
      <p>${esc(L("playSoloSub"))}</p>
      <span class="solo-home-meta">
        <span class="tag">${esc(L("soloDaily", { n: fmt(daily.count) }))}</span>
        <span class="tag coral">${esc(L("soloStreak", { n: fmt(daily.streak) }))}</span>
        ${daily.badge ? `<span class="tag">★ ${fmt(daily.badge)} ${esc(L("soloBadge"))}</span>` : ""}
      </span>
    </button>
    <h2 class="section">${esc(L("whoPlaying"))}</h2>
    <div class="seg-home" role="group" aria-label="${esc(L("whoPlaying"))}">
      <button class="${path === "friends" ? "sel" : ""}" data-act="homePath" data-v="friends" aria-pressed="${path === "friends"}">${esc(L("friends"))}</button>
      <button class="${path === "partner" ? "sel" : ""}" data-act="homePath" data-v="partner" aria-pressed="${path === "partner"}">${esc(L("partner"))}</button>
    </div>
    <p class="path-sub">${esc(L(path === "partner" ? "partnerSub" : "friendsSub"))}</p>
    ${path === "partner" ? pairCard() : ""}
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
      <span class="mark">${MARK.door}</span>
      <h3>${esc(L("joinRoom"))}</h3>
      <p>${esc(L("joinSub"))}</p>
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
    : L("anyPlayers", { min: fmt(game.min), max: fmt(game.max) });
  return `
    <div class="game-row-wrap">
    <button class="game-row" data-act="game" data-v="${game.id}">
      ${gameMark(game, i)}
      <span class="grow"><h3>${X(game.name)}</h3><p>${esc(L(game.how))}</p></span>
      <span class="row-meta"><span class="players-chip">${esc(players)}</span><span class="mins">${esc(L("minutes", { n: fmt(game.mins) }))}</span></span>
    </button>${helpBtn(game.id)}</div>`;
}

function renderShelf() {
  const games = GAMES.filter((g) => g.paths.includes(ui.path));
  const moods = ["bluff", "laugh", "know", "quick"];
  const moodName = { bluff: "moodBluff", laugh: "moodLaugh", know: "moodKnow", quick: "moodQuick" };
  let inner = `<button class="pill" data-act="backDevice">← ${esc(L("back"))}</button>
    <h2 class="section">${esc(L("pickGame"))}</h2>`;
  if (ui.path === "partner") inner += pairCard();
  for (const mood of moods) {
    const list = games.filter((g) => g.mood === mood);
    if (!list.length) continue;
    inner += `<h2 class="section">${esc(L(moodName[mood]))}</h2><div class="shelf">${list.map(gameCard).join("")}</div>`;
  }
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
          <input type="range" id="cropZoom" aria-label="${esc(L("zoom"))}" min="1" max="3" step="0.01" value="${num(ui.crop.zoom, 1)}">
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
        <label>${esc(L("yourName"))} ${fmt(i + 1)}</label>
        <input class="input" data-name-input="${i}" maxlength="18" aria-label="${esc(L("yourName"))} ${fmt(i + 1)}" value="${esc(row.name)}" placeholder="${esc(L("yourName"))}">
      </div>
      ${avatarPicker(row.avatar, "name", i)}
      ${ui.names.length > need ? `<div class="btnrow"><button class="btn ghost" data-act="removeName" data-i="${i}" aria-label="${esc(L("removePlayer"))} ${fmt(i + 1)}">✕</button></div>` : ""}
    </div>`).join("");
  return shell(`
    <button class="pill" data-act="backShelf">← ${esc(L("back"))}</button>
    <div class="form-col">
    <h2 class="section">${X(game.name)}</h2>
    <p class="muted">${esc(L("addPlayers"))} · ${esc(L("needPlayers", { n: fmt(need) }))}</p>
    ${rows}
    ${ui.path !== "partner" && ui.names.length < game.max
      ? `<button class="btn ghost block" data-act="addName">+ ${esc(L("addPlayer"))}</button>` : ""}
    <div class="btnrow"><button class="btn block" data-act="startOne">${esc(L("start"))} →</button></div>
    ${errorBox(ui.error)}
    </div>
  `);
}

function renderCreate() {
  const game = gameById(ui.gameId);
  const sizeOptions = [4, 6, 8, 10, 12].filter((n) => n >= game.min && n <= game.max);
  if (!sizeOptions.includes(game.max)) sizeOptions.push(game.max);
  const pickedSize = Math.max(game.min, Math.min(game.max,
    Number(ui.form.maxPlayers) || Math.min(8, game.max)));
  ui.form.maxPlayers = pickedSize;
  return shell(`
    <button class="pill" data-act="backShelf">← ${esc(L("back"))}</button>
    <h2 class="section">${X(game.name)}</h2>
    <div class="card">
      <div class="field" style="margin-top:0">
        <label>${esc(L("yourName"))}</label>
        <input class="input" id="createName" maxlength="18" aria-label="${esc(L("yourName"))}" value="${esc(ui.form.createName || "")}" placeholder="${esc(L("yourName"))}">
      </div>
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "form")}</div>
      ${ui.path === "partner" ? "" : `
      <div class="field">
        <label id="maxPlayersLabel">${esc(L("maxPlayers"))}</label>
        <div class="stepper" role="group" aria-labelledby="maxPlayersLabel">
          <button type="button" data-act="maxStep" data-v="-1" ${pickedSize <= game.min ? "disabled" : ""} aria-label="${esc(L("fewerPlayers"))}">−</button>
          <div class="stepper-val"><strong>${fmt(pickedSize)}</strong><span>${esc(L("playersUnit"))}</span></div>
          <button type="button" data-act="maxStep" data-v="1" ${pickedSize >= game.max ? "disabled" : ""} aria-label="${esc(L("morePlayers"))}">+</button>
        </div>
        <div class="chip-row">
          ${sizeOptions.map((n) => `<button type="button" class="size-chip ${n === pickedSize ? "sel" : ""}" data-act="maxPick" data-v="${n}" aria-pressed="${n === pickedSize}">${fmt(n)}</button>`).join("")}
        </div>
      </div>`}
      <button class="btn block" data-act="createRoom" ${ui.busy ? "disabled" : ""}>${esc(ui.busy === "create" ? L("creating") : L("createRoom"))}</button>
      ${syncBadge() ? `<p class="center" style="margin-top:12px">${syncBadge()}</p>` : ""}
      ${errorBox(ui.error)}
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
        <input class="input code-input" id="joinCode" aria-label="${esc(L("enterCode"))}" inputmode="numeric" pattern="[0-9 ]*"
          maxlength="7" autocomplete="off" enterkeyhint="go" autofocus
          value="${esc(ui.form.joinCode || "")}" placeholder="000 000">
        <p class="muted center" style="margin:8px 0 0">${esc(L("joinCodeHint"))}</p>
      </div>
      <div class="field">
        <label>${esc(L("yourName"))}</label>
        <input class="input" id="joinName" maxlength="18" aria-label="${esc(L("yourName"))}" value="${esc(ui.form.joinName || "")}" placeholder="${esc(L("yourName"))}">
      </div>
      <div class="field"><label>${esc(L("avatar"))}</label>${avatarPicker(ui.avatar, "form")}</div>
      <button class="btn block" data-act="joinRoom" ${ui.busy ? "disabled" : ""}>${esc(ui.busy === "join" ? L("joining") : L("join"))}</button>
      ${syncBadge() ? `<p class="center" style="margin-top:12px">${syncBadge()}</p>` : ""}
      ${errorBox(ui.error)}
    </div>
  `);
}

function playersList(session, showScore = false, showKick = false) {
  return `<div class="players">` + session.players.map((p) => `
    <div class="player-row">
      <span class="avatar">${avatarHtml(p.avatar)}</span>
      <span class="name">${esc(p.name)}${p.id === ui.myId && session.device === "separate" ? " (" + esc(L("you")) + ")" : ""}</span>
      ${p.host ? `<span class="tag solid">${esc(L("host"))}</span>` : ""}
      ${showScore ? `<span class="score">${fmt(p.score)}</span>` : ""}
      ${showKick && ui.isHost && !p.host ? `<button class="kick" data-act="makeHost" data-v="${esc(p.id)}">${esc(L("makeHost"))}</button>
      <button class="kick" data-act="kick" data-v="${esc(p.id)}">${esc(L("kick"))}</button>` : ""}
    </div>`).join("") + `</div>`;
}

function feedBox(session) {
  const items = [...(session.feed || [])].slice(-30).reverse();
  return `
    <div class="card">
      <h3 style="margin-top:0">${esc(L("feed"))}</h3>
      <div class="feed" role="log" aria-live="polite" aria-label="${esc(L("feed"))}">
        ${items.length ? items.map((f) => `
          <div class="feed-item"><span>${esc(f.icon)}</span><span>${esc(ui.lang === "bn" ? f.bn : f.en)}</span></div>`).join("")
          : `<p class="muted">${esc(L("noFeed"))}</p>`}
      </div>
      ${session.device === "one" ? `<div class="reacts" aria-label="${esc(L("reactionsLabel"))}">
        ${REACTIONS.map((e) => `<button data-act="react" data-v="${e}" aria-label="${esc(L("reactionsLabel"))} ${e}">${e}</button>`).join("")}
      </div>` : ""}
    </div>`;
}

function scoreBox(session) {
  const sorted = sortedPlayers(session.players);
  const showPts = pointsMatter(session);
  return `
    <div class="card">
      <h3 style="margin-top:0">${esc(L("scoreboard"))}</h3>
      <div class="players">
        ${sorted.map((p) => `
          <div class="player-row"><span class="avatar">${avatarHtml(p.avatar)}</span>
          <span class="name">${esc(p.name)}${session.data && session.data.comeback && session.data.comeback.pid === p.id
            ? ` <span class="tag coral">${esc(L("comebackTag"))}</span>` : ""}</span>${showPts ? `<span class="score">${fmt(p.score)}</span>` : ""}
          ${session.device === "separate" && ui.isHost && session.phase === "play" && !p.host && session.path !== "partner"
            ? `<button class="kick" data-act="makeHost" data-v="${esc(p.id)}">${esc(L("makeHost"))}</button>
               <button class="kick" data-act="kick" data-v="${esc(p.id)}">${esc(L("kick"))}</button>` : ""}</div>`).join("")}
      </div>
      ${session.gameId === "justone" ? `
        <p class="center muted" style="margin-bottom:0">${esc(L("teamScore"))}: <b style="color:var(--marigold)">${fmt(session.justScore)}</b>${session.data && session.data.teamTarget ? " / " + fmt(session.data.teamTarget) : ""}</p>` : ""}
      ${session.path === "partner" && session.compat.total ? `
        <p class="center muted" style="margin-bottom:0">${esc(L("compatibility"))}: <b style="color:var(--marigold)">${fmt(compatibility(session.compat.matches, session.compat.total))}%</b>
        · ${esc(L("streak"))}: ${fmt(session.streak)}</p>` : ""}
      ${!showPts && session.gameId !== "justone" ? `<p class="center muted" style="margin-bottom:0">${esc(L(session.gameId === "redgreen" && session.path === "partner" ? "flagCompatNote"
        : NO_POINT_GAMES.includes(session.gameId) ? "noPointsGame" : "pointsOffNote"))}</p>` : ""}
    </div>`;
}

function sideColumn(session) {
  return `<div class="side-col">${scoreBox(session)}${feedBox(session)}${chatCard(session)}</div>`;
}

function renderLobby() {
  const s = ui.session;
  const game = gameById(s.gameId);
  const need = s.path === "partner" ? 2 : game.min;
  const canStart = s.players.length >= need;
  // empty seats up to the start line, so waiting is visible
  const emptyCount = Math.max(0, need - s.players.length);
  const emptySlots = Array.from({ length: emptyCount }, () => `
    <div class="player-row empty-slot" aria-hidden="true">
      <span class="avatar empty-av">?</span>
      <span class="name">${esc(L("emptySeat"))}</span>
      <span class="tag">${esc(L("waitingDots"))}<span class="wait-dots"><i>.</i><i>.</i><i>.</i></span></span>
    </div>`).join("");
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
        <button class="btn marigold block share-code-btn" data-act="shareCode">${esc(L("shareCodeBtn"))}</button>
        <p class="muted">${esc(L("shareCode"))}</p>
        ${syncBadge()}
        <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
        ${s.joinLock ? `<p class="muted" style="margin-top:10px">🔒 ${esc(L("roomLockedNote"))}</p>` : ""}
        ${me() ? `<div style="margin-top:14px">${avatarPicker(me().avatar, "self")}</div>` : ""}
        ${s.device === "separate" && !me() ? `<p class="error-box" style="margin-top:14px">${esc(L("waitingHost"))}</p>` : ""}
        <h3 style="text-align:left">${esc(L("players"))} (${fmt(s.players.length)}/${fmt(s.maxPlayers)})</h3>
        ${playersList(s, false, true)}
        ${emptySlots ? `<div class="players">${emptySlots}</div>` : ""}
        <p class="muted waiting-line">${s.path === "partner" && s.players.length < 2 ? esc(L("waitingPartner")) : canStart && s.players.length < s.maxPlayers ? esc(L("moreCanJoin")) : canStart ? esc(L(ui.isHost ? "startGame" : "hostStarts")) : esc(L("waitingPlayers"))}<span class="wait-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></p>
        ${ui.isHost
          ? `<button class="btn block lobby-start" data-act="toConfig" ${canStart ? "" : "disabled"}>${esc(L("startGame"))}</button>
             ${canStart ? "" : `<p class="muted lobby-hint">${esc(L("minPlayers", { n: fmt(need) }))}</p>`}`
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
    funny: "deckFunny", tenBut: "deckTenBut", redFlag: "deckRedFlag", bdLife: "deckBdLife",
    dating: "deckDating",
  }[deck] || "deck";
}

function saveGameConfig() {
  const s = ui.session;
  if (!s) return;
  // auto nye is a season default, not a user choice:
  // keep it out of storage so it re-derives next season
  const cfg = { ...(ui.form.config || {}) };
  if (ui.form.nyeAuto) delete cfg.nye;
  try { localStorage.setItem("pd_cfg_" + s.gameId, JSON.stringify(cfg)); } catch {}
}
function loadGameConfig(gameId) {
  ui.form.nyeAuto = false;
  ui.advOpen = false;
  ui.form.packNote = "";
  try {
    const saved = JSON.parse(localStorage.getItem("pd_cfg_" + gameId) || "null");
    if (saved && typeof saved === "object") ui.form.config = saved;
    else ui.form.config = {};
  } catch { ui.form.config = {}; }
  // a pack loaded from home lands in its game's setup
  try {
    const pending = cleanPack(JSON.parse(localStorage.getItem("pd_pending_pack") || "null"));
    if (pending && pending.gameId === gameId) {
      localStorage.removeItem("pd_pending_pack");
      ui.form.config.customPrompts = pending.items.join("\n");
      ui.form.config.useCustom = "yes";
      if (pending.gameId === "faking") {
        ui.form.config.customWords = pending.items.join(", ").slice(0, 500);
        ui.form.config.pack = "custom";
      }
      const game = gameById(gameId);
      ui.form.packNote = L("packLoaded", {
        n: fmt(pending.items.length),
        game: game ? pickText(ui.lang, game.name) : gameId,
      });
    }
  } catch {}
}

function renderConfig() {
  const s = ui.session;
  const game = gameById(s.gameId);
  const cfg = ui.form.config || (ui.form.config = {});
  const canEdit = s.device === "one" || ui.isHost;
  if (!canEdit) {
    const prev = s.configPreview || {};
    const bits = [];
    if (prev.rounds) bits.push(esc(L("rounds")) + ": " + fmt(prev.rounds));
    if (prev.deck) bits.push(esc(L(deckLabelKey(prev.deck))));
    if (prev.pack) bits.push(esc(L("pack")) + ": " + esc(prev.pack.toUpperCase()));
    if (prev.mode) bits.push(esc(L(prev.mode + "Mode")));
    if (prev.discussSecs) bits.push(esc(L("timerDiscuss")) + ": " + esc(L("seconds", { n: fmt(prev.discussSecs) })));
    if (prev.answerSecs) bits.push(esc(L("timerAnswer")) + ": " + esc(L("seconds", { n: fmt(prev.answerSecs) })));
    if (prev.foreheadSecs) bits.push(esc(L("timerForehead")) + ": " + esc(L("seconds", { n: fmt(prev.foreheadSecs) })));
    if (prev.bombFuse) bits.push(esc(L("timerBomb")) + ": " + esc(L("fuse" + prev.bombFuse[0].toUpperCase() + prev.bombFuse.slice(1))));
    if (prev.preset) bits.push(esc(L("preset" + prev.preset[0].toUpperCase() + prev.preset.slice(1))));
    if (prev.difficulty && !NO_POINT_GAMES.includes(s.gameId)) bits.push(esc(L("diff" + prev.difficulty[0].toUpperCase() + prev.difficulty.slice(1))));
    if (prev.scoring && !NO_POINT_GAMES.includes(s.gameId)) bits.push(esc(L(prev.scoring === "off" ? "scoringOff" : "scoringOn")));
    if (prev.useCustom === "yes") bits.push(esc(L("useCustom")));
    if (prev.comeback !== "off" && s.path !== "partner"
      && !["justone", "forehead", "whoami", "truthdare", "mindmatch"].includes(s.gameId)) bits.push(esc(L("comeback")));
    if (prev.impostors > 1) bits.push(esc(L("impostors")) + ": " + fmt(prev.impostors));
    for (const key of ["closeWord", "mrWhite", "hint", "maybeDiff", "maybeSeries", "storyReveal",
      "tdHere", "captionAudience", "countdown", "wyrPredict", "wyrDefend", "secretSplit", "secretReveal"]) {
      if (prev[key] === "on") bits.push(esc(L(key === "hint" ? "hintOpt" : key)));
    }
    if (prev.deepDeck) bits.push(esc(L("deep" + prev.deepDeck[0].toUpperCase() + prev.deepDeck.slice(1))));
    if (prev.knowStage && prev.knowStage !== "mix") bits.push(esc(L("stage" + prev.knowStage[0].toUpperCase() + prev.knowStage.slice(1))));
    if (prev.lieDeck === "aboutUs") bits.push(esc(L("lieAboutUs")));
    if (prev.emojiCat && prev.emojiCat !== "all") bits.push(esc(L("cat" + prev.emojiCat[0].toUpperCase() + prev.emojiCat.slice(1))));
    if (prev.justTarget) bits.push(esc(L("justTarget")) + ": " + fmt(prev.justTarget));
    if (prev.bombMode && prev.bombMode !== "classic") bits.push(esc(L(prev.bombMode === "hearts" ? "bombHearts" : "bombTeams")));
    if (prev.nye === "on") bits.push(esc(L("nyePack")));
    if (prev.mindCat && prev.mindCat !== "mix") bits.push(esc(L("cat" + prev.mindCat[0].toUpperCase() + prev.mindCat.slice(1))));
    if (prev.flagDiscuss === "off") bits.push(esc(L("flagDiscuss")) + ": " + esc(L("optOff")));
    if (prev.maxPlayers) bits.push(esc(L("maxPlayers")) + ": " + fmt(prev.maxPlayers));
    return shell(`<div class="layout"><div class="card center">
      ${gameMark(game)}
      <h2>${X(game.name)}</h2><p class="muted">${esc(L("waitingHost"))}</p>
      <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
      ${bits.length ? `<h3 style="text-align:left">${esc(L("settingsLabel"))}</h3>
      <div class="locked-list" style="justify-content:flex-start">${bits.map((b) => `<span class="tag solid">${b}</span>`).join("")}</div>` : ""}
      ${playersList(s)}
      <div class="btnrow"><button class="btn ghost" data-act="leave">${esc(L("leave"))}</button></div>
    </div>${sideColumn(s)}</div>`);
  }
  let extra = "";
  let adv = "";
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
    const deckIds = ["sweet", "funny", "flirty", "tenBut", "redFlag", "bdLife"];
    extra += `<div class="field"><label>${esc(L("deck"))}</label>
      ${seg("deck", deckIds.map((id) => [id, L(deckLabelKey(id))]), deckIds.includes(cfg.deck) ? cfg.deck : "sweet")}</div>
      <p class="muted">${esc(L("spiceMid"))}</p>`;
  }
  // new year pack defaults on around the year turn,
  // host can still switch it off. saved choice wins
  if (cfg.nye === undefined && ["wouldrather", "truthdare", "caption", "mostlikely"].includes(s.gameId)) {
    const now = new Date();
    const md = (now.getMonth() + 1) * 100 + now.getDate();
    cfg.nye = md >= 1226 || md <= 102 ? "on" : "off";
    ui.form.nyeAuto = true;
  }
  if (s.gameId === "redgreen") {
    const deckIds = s.path === "partner" ? ["dating", "flirty"] : ["friends", "family"];
    extra += `<div class="field"><label>${esc(L("deck"))}</label>
      ${seg("deck", deckIds.map((id) => [id, L(deckLabelKey(id))]), deckIds.includes(cfg.deck) ? cfg.deck : deckIds[0])}</div>
      <p class="muted">${esc(L(s.path === "partner" ? "flagCompatNote" : "flagPointsNote"))}</p>`;
  }
  if (s.gameId === "mindmatch") {
    extra += `<div class="field"><label>${esc(L("mindCat"))}</label>
      ${seg("mindCat", [["mix", L("catMix")], ["food", L("catFood")], ["bd", L("catBd")], ["home", L("catHome")], ["feelings", L("catFeelings")], ["fun", L("catFun")]], cfg.mindCat || "mix")}</div>
      <div class="field"><label>${esc(L("mindSecs"))}</label>
      ${seg("mindSecs", [[3, L("seconds", { n: fmt(3) })], [5, L("seconds", { n: fmt(5) })]], cfg.mindSecs || 3)}</div>`;
  }
  // timer controls, only the clock this game actually uses
  const secOpts = (list) => list.map((n) => [n, n === 0 ? L("timerOff") : L("seconds", { n: fmt(n) })]);
  if (s.gameId === "faking" || s.gameId === "maybe" || s.gameId === "redgreen") {
    extra += `<div class="field"><label>${esc(L("timerDiscuss"))}</label>
      ${seg("discussSecs", secOpts([30, 60, 90, 120]), cfg.discussSecs || 90)}</div>`;
  }
  if (["caption", "lie", "knowme", "deeptalk", "justone", "secret", "redgreen", "mindmatch"].includes(s.gameId)) {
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

  // depth options for this game, all off by default
  const onOff = (name, label) => `<div class="field"><label>${esc(L(label))}</label>
    ${seg(name, [["off", L("optOff")], ["on", L("optOn")]], cfg[name] || "off")}</div>`;
  if (s.gameId === "faking") {
    adv += `<div class="field"><label>${esc(L("impostors"))}</label>
      ${seg("impostors", [[1, fmt(1)], [2, fmt(2)], [3, fmt(3)]], cfg.impostors || 1)}</div>`
      + onOff("closeWord", "closeWord") + onOff("mrWhite", "mrWhite") + onOff("hint", "hintOpt");
  }
  if (s.gameId === "maybe") adv += onOff("maybeDiff", "maybeDiff") + onOff("maybeSeries", "maybeSeries");
  if (s.gameId === "secret") adv += onOff("secretSplit", "secretSplit") + onOff("secretReveal", "secretReveal");
  if (s.gameId === "lie") {
    adv += `<div class="field"><label>${esc(L("lieDeck"))}</label>
      ${seg("lieDeck", [["classic", L("lieClassic")], ["aboutUs", L("lieAboutUs")]], cfg.lieDeck || "classic")}</div>`;
  }
  if (s.gameId === "twotruths") adv += onOff("storyReveal", "storyReveal");
  if (s.gameId === "caption") adv += onOff("captionAudience", "captionAudience");
  if (s.gameId === "mostlikely") adv += onOff("countdown", "countdownOpt");
  if (s.gameId === "truthdare") adv += onOff("tdHere", "tdHere");
  if (s.gameId === "bomb") {
    adv += `<div class="field"><label>${esc(L("bombMode"))}</label>
      ${seg("bombMode", [["classic", L("bombClassic")], ["hearts", L("bombHearts")], ["teams", L("bombTeams")]], cfg.bombMode || "classic")}</div>`;
  }
  if (s.gameId === "emoji") {
    adv += `<div class="field"><label>${esc(L("emojiCat"))}</label>
      ${seg("emojiCat", [["all", L("catAll")], ["food", L("catFood")], ["anime", L("catAnime")], ["bd", L("catBd")], ["film", L("catFilm")]], cfg.emojiCat || "all")}</div>`;
  }
  if (s.gameId === "justone") {
    adv += `<div class="field"><label>${esc(L("justTarget"))}</label>
      ${seg("justTarget", [[0, L("targetNone")], [3, fmt(3)], [5, fmt(5)], [8, fmt(8)]], cfg.justTarget || 0)}</div>`;
  }
  if (s.gameId === "knowme") {
    adv += `<div class="field"><label>${esc(L("knowStage"))}</label>
      ${seg("knowStage", [["mix", L("stageMix")], ["new", L("stageNew")], ["dating", L("stageDating")], ["longterm", L("stageLongterm")]], cfg.knowStage || "mix")}</div>`;
  }
  if (s.gameId === "deeptalk") {
    adv += `<div class="field"><label>${esc(L("deepDeck"))}</label>
      ${seg("deepDeck", [["ladder", L("deepLadder")], ["light", L("deepLight")], ["deep", L("deepDeep")], ["us", L("deepUs")]], cfg.deepDeck || "ladder")}</div>`;
  }
  if (s.gameId === "wouldrather") adv += onOff("wyrPredict", "wyrPredict") + onOff("wyrDefend", "wyrDefend");
  if (s.gameId === "redgreen") {
    adv += `<div class="field"><label>${esc(L("flagDiscuss"))}</label>
      ${seg("flagDiscuss", [["off", L("optOff")], ["on", L("optOn")]], cfg.flagDiscuss || "on")}</div>`;
  }
  if (["wouldrather", "truthdare", "caption", "mostlikely"].includes(s.gameId)) {
    extra += `<div class="field"><label>${esc(L("nyePack"))}</label>
      ${seg("nye", [["off", L("optOff")], ["on", L("optOn")]], cfg.nye || "off")}
      <p class="muted">${esc(L("nyePackSub"))}</p></div>`;
  }
  // answer clock for the games that never had one
  if (["twotruths", "emoji", "mostlikely", "wouldrather", "whoami", "truthdare"].includes(s.gameId)) {
    extra += `<div class="field"><label>${esc(L("timerAnswer"))}</label>
      ${seg("answerSecs", secOpts([0, 30, 60, 90]), cfg.answerSecs || 0)}</div>`;
  }
  // deck size + unseen count, so the host sees what is left
  const info = deckInfo(s, cfg);
  extra += info.loading
    ? `<p class="muted" role="status">${esc(L("loading"))}</p>`
    : `<p class="muted">${esc(L("deckSize", { n: fmt(info.size), r: fmt(info.remaining) }))}</p>`;

  // make it yours: presets first, then the tweaks that
  // actually fit this game. saved per game on this phone
  const promptGames = CUSTOM_GAMES;
  const preset = `<div class="field preset-field"><label>${esc(L("preset"))}</label>
      ${seg("preset", [["quick", L("presetQuick")], ["classic", L("presetClassic")], ["chaos", L("presetChaos")], ["custom", L("presetCustom")]], cfg.preset || "classic")}</div>`;
  let tweak = "";
  if (NO_POINT_GAMES.includes(s.gameId) || (s.gameId === "redgreen" && s.path === "partner")) {
    tweak += `<p class="muted">${esc(L(s.gameId === "redgreen" ? "flagCompatNote" : "noPointsGame"))}</p>`;
  } else {
    tweak += `<div class="field"><label>${esc(L("difficulty"))}</label>
      ${seg("difficulty", [["easy", L("diffEasy")], ["normal", L("diffNormal")], ["chaos", L("diffChaos")]], cfg.difficulty || "normal")}</div>
    <div class="field"><label>${esc(L("scoring"))}</label>
      ${seg("scoring", [["on", L("scoringOn")], ["off", L("scoringOff")]], cfg.scoring || "on")}</div>`;
  }
  if (s.gameId === "forehead") {
    tweak += `<div class="field"><label>${esc(L("passLimit"))}</label>
      ${seg("passLimit", [[-1, L("passUnlimited")], [5, fmt(5)], [3, fmt(3)], [0, L("passNone")]], cfg.passLimit === undefined ? -1 : cfg.passLimit)}</div>`;
  }
  if (s.path !== "partner" && s.device === "separate") {
    const caps = [4, 6, 8, 10, 12].filter((n) => n <= game.max && n >= s.players.length);
    if (caps.length > 1) tweak += `<div class="field"><label>${esc(L("maxPlayers"))}</label>
      ${seg("maxPlayers", caps.map((n) => [n, fmt(n)]), cfg.maxPlayers || s.maxPlayers)}</div>`;
  }
  if (promptGames.includes(s.gameId)) {
    tweak += `<div class="field"><label>${esc(L("customPrompts"))}</label>
      ${seg("useCustom", [["no", L("useBuiltIn")], ["yes", L("useCustom")]], cfg.useCustom || "no")}
      <textarea class="input" id="customPrompts" rows="4" maxlength="1200"
        placeholder="${esc(L("customPromptsHint"))}">${esc(cfg.customPrompts || "")}</textarea>
      <p class="muted">${esc(L("customPromptsHint"))} ${esc(L("customHintSplit"))}</p></div>`;
  }
  if (s.path !== "partner" && !["justone", "forehead", "whoami", "truthdare", "mindmatch"].includes(s.gameId)) {
    tweak += `<div class="field"><label>${esc(L("comeback"))}</label>
      ${seg("comeback", [["on", L("optOn")], ["off", L("optOff")]], cfg.comeback || "on")}
      <p class="muted">${esc(L("comebackHint"))}</p></div>`;
  }
  if (promptGames.includes(s.gameId)) {
    tweak += `<div class="field pack-box"><label>${esc(L("packTitle"))} ${helpBtn("pack")}</label>
      <p class="muted">${esc(L("packSub"))}</p>
      <p class="muted">${esc(L("packShareHint"))}</p>
      ${ui.form.packNote ? `<p class="tag solid">${esc(ui.form.packNote)}</p>` : ""}
      <div class="btnrow" style="margin-top:8px">
        <button type="button" class="btn paper" data-act="packShare">${esc(L("packShare"))}</button>
      </div>
      ${ui.packCode ? `<div class="center">
        <button type="button" class="code-copy" data-act="packCopy" aria-label="${esc(L("copyCode"))}">
          <span class="code-big">${esc(formatCode(ui.packCode))}</span>
          <span class="code-copy-hint">${esc(L("copyCode"))}</span>
        </button>
        <p class="muted">${esc(L("packTell"))}</p>
        ${ui.packDemo ? `<p class="error-box">${esc(L("packDemo"))}</p>` : ""}
      </div>` : ""}
      <div class="pack-load-row">
        <input class="input code-input" id="packCodeConfig" inputmode="numeric" maxlength="7"
          value="${esc(ui.form.packCodeConfig || "")}" placeholder="123 456" autocomplete="off"
          aria-label="${esc(L("packCodeLabel"))}">
        <button type="button" class="btn marigold" data-act="packLoadConfig">${esc(L("packLoad"))}</button>
      </div>
    </div>`;
  }
  if (s.gameId === "truthdare") tweak += `<p class="muted">${esc(L("skipFree"))}</p>`;
  return shell(`
    <div class="layout">
      <div class="card">
        <div class="center">${gameMark(game)}
        <h2 style="margin:6px 0">${X(game.name)} ${helpBtn(game.id)}</h2>
        <span class="badge">${esc(L(s.path === "partner" ? "partner" : "friends"))}</span>
        <p class="muted">${esc(L(game.how))}</p></div>
        ${preset}
        <div class="field"><label>${esc(L("rounds"))}</label>
          ${seg("rounds", [[1, fmt(1)], [3, fmt(3)], [5, fmt(5)], [8, fmt(8)]], cfg.rounds || 3)}</div>
        ${extra}
        <details class="advanced" id="advancedBox" ${ui.advOpen || ui.form.packNote || cfg.useCustom === "yes" ? "open" : ""}>
          <summary>${esc(L("advanced"))} · ${esc(L("customize"))}</summary>
          ${tweak}
          ${adv}
        </details>
        ${errorBox(ui.error)}
        <div class="config-start">
          <button class="btn block" data-act="applyConfig">${esc(L("start"))} →</button>
        </div>
        <div class="btnrow"><button class="btn ghost" data-act="leave">${esc(L("leave"))}</button></div>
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
  if (secret.mission) return secretBox("" + X(secret.mission)
    + (secret.when ? `<br><small>${esc(L(secret.when === "now" ? "missionNow" : "missionLater"))}</small>` : ""));
  if (secret.mrWhite) return secretBox("" + esc(L("youAreMrWhite"))
    + (secret.hint ? `<br><small>${X(secret.hint)}</small>` : ""));
  if (secret.faker && secret.close && secret.text) return secretBox("" + X(secret.text)
    + `<br><small>${esc(L("closeWordNote"))}</small>`);
  if (secret.faker) return secretBox("" + esc(L("youAreFaker"))
    + (secret.hint ? `<br><small>${X(secret.hint)}</small>` : ""));
  if (secret.text) return secretBox("✓ " + X(secret.text));
  return "";
}

// whose turn, without leaking anything: simultaneous
// phases say everyone, public single-actor phases name
// them, secret roles are never named here
function turnLabel(session) {
  const d = session.data || {};
  const phase = d.phase || "";
  const nameOf = (id) => {
    const p = session.players.find((x) => x.id === id);
    return p ? p.name : "";
  };
  const named = (id) => {
    if (!id || !nameOf(id)) return "";
    if (session.device === "separate" && id === ui.myId) return L("yourTurn");
    return L("turnOf", { name: nameOf(id) });
  };
  if (["secret", "clues", "input", "vote", "call", "pick"].includes(phase)) {
    if (session.device === "one") {
      const actor = currentActor(session);
      return actor ? named(actor.id) : L("allTurn");
    }
    return L("allTurn");
  }
  if (["discuss", "spin", "countdown", "revealCountdown", "defend", "reveal"].includes(phase)) return L("allTurn");
  if (phase === "hostPick" || phase === "judge") return named(session.hostId) || L("allTurn");
  if (phase === "subjectInput" || phase === "story") return named(d.subjectId);
  if (phase === "guess") return session.gameId === "justone" ? named(d.guesserId) : L("allTurn");
  if (phase === "choose" || phase === "card") return named(d.currentId);
  // guesserId only. fakerId stays out of the strip
  if (phase === "lastGuess") return named(d.guesserId) || L("waitingOthers");
  if (phase === "play") {
    return named(d.turnId || d.currentId || d.holderId) || L("allTurn");
  }
  if (phase === "roundEnd") return L("round") + " " + fmt(session.round);
  return L("waitingOthers");
}

function roundHeader(session) {
  const game = gameById(session.gameId);
  const d = session.data || {};
  // play only for secret/whoami: forehead has its own big
  // timer and bomb hides its fuse on purpose. endsAt is
  // armed fresh entering each of these phases
  const showClock = d.endsAt && (["input", "clues", "vote", "pick", "guess", "subjectInput", "card", "defend", "countdown", "revealCountdown", "hostPick", "reveal"].includes(d.phase)
    || (d.phase === "play" && ["secret", "whoami"].includes(session.gameId)));
  const h = helpFor(session.gameId);
  const firstTime = h && !localStorage.getItem("pd_seen_" + session.gameId);
  const cb = d.comeback && session.players.find((p) => p.id === d.comeback.pid);
  const turn = turnLabel(session);
  return `<div class="turn-strip-wrap">
    ${cb ? `<div class="comeback-banner" role="status">🔥 ${esc(L("comebackBanner", { name: cb.name }))}
      ${num(d.comeback.earned) > 0 ? `<small>${esc(L("comebackEarned", { n: fmt(d.comeback.earned) }))}</small>` : ""}</div>` : ""}
    <div class="turn-strip" role="status">
      <span class="strip-game">${X(game.name)}</span>${helpBtn(session.gameId)}
      <span class="strip-round">${esc(L("round"))} ${fmt(session.round)}/${fmt(session.totalRounds)}</span>
      ${turn ? `<span class="strip-turn">${esc(turn)}</span>` : ""}
      ${showClock ? `<span class="strip-timer" id="answerTimer">${fmtClock(d.endsAt)}</span>` : ""}
      ${session.device === "separate" ? `<span class="strip-code">${esc(formatCode(session.code))}</span>` : ""}
    </div>
    ${firstTime ? `<p class="hint-line">${esc(ui.lang === "bn" ? h.hint.bn : h.hint.en)}</p>` : ""}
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
      <div class="bar-label"><span>${avatarHtml(p.avatar, "av-inline")} ${esc(p.name)}</span><span>${fmt(tally[p.id])}</span></div>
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
  if (!["play", "discuss", "hostPick", "input", "clues", "vote", "pick", "guess", "subjectInput", "card", "defend", "countdown", "revealCountdown", "reveal"].includes(s.data.phase)) return;
  const left = clockLeft(s.data.endsAt);
  for (const id of ["#gameTimer", "#discussTimer", "#answerTimer"]) {
    const el = $(id);
    if (el && el.textContent !== clockGuard.text) el.textContent = clockGuard.text;
    if (el) el.classList.toggle("low", left <= 10);
  }
}

// every round of would-you-rather on one page: the pair,
// who picked what, matched or not, running match %
function wyrHistoryHtml(session, history) {
  const rows = Array.isArray(history) && history.length ? history : (session.wyrHistory || []);
  if (!rows.length) return "";
  const pickText = (entry, pid) => {
    const side = entry.picks && entry.picks[pid];
    const opt = entry.prompt && (side === "a" ? entry.prompt.a : side === "b" ? entry.prompt.b : null);
    return (side ? side.toUpperCase() + " · " : "") + (opt ? X(opt) : "—");
  };
  return `<h3>${esc(L("roundHistory"))}</h3><div class="wyr-history">` + rows.map((entry) => `
    <div class="wyr-row ${entry.same ? "same" : "diff"}">
      <div class="wyr-row-head"><span>${esc(L("round"))} ${formatCount(num(entry.round), ui.lang)}</span>
        <span class="tag ${entry.same ? "solid" : "coral"}">${entry.same ? "✓ " + esc(L("matchedTag")) : "✕ " + esc(L("differentTag"))}</span>
        <span class="muted">${formatCount(compatibility(entry.matches, entry.total), ui.lang)}%</span></div>
      ${session.players.map((pl) => `<div class="wyr-pick"><span>${playerAvatar(pl.id)} <b>${esc(pl.name)}</b> ${esc(L("yourPick"))}:</span>
        <span>${pickText(entry, pl.id)}${entry.predicts && entry.predicts[pl.id]
          ? ` <span class="muted">(${esc(L("wyrPredict"))}: ${esc(String(entry.predicts[pl.id]).toUpperCase())} · ${entry.predictRight && entry.predictRight[pl.id] ? "✓ " + esc(L("calledIt")) : "✕ " + esc(L("missedCall"))})</span>` : ""}</span></div>`).join("")}
    </div>`).join("") + `</div>`;
}

// flag + mind match history, same shape as wyr history
function flagHistoryHtml(session, history) {
  const rows = Array.isArray(history) && history.length ? history : (session.flagHistory || []);
  if (!rows.length) return "";
  return `<h3>${esc(L("roundHistory"))}</h3><div class="wyr-history">` + rows.map((entry) => `
    <div class="wyr-row ${entry.same ? "same" : "diff"}">
      <div class="wyr-row-head"><span>${esc(L("round"))} ${formatCount(num(entry.round), ui.lang)}</span>
        <span class="tag ${entry.majority === "green" ? "solid" : entry.majority === "red" ? "coral" : ""}">${esc(L("flagSplit", { r: formatCount(num(entry.red), ui.lang), g: formatCount(num(entry.green), ui.lang) }))}</span></div>
      <div class="wyr-pick"><span>${X(entry.prompt)}</span></div>
      <div class="wyr-pick"><span>${session.players.map((pl) =>
        esc(pl.name) + ": " + esc(L(entry.votes && entry.votes[pl.id] === "red" ? "redFlagVote" : "greenFlagVote"))).join(" · ")}</span></div>
    </div>`).join("") + `</div>`;
}
function mindHistoryHtml(session, history) {
  const rows = Array.isArray(history) && history.length ? history : (session.mindHistory || []);
  if (!rows.length) return "";
  return `<h3>${esc(L("roundHistory"))}</h3><div class="wyr-history">` + rows.map((entry) => `
    <div class="wyr-row ${entry.matched ? "same" : "diff"}">
      <div class="wyr-row-head"><span>${esc(L("round"))} ${formatCount(num(entry.round), ui.lang)}</span>
        <span class="tag ${entry.matched ? "solid" : "coral"}">${entry.matched ? "✓ " + esc(L("matchedTag")) : "✕ " + esc(L("differentTag"))}</span>
        <span class="muted">${formatCount(compatibility(entry.matches, entry.total), ui.lang)}%</span></div>
      <div class="wyr-pick"><span>${X(entry.prompt)}</span></div>
      ${Object.keys(entry.submissions || {}).length ? `<div class="wyr-pick"><span>${session.players.map((pl) =>
        esc(pl.name) + ": " + esc((entry.submissions || {})[pl.id] || "—")).join(" · ")}</span></div>` : ""}
    </div>`).join("") + `</div>`;
}
function flagResultHtml(session, r) {
  const pct = (n, total) => total ? Math.round((n / total) * 100) : 0;
  const total = num(r.red) + num(r.green);
  const side = r.majority === "red" ? L("redFlagVote") : L("greenFlagVote");
  return `<div class="prompt">${X(r.prompt)}<br><small>${session.path === "partner"
      ? esc(L(r.same ? "flagSame" : "flagDiff"))
      : esc(r.majority ? L("flagMajority", { side }) : L("flagTie"))}</small></div>
    <div class="options">
      <div class="option flag-red ${r.majority === "red" ? "sel" : ""}">🚩 ${esc(L("redFlagVote"))}<span class="sub">${formatCount(pct(num(r.red), total), ui.lang)}%</span>
        <span class="split-bar"><span style="width:${pct(num(r.red), total)}%"></span></span></div>
      <div class="option flag-green ${r.majority === "green" ? "sel" : ""}">🟢 ${esc(L("greenFlagVote"))}<span class="sub">${formatCount(pct(num(r.green), total), ui.lang)}%</span>
        <span class="split-bar"><span style="width:${pct(num(r.green), total)}%"></span></span></div>
    </div>
    <p class="center muted">${esc(L("flagSplit", { r: formatCount(num(r.red), ui.lang), g: formatCount(num(r.green), ui.lang) }))}
    <br>${session.players.map((pl) => esc(pl.name) + ": " + esc(L(r.votes && r.votes[pl.id] === "red" ? "redFlagVote" : "greenFlagVote"))).join(" · ")}
    ${session.path === "partner" ? `<br>${esc(L("matchScore", { m: formatCount(num(r.matches, session.compat.matches), ui.lang), n: formatCount(num(r.total, session.compat.total), ui.lang) }))} · ${esc(L("streak"))}: ${formatCount(num(r.streak, session.streak), ui.lang)}` : ""}</p>`;
}

// what each player actually gained this round, so the
// judging is never a mystery number on the scoreboard
function earnedHtml(session) {
  if (session.gameId === "redgreen" && session.path === "partner") {
    return `<p class="center muted">${esc(L("flagCompatNote"))}</p>`;
  }
  if (NO_POINT_GAMES.includes(session.gameId)) {
    return session.gameId === "justone"
      ? `<p class="center muted">${esc(L("teamScore"))}: <b style="color:var(--marigold)">${fmt(session.justScore)}</b></p>`
      : `<p class="center muted">${esc(L("noPointsGame"))}</p>`;
  }
  if (!pointsMatter(session)) return `<p class="center muted">${esc(L("pointsOffNote"))}</p>`;
  const earned = (session.data && session.data.earned) || {};
  const rows = session.players.filter((pl) => num(earned[pl.id], 0) !== 0);
  if (!rows.length) return `<p class="center muted">${esc(L("noPointsRound"))}</p>`;
  return `<h3>${esc(L("pointsThisRound"))}</h3><div class="locked-list">` + rows.map((pl) => {
    const n = num(earned[pl.id], 0);
    return `<span class="tag ${n > 0 ? "solid" : "coral"}">${playerAvatar(pl.id)} ${esc(pl.name)} ${n > 0 ? "+" : ""}${fmt(n)}</span>`;
  }).join("") + `</div>`;
}

function resultHtml(session) {
  const d = session.data;
  const r = d.result || {};
  if (r.skipped) return `<div class="prompt">${esc(L("skipped"))}</div>`;
  const name = (id, fallback) => esc(playerName(id) !== "?" ? playerName(id) : (fallback || "?"));
  switch (session.gameId) {
    case "faking":
      return `<div class="prompt">${r.caught ? esc(L("caughtFaker")) : esc(L("fakerEscaped"))}${r.tied && !r.caught ? " · " + esc(L("tie")) : ""}</div>
        <p class="center">${(r.fakerNames || []).length > 1
          ? esc(L("fakersWere")) + ": <b>" + r.fakerNames.map((n) => esc(n)).join(" · ") + "</b>"
          : esc(L("fakerWas")) + ": <b>" + name(r.fakerId, r.fakerName) + "</b>"}
        ${r.mrWhiteId ? "<br>" + esc(L("mrWhiteWas")) + ": <b>" + name(r.mrWhiteId, r.mrWhiteName) + "</b>" : ""}
        ${r.category ? "<br><span class='muted'>" + esc(L("categoryLabel")) + ": " + X(r.category) + "</span>" : ""}<br>
        ${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.item)}</b>
        ${r.lastGuessRight ? "<br>" + (ui.lang === "bn" ? "শেষ আন্দাজে ধরে ফেলেছে!" : "Last guess saved the faker!") : ""}</p>${bars(session, r.votes)}`;
    case "maybe": {
      const label = { bothKnow: L("bothKnow"), oneFaking: L("oneFaking"), bothFaking: L("bothFaking"), diff: L("diffQuestions") }[r.truth];
      return `<div class="prompt">${esc(label)}</div>
        <p class="center">${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.word)}</b>
        ${r.wordB ? " · <b style='color:var(--marigold)'>" + X(r.wordB) + "</b><br><span class='muted'>" + esc(L("diffQuestionsNote")) + "</span>" : ""}
        ${r.fakerId ? "<br>" + esc(L("fakerWas")) + ": <b>" + name(r.fakerId, r.fakerName) + "</b>" : ""}
        ${r.series ? "<br>" + esc(L("seriesScore")) + ": " + session.players.map((pl) => esc(pl.name) + " " + fmt(r.series[pl.id])).join(" · ") : ""}</p>
        ${r.right ? `<div class="locked-list">` + session.players.map((pl) =>
          `<span class="tag ${r.right[pl.id] ? "solid" : "coral"}">${playerAvatar(pl.id)} ${esc(pl.name)} ${r.right[pl.id] ? "✓" : "✕"}</span>`).join("") + `</div>` : ""}`;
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
      return `<div class="prompt">${name(r.holderId, r.holderName)}: ${fmt(r.correctCount)} ${esc(L("correct"))}</div>`;
    case "bomb":
      return `<div class="prompt">${esc(L("exploded"))}</div>
        <p class="center"><b>${name(r.loserId, r.loserName)}</b> ${esc(L("bombHolder"))}<br><span class="muted">${X(r.category)}</span>
        ${r.winnerId ? "<br><b>" + name(r.winnerId) + "</b> ♥" : ""}
        ${r.loserTeam ? "<br>" + esc(L("teamLabel")) + " " + esc(String(r.loserTeam).toUpperCase()) : ""}
        ${r.hearts ? "<br>" + session.players.map((pl) => esc(pl.name) + " " + "♥".repeat(Math.max(0, num(r.hearts[pl.id], 3)))).join(" · ") : ""}</p>`;
    case "justone":
      return `<div class="prompt">${r.right ? esc(L("correct")) : esc(L("miss"))}</div>
        <p class="center">${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.word)}</b><br>
        <span class="muted">${esc(L("yourGuess"))}: ${esc(r.guess || "")}</span>
        <br>${esc(L("teamScore"))}: <b style="color:var(--marigold)">${fmt(r.teamScore)}</b>${r.teamTarget ? " / " + fmt(r.teamTarget) : ""}</p>`;
    case "emoji":
      return `<div class="emoji-big">${esc((r.item && r.item.e) || "😀")}</div>
        <p class="center">${r.winnerId ? "<b>" + name(r.winnerId) + "</b> · " + esc(L("firstCorrect")) : esc(L("nobody"))}<br>
        ${esc(L("correctAnswer"))}: <b style="color:var(--marigold)">${X(r.item)}</b></p>`;
    case "caption":
      return `<div class="prompt">${X(r.prompt)}${r.tied ? " · " + esc(L("tie")) : ""}</div>` + (r.options || []).map((o) =>
        `<div class="player-row ${(r.winnerIds || []).includes(o.id) ? "winner" : ""}" style="margin-bottom:8px"><span class="avatar">${playerAvatar(o.id)}</span>
         <span class="name">${o.hidden ? esc(L("hiddenCaption")) : esc(o.text)}<span class="sub muted" style="display:block;font-size:13px">${name(o.id, o.name)}${(r.crownIds || []).includes(o.id) ? " · 👑 " + esc(L("crownWinner")) : ""}</span></span>
         <span class="score">${fmt(tallyVotes(r.votes)[o.id])}</span></div>`).join("");
    case "lie":
      return `<div class="prompt">${X(r.prompt.q)}</div>
        <p class="center">${esc(L("realAnswer"))}: <b style="color:var(--marigold)">${X(r.prompt.a)}</b></p>` +
        (r.options || []).map((o) =>
          `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${o.real ? "✓" : playerAvatar(o.id)}</span>
           <span class="name">${o.real ? X(r.prompt.a) : esc(o.text)}<span class="sub muted" style="display:block;font-size:13px">${o.real ? esc(L("real")) : name(o.id, o.name)}</span></span>
           <span class="score">${fmt(tallyVotes(r.votes)[o.id])}</span></div>`).join("");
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
      return `<div class="prompt">${name(r.subjectId, r.subjectName)}${r.tied ? " · " + esc(L("tie")) : ""}</div>
        ${r.story ? `<p class="center muted">${esc(r.story)}</p>` : ""}` + (r.statements || []).map((s, i) =>
        `<div class="player-row" style="margin-bottom:8px"><span class="avatar">${i === r.lieIndex ? "✕" : "✓"}</span>
         <span class="name">${esc(s)}</span>
         <span class="score">${fmt(Object.values(r.votes || {}).filter((v) => v === i).length)}</span></div>`).join("");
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
        <p class="center muted">${esc(L("compatibility"))}: <b style="color:var(--marigold)">${fmt(compatibility(session.compat.matches, session.compat.total))}%</b></p>`;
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
        ${r.predicts && Object.keys(r.predicts).length ? "<br>" + esc(L("wyrPredict")) + ": " + session.players.map((pl) => esc(pl.name) + " → " + String(r.predicts[pl.id] || "—").toUpperCase()).join(" · ") : ""}
        <br>${esc(L("matchScore", { m: formatCount(num(r.matches, session.compat.matches), ui.lang), n: formatCount(num(r.total, session.compat.total), ui.lang) }))}
        · ${esc(L("streak"))}: ${fmt(num(r.streak, session.streak))} · ${esc(L("compatibility"))}: ${fmt(compatibility(session.compat.matches, session.compat.total))}%</p>
        ${wyrHistoryHtml(session, r.history)}`;
    }
    case "redgreen":
      return flagResultHtml(session, r) + flagHistoryHtml(session, r.history);
    case "mindmatch": {
      const subs = r.submissions || {};
      return `<div class="prompt">${X(r.prompt)}<br><small>${esc(L(r.matched ? "mindSame" : "mindDiff"))}</small></div>
        ${r.spoken ? `<p class="center muted">${esc(L("mindSpoken"))}</p>`
          : session.players.map((pl) => `<div class="card" style="margin-bottom:10px"><b>${avatarHtml(pl.avatar, "av-inline")} ${esc(pl.name)}</b>
             <p style="margin:8px 0 0;font-size:20px">${esc(subs[pl.id] || "—")}</p></div>`).join("")}
        <p class="center muted">${esc(L("matchScore", { m: formatCount(num(r.matches, session.compat.matches), ui.lang), n: formatCount(num(r.total, session.compat.total), ui.lang) }))}
        · ${esc(L("streak"))}: ${formatCount(num(r.streak, session.streak), ui.lang)}
        · ${esc(L("compatibility"))}: ${formatCount(compatibility(session.compat.matches, session.compat.total), ui.lang)}%</p>
        ${mindHistoryHtml(session, r.history)}`;
    }
    case "whoami":
      return `<div class="prompt">${r.right ? esc(L("correct")) : esc(L("wrongGuess"))}</div>
        <p class="center">${name(r.turnId, r.turnName)} · ${esc(L("wordWas"))}: <b style="color:var(--marigold)">${X(r.card)}</b><br>
        <span class="muted">${esc(L("questionsLeft"))}: ${fmt(r.questions)}</span></p>`;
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
    return `<div class="card">${roundHeader(session)}${resultHtml(session)}${earnedHtml(session)}${nextButton(session)}</div>`;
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
        const html = secret.mrWhite
          ? `${esc(L("youAreMrWhite"))}${secret.hint ? `<br><small>${X(secret.hint)}</small>` : ""}`
          : secret.faker && secret.close && secret.text
            ? `${X(secret.text)}<br><small>${esc(L("closeWordNote"))}</small>`
            : secret.faker
              ? (session.gameId === "faking" && d.mode === "number"
                  ? `${X(secret.text)}<br><small>${esc(L("youAreFaker"))}</small>`
                  : `${esc(L("youAreFaker"))}${secret.hint ? `<br><small>${X(secret.hint)}</small>` : ""}`)
              : `✓ ${X(secret.text)}<br><small>${esc(L("youKnow"))}</small>`;
        const orderLine = (d.speakingOrder || []).length
          ? `<p class="center muted">${esc(L("speakingOrder"))}: ${d.speakingOrder.map((id) => esc(playerName(id))).join(" → ")}</p>` : "";
        return `<div class="card">${roundHeader(session)}
          ${d.category ? `<p class="center"><span class="badge gold">${esc(L("categoryLabel"))}: ${X(d.category)}</span></p>` : ""}
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          ${secretBox(html)}${orderLine}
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
          ${d.category ? `<p><span class="badge gold">${esc(L("categoryLabel"))}: ${X(d.category)}</span></p>` : ""}
          <div class="prompt">${esc(L("discuss"))}</div>
          ${(d.speakingOrder || []).length ? `<p class="muted">${esc(L("speakingOrder"))}: ${d.speakingOrder.map((id) => esc(playerName(id))).join(" → ")}</p>` : ""}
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
        const amFaker = session.device === "one" || ui.myId === (d.guesserId || d.fakerId) || !!(mySecret(session, ui.myId) || {}).faker;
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
          ${secretBox("" + X(secret.mission) + (secret.when ? `<br><small>${esc(L(secret.when === "now" ? "missionNow" : "missionLater"))}</small>` : ""))}
          <p class="center muted">${esc(L("secretMissionHelp"))}</p>
          <div class="btnrow"><button class="btn block" data-act="ready">${esc(L("ready"))}</button></div>
          ${lockedList(session, d.ready)}</div>`;
      }
      if (d.phase === "revealCountdown") {
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${esc(L("revealIn"))}</div>
          <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div></div>`;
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
        <p class="muted">${esc(L("correct"))}: <b style="color:var(--marigold)">${fmt(d.correctCount)}</b>${d.passesLeft > 0 ? ` · ${esc(L("passLimit"))}: <b>${fmt(d.passesLeft)}</b>` : ""}</p>
        ${session.device === "one" || ui.myId === (session.players.find((p) => p.id !== d.holderId) || {}).id ? `
        <div class="btnrow">
          <button class="btn marigold" data-act="foreCorrect">✓ ${esc(L("correct"))}</button>
          <button class="btn ghost" data-act="forePass" ${d.passesLeft === 0 ? "disabled" : ""}>${esc(L("pass"))}</button>
        </div>
        <div class="btnrow"><button class="btn ghost block" data-act="tiltPlay">${esc(L(ui.tiltOn ? "tiltOn" : "tiltPlay"))}</button></div>
        <p class="muted">${esc(L("tiltNote"))}</p>` : ""}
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
        ${d.hearts ? `<p>${session.players.map((pl) => `${esc(pl.name)} ${"♥".repeat(Math.max(0, num(d.hearts[pl.id], 3)))}`).join(" · ")}</p>` : ""}
        ${d.teams ? `<p>${session.players.map((pl) => `${esc(pl.name)} · ${esc(L("teamLabel"))} ${esc(String(d.teams[pl.id] || "").toUpperCase())}`).join("<br>")}</p>` : ""}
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
          ${d.teamTarget ? `<p class="center"><span class="badge gold">${esc(L("teamScore"))}: ${fmt(d.teamScore)} / ${fmt(d.teamTarget)}</span></p>` : ""}
          <p class="center muted">${esc(L("guesserIs"))}: <b>${esc(playerName(d.guesserId))}</b></p>
          <div class="prompt">${word ? X(word) : "…"}</div>
          ${inputBlock("clueInput", L("clueOneWord"), L("typeHere"), L("submitClue"), "sendClue")}
          ${lockedList(session, d.submissions, d.guesserId)}</div>`;
      }
      if (d.phase === "guess") {
        const clues = (d.surviving || []).map((c) => `<span class="tag solid" style="font-size:16px;padding:8px 16px">${esc(c.text)}</span>`).join(" ");
        const cancelled = d.cancelledCount
          ? `<p class="center muted">${esc(L("cluesCancelled"))}: ${fmt(d.cancelledCount)}</p>` : "";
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
        const ownIndex = (mySecret(session, actor) || {}).optionIndex;
        if (submitted(d.votes)) {
          // crown vote stays open after the main vote is in
          const canCrown = session.gameId === "caption" && (d.config || {}).captionAudience === "on"
            && !(d.crownVotes || {})[actor];
          if (!canCrown) return `<div class="card">${roundHeader(session)}${waitingBlock(session, d.votes)}</div>`;
          return `<div class="card">${roundHeader(session)}
            <div class="prompt">${X(d.prompt.q || d.prompt)}</div>
            <p class="center muted">👑 ${esc(L("crownVote"))}</p>
            <div class="options">${(d.options || []).map((o, i) => o.hidden || i === ownIndex ? ""
              : `<button class="option" data-act="crownVote" data-v="${i}">${typeof o.text === "string" ? esc(o.text) : X(o.text)}</button>`).join("")}</div>
            ${waitingBlock(session, d.votes)}</div>`;
        }
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${X(d.prompt.q || d.prompt)}</div>
          <p class="center muted">${esc(L(session.gameId === "lie" ? "voteReal" : "voteFunniest"))}</p>
          <div class="options">${(d.options || []).map((o, i) => o.hidden
            ? `<button class="option" disabled style="opacity:.45">${esc(L("hiddenCaption"))}</button>`
            : `<button class="option" data-act="voteOption" data-v="${i}" ${i === ownIndex ? "disabled style='opacity:.45'" : ""}>${typeof o.text === "string" ? esc(o.text) : X(o.text)}</button>
               ${session.gameId === "caption" && (d.config || {}).captionAudience === "on" && i !== ownIndex
                 ? `<button class="btn ghost" data-act="crownVote" data-v="${i}">👑 ${esc(L("crownVote"))}</button>` : ""}
               ${session.gameId === "caption" && (session.device === "one" || ui.isHost)
                 ? `<button class="btn ghost" data-act="hideCaption" data-v="${i}">${esc(L("hideCaption"))}</button>` : ""}`).join("")}</div>
          ${lockedList(session, d.votes)}</div>`;
      }
      break;
    }
    case "mostlikely": {
      if (d.phase === "countdown") {
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${X(d.prompt)}</div>
          <p class="muted">${esc(L("countdownGo"))}</p>
          <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div></div>`;
      }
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
        ${voteOptions(session, actor, session.players, "votePlayer")}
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
          ${d.starter ? `<p class="center"><span class="badge gold">${esc(L("starterLabel"))}: ${X(d.starter)}</span></p>` : ""}
          ${[0, 1, 2].map((i) => `
            <div class="field"><label>${esc(L("statement"))} ${fmt(i + 1)}</label>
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
          <div class="field"><label>${esc(L("confidenceBet"))}</label>
            <div class="seg">${[[0, L("betNone")], [25, fmt(25)], [50, fmt(50)]].map(([v, label]) =>
              `<button type="button" class="${num(ui.form.bet) === v ? "sel" : ""}" data-act="betPick" data-v="${v}">${esc(label)}</button>`).join("")}</div>
            <p class="muted">${esc(L("betNote"))}</p></div>
          <div class="options">${(d.statements || []).map((s, i) =>
            `<button class="option" data-act="voteStatement" data-v="${i}">${esc(s)}</button>`).join("")}</div>
          ${lockedList(session, d.votes, d.subjectId)}</div>`;
      }
      if (d.phase === "story") {
        const mine = session.device === "one" || ui.myId === d.subjectId;
        return `<div class="card">${roundHeader(session)}
          <div class="prompt">${esc(L("storyPrompt"))}</div>
          <p class="center muted">${esc(playerName(d.subjectId))}</p>
          ${mine ? inputBlock("storyInput", L("storyPrompt"), L("typeHere"), L("storySend"), "storySend", true)
            : `<p class="center muted">${esc(L("waitingTurn"))}</p>`}
        </div>`;
      }
      break;
    }
    case "knowme": {
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div><p class="center muted">${esc(L("answerLocked"))}</p>${lockedList(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        ${d.knowStage && d.knowStage !== "mix" ? `<p class="center"><span class="badge gold">${esc(L("stage" + d.knowStage[0].toUpperCase() + d.knowStage.slice(1)))}</span></p>` : ""}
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
        ${d.level ? `<p class="center"><span class="badge">${esc(L("levelLabel"))}: ${esc(L(d.level === "us" ? "deepUs" : d.level === "deep" ? "deepDeep" : "deepLight"))}</span></p>` : ""}
        <div class="prompt">${X(d.prompt)}</div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("deepHelp"))}</p>
        ${inputBlock("deepInput", L("yourAnswer"), L("typeHere"), L("locked"), "submitDeep", true)}
        ${lockedList(session, d.submissions)}</div>`;
    }
    case "wouldrather": {
      if (submitted(d.submissions) && d.phase === "pick") return `<div class="card">${roundHeader(session)}<div class="prompt">${esc(L("ratherPrompt"))}</div><p class="center muted">${esc(L("answerLocked"))}</p>${waitingBlock(session, d.submissions)}</div>`;
      if (d.phase === "defend") {
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${esc(L("defendPrompt"))}</div>
          <div class="options">
            <div class="option">A · ${X(d.prompt.a)}</div>
            <div class="option">B · ${X(d.prompt.b)}</div>
          </div>
          <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div>
          ${session.device === "one" || ui.isHost
            ? `<button class="btn block" data-act="defendDone">${esc(L("results"))} →</button>` : ""}
        </div>`;
      }
      const predictOn = (d.config || {}).wyrPredict === "on";
      if (predictOn && !ui.form.wyrPick) {
        return `<div class="card">${roundHeader(session)}
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("ratherHelp"))}</p>
          <div class="prompt" style="padding-bottom:4px">${esc(L("ratherPrompt"))}</div>
          <div class="options" style="margin-top:6px">
            <button class="option" data-act="ratherStage" data-v="a">A · ${X(d.prompt.a)}</button>
            <button class="option" data-act="ratherStage" data-v="b">B · ${X(d.prompt.b)}</button>
          </div>${lockedList(session, d.submissions)}</div>`;
      }
      if (predictOn) {
        return `<div class="card">${roundHeader(session)}
          <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
          <div class="prompt" style="padding-bottom:4px">${esc(L("predictLabel"))}</div>
          <div class="options" style="margin-top:6px">
            <button class="option" data-act="ratherPick" data-v="a">A · ${X(d.prompt.a)}</button>
            <button class="option" data-act="ratherPick" data-v="b">B · ${X(d.prompt.b)}</button>
          </div>${lockedList(session, d.submissions)}</div>`;
      }
      return `<div class="card">${roundHeader(session)}
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))} · ${esc(L("ratherHelp"))}</p>
        <div class="prompt" style="padding-bottom:4px">${esc(L("ratherPrompt"))}</div>
        <div class="options" style="margin-top:6px">
          <button class="option" data-act="ratherPick" data-v="a">A · ${X(d.prompt.a)}</button>
          <button class="option" data-act="ratherPick" data-v="b">B · ${X(d.prompt.b)}</button>
        </div>${lockedList(session, d.submissions)}</div>`;
    }
    case "redgreen": {
      if (d.phase === "reveal" && d.reveal) {
        const canDone = session.device === "one" || ui.isHost;
        return `<div class="card">${roundHeader(session)}
          ${flagResultHtml(session, d.reveal)}
          <p class="center muted">${esc(L("flagDiscussPrompt"))}</p>
          <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div>
          ${canDone ? `<button class="btn block" data-act="flagDone">${esc(L("flagDone"))} →</button>`
            : `<p class="center muted">${esc(L("waitingHost"))}</p>`}
        </div>`;
      }
      if (submitted(d.votes)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div>${waitingBlock(session, d.votes)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">${X(d.prompt)}<br><small>${esc(L("flagPrompt"))}</small></div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
        <div class="options">
          <button class="option" data-act="flagVote" data-v="red">🚩 ${esc(L("redFlagVote"))}</button>
          <button class="option" data-act="flagVote" data-v="green">🟢 ${esc(L("greenFlagVote"))}</button>
        </div>${lockedList(session, d.votes)}</div>`;
    }
    case "mindmatch": {
      if (d.phase === "countdown") {
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${X(d.prompt)}</div>
          <p class="muted">${esc(L("mindCountdown"))}</p>
          <div class="timer" id="gameTimer">${fmtClock(d.endsAt)}</div></div>`;
      }
      if (d.phase === "judge") {
        return `<div class="card center">${roundHeader(session)}
          <div class="prompt">${X(d.prompt)}<br><small>${esc(L("mindJudge"))}</small></div>
          <div class="btnrow">
            <button class="btn marigold" data-act="mindJudge" data-v="matched">✓ ${esc(L("mindMatched"))}</button>
            <button class="btn ghost" data-act="mindJudge" data-v="missed">✕ ${esc(L("mindMissed"))}</button>
          </div></div>`;
      }
      if (submitted(d.submissions)) return `<div class="card">${roundHeader(session)}<div class="prompt">${X(d.prompt)}</div><p class="center muted">${esc(L("answerLocked"))}</p>${lockedList(session, d.submissions)}</div>`;
      return `<div class="card">${roundHeader(session)}
        <div class="prompt">${X(d.prompt)}</div>
        <p class="center muted">${playerAvatar(actor)} ${esc(playerName(actor))}</p>
        ${inputBlock("mindInput", L("mindType"), L("typeHere"), L("locked"), "mindSubmit")}
        ${lockedList(session, d.submissions)}</div>`;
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
          <div class="locked-list" style="justify-content:flex-start;margin-bottom:10px">
            ${["chipAlive", "chipAnimal", "chipFamous", "chipBd", "chipAnime", "chipFood", "chipPlace", "chipOld"].map((k) =>
              `<button class="tag" data-act="chipAsk" data-v="${k}">${esc(L(k))}</button>`).join("")}
          </div>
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
  const topScore = rows.length ? rows[0].score : 0;
  const winners = rows.filter((r) => r.score === topScore);
  const short = s.players.length < minPlayers(s);
  const showPts = pointsMatter(s);
  const compat = s.path === "partner" && s.compat.total
    ? `<div class="compat-big">${fmt(compatibility(s.compat.matches, s.compat.total))}%</div>
       <p class="center muted">${esc(L("compatibility"))}${["wouldrather", "mindmatch", "redgreen"].includes(s.gameId)
         ? " · " + esc(L("matchScore", { m: formatCount(num(s.compat.matches), ui.lang), n: formatCount(num(s.compat.total), ui.lang) }))
           + " · " + esc(L("streak")) + ": " + fmt(s.streak) : ""}</p>` : "";
  const headline = showPts
    ? `<p class="muted">${esc(L("winner"))}${winners.length > 1 ? " · " + esc(L("tie")) : ""}: <b style="color:var(--marigold)">${winners.map((r) => esc(r.name)).join(" · ")}</b></p>`
    : s.gameId === "justone"
      ? `<p class="muted">${esc(L("teamScore"))}: <b style="color:var(--marigold)">${fmt(s.justScore)}</b></p>`
      : s.gameId === "deeptalk"
        ? `<p class="muted">${esc(L("talkResult"))}</p>`
        : ["wouldrather", "mindmatch"].includes(s.gameId)
          || (s.gameId === "redgreen" && s.path === "partner") ? ""
        : `<p class="muted">${esc(L("pointsOffNote"))}</p>`;
  const votes = Object.values(s.againVotes || {});
  const daily = dailyStatus();
  let funnelDismissed = false;
  try { funnelDismissed = localStorage.getItem("pd_daily_funnel_dismiss") === daily.date; } catch {}
  const dailyFunnel = !daily.allDone && !funnelDismissed ? `
    <div class="daily-funnel">
      <span>${esc(L("dailyFunnel", { n: fmt(daily.count) }))}</span>
      <button class="btn marigold" data-act="goSoloFromResults">${esc(L("dailyFunnelBtn"))}</button>
      <button class="btn ghost" data-act="dismissDailyFunnel" aria-label="${esc(L("dailyFunnelDismiss"))}">✕</button>
    </div>` : "";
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
        ${headline}</div>
        ${compat}
        ${s.gameId === "wouldrather" ? wyrHistoryHtml(s, s.wyrHistory) : ""}
        ${s.gameId === "redgreen" ? flagHistoryHtml(s, s.flagHistory) : ""}
        ${s.gameId === "mindmatch" ? mindHistoryHtml(s, s.mindHistory) : ""}
        <h3>${esc(L("recap"))}</h3>
        <div class="podium">
          ${rows.map((r, i) => `<div class="player-row ${showPts && r.score === topScore ? "winner" : ""}">
            ${showPts ? `<span class="medal">${fmt(i + 1)}</span>` : ""}
            <span class="avatar">${avatarHtml(r.avatar)}</span>
            <span class="name">${esc(r.name)}<span class="sub" style="display:block;font-size:13px;font-weight:700;opacity:.85">${esc(L(r.titleKey))}</span></span>
            ${showPts ? `<span class="score">${fmt(r.score)} <span class="points-word">${esc(L("points"))}</span></span>` : ""}</div>`).join("")}
        </div>
        ${s.device === "separate" ? `
        <h3>${esc(L("playAgainQ"))}</h3>
        <div class="seg">
          <button class="${myVote === "again" ? "sel" : ""}" data-act="againVote" data-v="again">${esc(L("voteAgain"))}</button>
          <button class="${myVote === "change" ? "sel" : ""}" data-act="againVote" data-v="change">${esc(L("voteChange"))}</button>
        </div>
        ${votes.length ? `<p class="muted center">${esc(L("againVotes", { a: fmt(againCount), b: fmt(changeCount) }))}</p>` : ""}` : ""}
        ${canHost ? `<div class="btnrow rematch-row"><button class="btn marigold block rematch-btn" data-act="rematch">${esc(short ? L("backToLobby") : L("rematch"))}</button></div>` : ""}
        <div class="btnrow results-secondary">
          ${canHost ? `<button class="btn paper" data-act="changeGameToggle">${esc(L("changeGame"))}</button>` : ""}
          <button class="btn paper" data-act="shareResults">${esc(L("shareResults"))}</button>
          <button class="btn paper" data-act="downloadCard">${esc(L("downloadCard"))}</button>
        </div>
        <div class="btnrow results-home">
          <button class="btn ghost" data-act="leave">${esc(L("home"))}</button>
        </div>
        ${changeList}
        ${dailyFunnel}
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
  syncChatRoom();
  captureChatScroll();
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
  else if (ui.screen === "pair") html = renderPair();
  else if (ui.screen === "solo") html = shell(solo ? solo.renderShelf() : loadingHtml());
  else if (ui.screen === "soloGame") html = shell(solo ? solo.renderGame(ui.soloId) : loadingHtml());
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

// the fab is a jump-to-chat button now: it hides while
// the inline chat card is on screen, lifts above the
// footer / sticky cta otherwise, and carries the unread
// badge. seeing the card at its bottom marks chat read
function updateChatFab() {
  const fab = document.querySelector(".chat-fab");
  const card = document.getElementById("chatCard");
  if (!fab || !card || !ui.session) { ui.chatInView = false; return; }
  const rect = card.getBoundingClientRect();
  const inView = rect.top < window.innerHeight - 70 && rect.bottom > 90;
  ui.chatInView = inView;
  fab.classList.toggle("fab-hidden", inView);
  const badge = fab.querySelector(".chat-badge");
  if (badge) {
    const unread = unreadChat(ui.session).count;
    badge.textContent = unread > 9 ? fmt(9) + "+" : fmt(unread);
    badge.style.display = unread ? "" : "none";
  }
  if (inView && ui.chatOpen) {
    const box = $("#chatMsgs");
    if (box && !ui.chatDividerId && box.scrollHeight - box.scrollTop - box.clientHeight < 90
        && unreadChat(ui.session).count) {
      markChatSeen();
      document.querySelector(".chat-new-pill")?.remove();
      document.querySelector(".chat-divider")?.remove();
      if (badge) badge.style.display = "none";
    }
  }
  const coach = document.querySelector(".chat-coach");
  if (coach) coach.classList.toggle("coach-hidden", inView);
  if (inView) return;
  // lift above anything the fab would cover, not just
  // primary buttons: kick, seg rows and vote buttons
  // were getting their centres eaten at rest
  const fabW = fab.offsetWidth || 120;
  const fabH = fab.offsetHeight || 58;
  const fabRight = window.innerWidth - 14;
  const fabLeft = fabRight - fabW;
  const cap = Math.round(window.innerHeight * 0.58);
  const obstacles = [document.querySelector(".footer"),
    ...document.querySelectorAll(
      ".wrap button, .wrap a, .wrap input, .wrap select, .wrap textarea, .wrap .lobby-hint, .wrap .hint-line, .footer a, .footer button")];
  let bottom = 16;
  for (let pass = 0; pass < 16; pass++) {
    const fabTop = window.innerHeight - bottom - fabH;
    const fabBottom = window.innerHeight - bottom;
    let lift = bottom;
    for (const el of obstacles) {
      if (!el || el.closest(".chat-card")) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right <= fabLeft - 8 || r.left >= fabRight + 8) continue;
      if (r.bottom <= fabTop - 4 || r.top >= fabBottom + 4) continue;
      lift = Math.max(lift, window.innerHeight - r.top + 12);
    }
    if (lift === bottom || lift > cap) { bottom = Math.min(lift, cap); break; }
    bottom = lift;
  }
  fab.style.bottom = `calc(${Math.round(bottom)}px + env(safe-area-inset-bottom))`;
  if (coach) {
    coach.style.bottom = `calc(${Math.round(bottom + fabH + 14)}px + env(safe-area-inset-bottom))`;
  }
}
function positionChatFab() { updateChatFab(); }
let fabWired = false;
function wireChatFab() {
  if (fabWired) return;
  fabWired = true;
  let ticking = false;
  const queue = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; positionChatFab(); });
  };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  if (window.visualViewport) {
    // keyboard open: chat sheet shrinks to the visible
    // area instead of hiding the compose box under keys
    const syncVv = () => {
      document.documentElement.style.setProperty("--vvh", window.visualViewport.height + "px");
      queue();
    };
    window.visualViewport.addEventListener("resize", syncVv);
    syncVv();
  }
}


// a fresh room starts read-up: history is context, the
// view lands on the latest message, and only messages
// after this point count as unread
function syncChatRoom() {
  const s = ui.session;
  const key = s && s.device === "separate" ? s.code + "|" + ui.myId : "";
  if (key === ui.chatRoomKey) return;
  ui.chatRoomKey = key;
  ui.chatOpen = true;
  ui.chatDividerId = "";
  ui.chatNewCount = 0;
  ui.chatAnchor = null;
  ui.chatJustOpened = !!key;
  const chat = (s && s.chat) || [];
  ui.chatSeenId = chat.length ? chat[chat.length - 1].id : "";
}

// remember where the reader was before a rebuild. the old
// code only scrolled when the message count changed, so
// close + reopen rebuilt at the top: beginning of chat
function captureChatScroll() {
  const box = $("#chatMsgs");
  if (!box || !ui.session) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  let firstId = "";
  let firstOffset = 0;
  for (const el of box.querySelectorAll(".chat-msg")) {
    if (el.offsetTop + el.offsetHeight > box.scrollTop) {
      firstId = el.dataset.mid || "";
      firstOffset = el.offsetTop - box.scrollTop;
      break;
    }
  }
  const chat = ui.session.chat || [];
  ui.chatAnchor = {
    atBottom, firstId, firstOffset,
    lastId: chat.length ? chat[chat.length - 1].id : "",
    count: chat.length,
  };
  // new messages while reading history: count them for the
  // pill instead of yanking the view to the bottom
  if (!atBottom && ui.chatOpen) {
    ui.chatNewCount = unreadChat(ui.session).count;
  }
}

function markChatSeen() {
  const chat = (ui.session && ui.session.chat) || [];
  if (chat.length) ui.chatSeenId = chat[chat.length - 1].id;
  ui.chatNewCount = 0;
  ui.chatDividerId = "";
}

function restoreChatScroll() {
  const box = $("#chatMsgs");
  const s = ui.session;
  if (!box || !s || !ui.chatOpen) return;
  const chat = s.chat || [];
  const toBottom = () => { box.scrollTop = box.scrollHeight; };
  if (ui.chatJustOpened) {
    ui.chatJustOpened = false;
    const divider = $("#chatDivider");
    if (divider) {
      // land on the first unread, pill shows how many.
      // few unread = divider near the bottom, so the
      // scroll event must not instantly mark them read
      ui.chatSuppressScroll = true;
      box.scrollTop = Math.max(0, divider.offsetTop - 10);
      ui.chatNewCount = unreadChat(s).count;
    } else {
      toBottom();
      if (ui.chatInView) markChatSeen();
    }
  } else if (ui.chatAnchor) {
    const last = chat[chat.length - 1];
    const grew = chat.length > ui.chatAnchor.count;
    if (ui.chatAnchor.atBottom || (grew && last && last.pid === ui.myId)) {
      toBottom();
      ui.chatNewCount = 0;
      if (ui.chatInView || (last && last.pid === ui.myId)) markChatSeen();
    } else {
      // reading history: stay anchored on the same message
      // even if old ones fell off the 60-message cap
      const el = ui.chatAnchor.firstId
        ? box.querySelector(`[data-mid="${CSS.escape(ui.chatAnchor.firstId)}"]`) : null;
      if (el) box.scrollTop = el.offsetTop - ui.chatAnchor.firstOffset;
      if (grew) ui.chatNewCount = unreadChat(s).count;
    }
  } else {
    toBottom();
  }
  // scrolling to the bottom by hand reads everything:
  // pill and divider clear without a rebuild
  box.onpointerdown = box.onwheel = box.ontouchstart = () => { ui.chatSuppressScroll = false; };
  box.onscroll = () => {
    if (ui.chatSuppressScroll) return;
    if (box.scrollHeight - box.scrollTop - box.clientHeight < 90) {
      markChatSeen();
      document.querySelector(".chat-new-pill")?.remove();
      document.querySelector(".chat-divider")?.remove();
      updateChatFab();
    }
  };
}

let lastModalKey = "";
let modalReturn = null;
// remember the opener by its data attrs: the dom is rebuilt
// on open and close, so the node itself will not survive
function rememberModalOpener(el) {
  if (!el || !el.dataset || !el.dataset.act) return;
  const all = [...document.querySelectorAll("[data-act]")];
  modalReturn = {
    act: el.dataset.act, v: el.dataset.v || "",
    kind: el.dataset.kind || "", i: el.dataset.i || "",
    idx: all.indexOf(el),
  };
}
function restoreModalFocus() {
  if (!modalReturn) return;
  const r = modalReturn;
  modalReturn = null;
  const all = [...document.querySelectorAll("[data-act]")];
  const same = (x) => x && x.dataset.act === r.act && (x.dataset.v || "") === r.v
    && (x.dataset.kind || "") === r.kind && (x.dataset.i || "") === r.i && !x.disabled;
  const el = same(all[r.idx]) ? all[r.idx] : all.find(same);
  (el || $("#main"))?.focus({ preventScroll: true });
}
function afterRender() {
  const modalKey = ui.helpId ? "help:" + ui.helpId
    : ui.confirmLeave ? "leave"
    : ui.avatarTarget || ui.crop ? "avatar" : "";
  if (modalKey) {
    // first focus on open, and again if a rebuild (help
    // content landing) dropped focus out of the modal
    const modal = document.querySelector(".modal");
    if (modal && !modal.contains(document.activeElement)) {
      const btn = modal.querySelector("button:not(:disabled), input, select, textarea, a[href]");
      if (btn) btn.focus({ preventScroll: true });
    }
  } else if (lastModalKey) {
    restoreModalFocus();
  }
  lastModalKey = modalKey;
  syncClocks();
  wireChatFab();
  // one sticky action row only: the first row with a
  // primary button. leave/new-game rows stay in flow,
  // two sticky rows would stack on top of each other
  const rows = [...document.querySelectorAll(".wrap .btnrow, .wrap .solo-btnrow")];
  rows.forEach((r) => r.classList.remove("sticky-actions"));
  const primaryRow = rows.find((r) => r.querySelector(".btn:not(.ghost), .solo-btn:not(.solo-btn-ghost)"));
  if (primaryRow && (ui.session || ui.screen === "soloGame") &&
      !primaryRow.closest(".modal, .chat-card, .solo-result, .solo-overlay")) {
    primaryRow.classList.add("sticky-actions");
  }
  positionChatFab();
  setTimeout(positionChatFab, 320);
  document.body.classList.toggle("coach-on", chatCoachVisible());
  // join screen: keypad up straight away, once per visit
  if (ui.screen === "join" && !ui.session && !ui.joinFocused && !modalKey) {
    const code = $("#joinCode");
    if (code && document.activeElement !== code) {
      ui.joinFocused = true;
      code.focus({ preventScroll: true });
    }
  }
  if (ui.screen === "soloGame" && ui.soloId && solo) solo.mount(ui.soloId);
  else if (solo) solo.unmount();
  bindCrop();
  floatNewReactions();
  restoreChatScroll();
  updateChatFab();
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
  ui.online = navigator.onLine !== false;
  ui.chatOpen = true;
  ui.chatSeenId = "";
  ui.chatDividerId = "";
  ui.chatNewCount = 0;
  ui.chatAnchor = null;
  ui.chatRoomKey = "";
  ui.avatarTarget = null;
  ui.crop = null;
  ui.showChangeGame = false;
  reactionsPrimedFor = "";
  releaseWakeLock();
  render();
}

function onSyncStatus(ok) {
  const was = ui.online;
  // a failed write keeps the banner up even while reads
  // work, until retryPending lands it
  ui.online = !!ok && navigator.onLine !== false && !transport.syncFailed;
  if (ui.online && !was && ui.session) toast(L("backOnline"));
  else if (was !== ui.online) render();
  if (ok) retrySync();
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
    // old host cleared their presence on the way out, so
    // report the room now instead of at the next interval
    transport.heartbeat(state.players.length);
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
      publishRoom(ui.session);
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
    publishRoom(ui.session);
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
    const maxPlayers = ui.path === "partner" ? 2 : Number(ui.form.maxPlayers || 8);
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
    transport.bumpStat("rooms");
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
    // host applies the join and publishes back. a lost
    // join leaves this phone waiting forever, so resend
    // a few times while the seat is still not in the room
    // (the engine rejects a duplicate seat anyway)
    const sendJoin = (tries) => {
      sendRoomAction({ type: "join", playerId: player.id, player }).then((res) => {
        if (res && res.ok !== false) return;
        const stillOut = ui.session && ui.session.code === code && ui.myId === player.id
          && !ui.session.players.some((x) => x.id === player.id);
        if (stillOut && tries < 5) setTimeout(() => sendJoin(tries + 1), 4000);
      });
    };
    setTimeout(() => sendJoin(0), 60);
    toast(L("waitingHost"));
  }
  ui.busy = "";
  render();
}

// refresh, tab kill, browser restart: walk straight back in.
// a dead room or a lost identity lands home with a clear word,
// never a ghost seat and never someone else's seat
async function restoreSeat() {
  // a saved seat means a game may resume: warm content in
  // the background. guests still join without waiting on it
  try {
    if (localStorage.getItem("pd_one_session") || localStorage.getItem("pd_session")) ensureContent();
  } catch {}
  // both kinds can exist on phones saved by older versions.
  // the newest seat is the game they were actually playing,
  // so try that one first and fall back to the older save
  let one = null;
  try { one = JSON.parse(localStorage.getItem("pd_one_session") || "null"); } catch {}
  if (one && (!validOneSession(one.session, GAMES.map((g) => g.id)) ||
      Date.now() - num(one.savedAt) >= 6 * 60 * 60 * 1000)) {
    try { localStorage.removeItem("pd_one_session"); } catch {}
    one = null;
  }
  const seat = parseSavedSession(localStorage.getItem("pd_session"));
  const tries = [];
  if (one) tries.push({ kind: "one", at: num(one.savedAt) });
  if (seat) tries.push({ kind: "room", at: num(seat.savedAt) });
  tries.sort((a, b) => b.at - a.at);
  if (!tries.length) { render(); return; }

  const tryOne = () => {
    ui.session = sanitizeSessionNumbers(one.session);
    if (!ui.session.data || typeof ui.session.data !== "object") ui.session.data = {};
    ui.myId = ui.session.players[0].id;
    ui.isHost = true;
    ui.path = ui.session.path;
    ui.device = "one";
    ui.gameId = ui.session.gameId;
    ui.passKey = typeof one.passKey === "string" ? one.passKey : "";
    heartbeatNow();
    armBackGuard();
    requestWakeLock();
    render();
    toast(L("rejoin"));
  };
  // returns "ok", "dead" (seat cleared, older save may try)
  // or "keep" (network trouble, seat kept for a manual retry)
  const tryRoom = async () => {
    ui.restoring = true;
    ui.toast = L("restoring");
    render();
    const dropSeat = () => {
      try {
        localStorage.removeItem("pd_session");
        localStorage.removeItem("pd_host_" + seat.code);
        sessionStorage.removeItem("pd_identity_" + seat.code);
      } catch {}
    };
    try {
      if (IS_LIVE) await transport.auth();
      if (IS_LIVE && seat.uid && seat.uid !== transport.uid) {
        dropSeat();
        ui.restoring = false;
        toast(L("sessionExpired"));
        return "dead";
      }
      const { status, room } = await transport.fetchRoomStatus(seat.code);
      ui.restoring = false;
      if (!room) {
        // 404 is a dead room. anything else is probably the
        // network, so keep the seat and let them retry by hand
        if (status === 404) { dropSeat(); toast(L("sessionEnded")); return "dead"; }
        toast(L("syncError"));
        return "keep";
      }
      if (roomExpired(room)) { dropSeat(); toast(L("roomExpired")); return "dead"; }
      if (!room.players.some((x) => x.id === seat.playerId)) {
        dropSeat();
        toast(L("sessionEnded"));
        return "dead";
      }
      sitInRoom(room, seat.playerId);
      render();
      toast(L("rejoin"));
      return "ok";
    } catch (err) {
      ui.restoring = false;
      toast(L("syncError"));
      return "keep";
    }
  };

  for (const attempt of tries) {
    if (attempt.kind === "one") { tryOne(); return; }
    const outcome = await tryRoom();
    if (outcome !== "dead") { render(); return; }
  }
  render();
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
    retrySync();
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
  const key = [s.createdAt || "", s.gameId, s.round, s.phase, s.data.phase].join("-");
  if (key === lastRevealKey) return;
  lastRevealKey = key;
  if (s.phase === "results") cue("win");
  else if (s.data.phase === "choose" && s.gameId === "truthdare") cue("land");
  else if (s.data.phase === "roundEnd" || s.data.phase === "reveal") cue("reveal");
}

// a soft buzz when the turn lands on this phone.
// sound toggle governs it, same as blips
function maybeBuzzTurn() {
  const s = ui.session;
  if (!s || s.device !== "separate" || s.phase !== "play" || !ui.sound) return;
  const d = s.data || {};
  const mine = d.currentId === ui.myId || d.turnId === ui.myId || d.holderId === ui.myId;
  const key = [s.createdAt || "", s.round, d.phase, d.currentId || "", d.turnId || "", d.holderId || ""].join("-");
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
  if (rows.length < need) { ui.error = L("needPlayers", { n: fmt(need) }); render(); return; }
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
  heartbeatNow();
  cue("join"); buzz(50);
  render();
}

async function makeCardCanvas() {
  const s = ui.session;
  const allRows = computeAwards(s);
  // partner compat block eats the top, so a big partner
  // room shows the top 7 plus a count instead of 9px titles
  const compatShown = s.path === "partner" && s.compat.total;
  const rows = compatShown && allRows.length > 7 ? allRows.slice(0, 7) : allRows;
  const moreCount = allRows.length - rows.length;
  // never draw with fallback fonts if the real ones are
  // still loading, the poster would come out off-brand
  try {
    await Promise.all([
      document.fonts.load("190px Anton"),
      document.fonts.load("700 46px 'Hind Siliguri'"),
      document.fonts.load("800 54px 'Hind Siliguri'"),
    ]);
  } catch {}
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  // shrink a line until it fits its lane, ellipsis only
  // as a last resort so wide names never hit the score
  const fitText = (text, weight, size, maxWidth) => {
    let px = size;
    ctx.font = weight + " " + px + "px 'Hind Siliguri', system-ui, sans-serif";
    while (px > 12 && ctx.measureText(text).width > maxWidth) {
      px -= 2;
      ctx.font = weight + " " + px + "px 'Hind Siliguri', system-ui, sans-serif";
    }
    let out = text;
    while (out.length > 1 && ctx.measureText(out).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out === text ? out : out.trimEnd() + "…";
  };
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
  ctx.fillStyle = "#c9d2ff";
  ctx.fillText(fitText(pickText(ui.lang, gameById(s.gameId).name) + " · " + L("recap"), 700, 46, 944), 68, 498);
  let y = 600;
  if (compatShown) {
    ctx.font = "150px Anton, 'Archivo Black', Arial, sans-serif";
    ctx.fillStyle = "#ffc531";
    ctx.fillText(compatibility(s.compat.matches, s.compat.total) + "%", 64, y + 90);
    ctx.fillStyle = "#fff7e8";
    ctx.fillText(fitText(L("compatibility"), 700, 42, 944), 68, y + 132);
    y += 230;
  }
  const step = Math.min(118, Math.floor((1180 - y) / Math.max(1, rows.length + (moreCount ? 1 : 0))));
  for (const [i, row] of rows.entries()) {
    const tiedTop = pointsMatter(s) && rows.length && row.score === rows[0].score;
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
    // score first so name and title know their lane.
    // baselines sit inside the winner band, title included
    const scoreText = pointsMatter(s) ? String(row.score) : "";
    ctx.font = "800 " + Math.min(58, Math.floor(step * 0.55)) + "px 'Hind Siliguri', system-ui, sans-serif";
    const scoreStart = 1004 - ctx.measureText(scoreText).width;
    const lane = Math.max(120, scoreStart - 24 - (tx + tile + 24));
    ctx.fillStyle = tiedTop ? "#101e6e" : "#fff7e8";
    ctx.fillText(fitText(pointsMatter(s) ? `${i + 1}  ${row.name}` : row.name, 800, Math.min(50, Math.floor(step * 0.46)), lane),
      tx + tile + 24, y - step * 0.22);
    ctx.fillStyle = tiedTop ? "#45509e" : "#ffc531";
    ctx.fillText(fitText(L(row.titleKey), 700, Math.min(32, Math.floor(step * 0.3)), lane),
      tx + tile + 24, y + step * 0.1);
    ctx.font = "800 " + Math.min(58, Math.floor(step * 0.55)) + "px 'Hind Siliguri', system-ui, sans-serif";
    ctx.fillStyle = tiedTop ? "#101e6e" : "#fff7e8";
    ctx.textAlign = "right";
    ctx.fillText(scoreText, 1004, y - step * 0.1);
    ctx.textAlign = "left";
    y += step;
  }
  if (moreCount) {
    ctx.fillStyle = "#c9d2ff";
    ctx.fillText(fitText("+" + moreCount + (ui.lang === "bn" ? " আরো খেলোয়াড়" : " more players"), 700,
      Math.min(32, Math.floor(step * 0.3)), 944), 68, y - step * 0.1);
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
    rows, showScore: pointsMatter(s),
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
        transport.bumpStat("shares");
        cue("win");
        return;
      }
    }
    if (navigator.share) {
      await navigator.share({ text });
      transport.bumpStat("shares");
      cue("win");
      return;
    }
    throw new Error("no share");
  } catch (err) {
    if (err && err.name === "AbortError") return;
    try {
      await navigator.clipboard.writeText(text);
      transport.bumpStat("shares");
      toast(L("shareCopied"));
    } catch {
      toast(text.split("\n")[0]);
    }
  }
}

// ---- async couples: daily question, no same-time room ----
// answers live in a private doc only the owner can read.
// the public pair doc only says who locked, plus a hash
// of the locked answer. when both are done, each phone
// publishes its own reveal and the hash proves it was not
// changed after seeing the partner's. if live rules are
// not pasted yet, everything falls back to a labelled
// demo pair on this phone only
let PAIR_POOL = [];
function buildPairPool() {
  if (!CONTENT || PAIR_POOL.length) return;
  const seen = new Set();
  const pool = [];
  const add = (list) => {
    for (const item of list || []) {
      if (item && item.en && !seen.has(item.en)) { seen.add(item.en); pool.push(item); }
    }
  };
  add(CONTENT.knowMe);
  add(CONTENT.deepTalkDecks.light);
  add(CONTENT.knowMeDecks.dating);
  add(CONTENT.deepTalkDecks.us);
  add(CONTENT.knowMeDecks.longterm);
  add(CONTENT.deepTalkDecks.deep);
  PAIR_POOL = pool;
}

function pairQuestion(doc) {
  if (!doc) return null;
  if (!PAIR_POOL.length) { ensureContent(); return null; }
  return PAIR_POOL[doc.qid % PAIR_POOL.length] || PAIR_POOL[0];
}
function pairTransport() {
  return ui.pair && ui.pair.demo ? demoTransport : transport;
}
function savePairLocal() {
  try {
    if (ui.pair) localStorage.setItem("pd_pair", JSON.stringify(ui.pair));
    else localStorage.removeItem("pd_pair");
  } catch {}
}
function loadPairLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem("pd_pair") || "null");
    if (saved && /^\d{6}$/.test(saved.code || "") && (saved.side === "a" || saved.side === "b")) {
      ui.pair = { code: saved.code, side: saved.side, name: cleanName(saved.name), demo: !!saved.demo };
    }
  } catch {}
}
loadPairLocal();

function pairSides(doc) {
  const mine = ui.pair && ui.pair.side === "b" ? "b" : "a";
  const theirs = mine === "a" ? "b" : "a";
  return {
    mine, theirs,
    myName: doc ? doc[mine + "Name"] : "",
    theirName: doc ? doc[theirs + "Name"] : "",
    myDone: doc ? doc[mine + "Done"] : false,
    theirDone: doc ? doc[theirs + "Done"] : false,
    myReveal: doc ? cleanReveal(doc[mine + "Reveal"]) : null,
    theirReveal: doc ? cleanReveal(doc[theirs + "Reveal"]) : null,
    theirHash: doc ? doc[theirs + "Hash"] : "",
  };
}

function pairStatus(doc) {
  if (!ui.pair) return "none";
  if (ui.pairEnded) return "ended";
  if (!doc) return "loading";
  if (!doc.bUid) return "waitingJoin";
  const s = pairSides(doc);
  if (s.myReveal && s.theirReveal) return "revealed";
  if (s.myDone && s.theirDone) return "revealPending";
  if (s.myDone) return "waitingPartner";
  if (s.theirDone) return "partnerDone";
  return "needsAnswer";
}

function pairAnswerKey() {
  return "pd_pair_answer_" + ui.pair.code + "_" + ui.pair.side;
}
function loadPairAnswer(day) {
  try {
    const saved = JSON.parse(localStorage.getItem(pairAnswerKey()) || "null");
    if (saved && saved.day === day && saved.answer) return saved;
  } catch {}
  return null;
}

let pairRefreshing = false;
let pairRevealCued = "";
async function refreshPair() {
  if (!ui.pair || pairRefreshing) return;
  pairRefreshing = true;
  try {
    const got = await pairTransport().pairGet(ui.pair.code);
    if (!got.ok || !got.doc) {
      // gone or expired: the rules hide expired pairs too,
      // so both read the same here
      if (got.status === 404 || got.status === 403) ui.pairEnded = true;
      return;
    }
    let doc = cleanPairDoc(got.doc);
    if (!doc) { ui.pairEnded = true; return; }
    if (doc.expiresAt && doc.expiresAt < Date.now()) { ui.pairEnded = true; ui.pairDoc = doc; return; }
    ui.pairEnded = false;
    const today = dayKey();
    const s = pairSides(doc);
    const pendingReveal = s.myDone && s.theirDone && !(s.myReveal && s.theirReveal);
    // a new day opens a fresh question, but never wipes a
    // reveal that both already earned
    if (doc.day < today && !pendingReveal) {
      const fields = {
        day: today, qid: pairQuestionIndex(today, PAIR_POOL.length),
        aDone: false, bDone: false, aHash: "", bHash: "",
        aReveal: "", bReveal: "", updatedAt: Date.now(),
        expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
      };
      const res = await pairTransport().pairUpdate(ui.pair.code, fields);
      if (res.ok) doc = { ...doc, ...fields };
    }
    ui.pairDoc = doc;
    // both done: publish my own reveal. the second phone
    // to publish also settles the streak for the day
    const now = pairSides(doc);
    if (now.myDone && now.theirDone && !now.myReveal) {
      let mine = loadPairAnswer(doc.day);
      if (!mine) {
        const priv = await pairTransport().pairPrivateGet(ui.pair.code, ui.pair.side);
        if (priv.ok && priv.doc && priv.doc.answerJson) {
          try {
            const parsed = JSON.parse(priv.doc.answerJson);
            if (parsed.day === doc.day && parsed.answer) mine = parsed;
          } catch {}
        }
      }
      if (mine) {
        const fields = {
          [now.mine + "Reveal"]: JSON.stringify({
            answer: mine.answer, guess: mine.guess || "", salt: mine.salt || "",
          }),
          updatedAt: Date.now(),
          expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
        };
        if (now.theirReveal && doc.lastDay !== doc.day) {
          fields.streak = pairStreakNext(doc.streak, doc.lastDay, doc.day);
          fields.lastDay = doc.day;
        }
        const res = await pairTransport().pairUpdate(ui.pair.code, fields);
        if (res.ok) {
          ui.pairDoc = { ...doc, ...fields };
          doc = ui.pairDoc;
        }
      }
    }
    // both revealed but the streak was never settled
    // (both phones published at the same moment): settle now
    const settled = pairSides(doc);
    if (settled.myReveal && settled.theirReveal && doc.lastDay !== doc.day) {
      const fields = {
        streak: pairStreakNext(doc.streak, doc.lastDay, doc.day),
        lastDay: doc.day, updatedAt: Date.now(),
        expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
      };
      const res = await pairTransport().pairUpdate(ui.pair.code, fields);
      if (res.ok) { ui.pairDoc = { ...doc, ...fields }; doc = ui.pairDoc; }
    }
    // check the partner reveal against its lock hash
    const after = pairSides(doc);
    if (after.theirReveal && after.theirHash) {
      ui.pairVerified = await verifyReveal(doc.day, after.theirReveal, after.theirHash);
    } else ui.pairVerified = null;
    const status = pairStatus(doc);
    const cueKey = ui.pair.code + "-" + doc.day;
    if (status === "revealed" && pairRevealCued !== cueKey) {
      pairRevealCued = cueKey;
      if (ui.screen === "pair") { cue("reveal"); buzz([50, 40, 80]); }
    }
  } catch {} finally {
    pairRefreshing = false;
    if (!ui.session && (ui.screen === "pair" || ui.screen === "home" || ui.screen === "shelf")) render();
  }
}

function freshPairDoc(name, uid) {
  const today = dayKey();
  return {
    aUid: uid, bUid: "", aName: name, bName: "",
    day: today, qid: pairQuestionIndex(today, PAIR_POOL.length),
    aDone: false, bDone: false, aHash: "", bHash: "",
    aReveal: "", bReveal: "", streak: 0, lastDay: "",
    createdAt: Date.now(), updatedAt: Date.now(),
    expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
  };
}

async function createPair() {
  const name = cleanName($("#pairName")?.value || ui.form.pairName || "");
  if (!name) { ui.pairError = L("nameFirst"); render(); return; }
  ui.pairBusy = "create"; ui.pairError = ""; render();
  const uid = IS_LIVE ? await transport.myUid() : "";
  if (IS_LIVE && uid) {
    for (let i = 0; i < 5; i++) {
      const code = makeRoomCode();
      const res = await transport.pairCreate(code, freshPairDoc(name, uid));
      if (res.ok) {
        ui.pair = { code, side: "a", name, demo: false };
        ui.pairEnded = false; savePairLocal();
        ui.pairBusy = ""; cue("join"); await refreshPair(); render();
        return;
      }
      // 403 means the new rules are not pasted yet, not a
      // collision. fall through to the labelled demo pair
      if (res.status === 403 || res.status === 0) break;
    }
  }
  for (let i = 0; i < 5; i++) {
    const code = makeRoomCode();
    const res = await demoTransport.pairCreate(code, freshPairDoc(name, "demo-a"));
    if (res.ok) {
      ui.pair = { code, side: "a", name, demo: true };
      ui.pairEnded = false; savePairLocal();
      ui.pairBusy = ""; await refreshPair(); render();
      return;
    }
  }
  ui.pairBusy = ""; ui.pairError = L("syncError"); render();
}

async function joinPair() {
  const name = cleanName($("#pairName")?.value || ui.form.pairName || "");
  const code = String($("#pairCodeInput")?.value || ui.form.pairCodeInput || "").replace(/\D/g, "");
  if (!name) { ui.pairError = L("nameFirst"); render(); return; }
  if (!isValidCode(code)) { ui.pairError = L("pairWrongCode"); render(); return; }
  if (joinAttemptsBlocked()) { ui.pairError = L("tooManyTries"); render(); return; }
  ui.pairBusy = "join"; ui.pairError = ""; render();
  const uid = IS_LIVE ? await transport.myUid() : "";
  let got = IS_LIVE && uid ? await transport.pairGet(code) : { ok: false, status: 0 };
  let demo = false;
  if (!got.ok) {
    const local = await demoTransport.pairGet(code);
    if (local.ok) { got = local; demo = true; }
  }
  const doc = got.ok ? cleanPairDoc(got.doc) : null;
  if (!doc) {
    noteJoinTry();
    ui.pairBusy = "";
    ui.pairError = got.status === 403 ? L("pairDemoWhy") : L("pairWrongCode");
    render();
    return;
  }
  if (doc.expiresAt && doc.expiresAt < Date.now()) {
    ui.pairBusy = ""; ui.pairError = L("pairExpired"); render();
    return;
  }
  const myUid = demo ? "demo-b" : uid;
  if (doc.aUid === myUid || doc.bUid === myUid) {
    ui.pairBusy = ""; ui.pairError = L("pairOwnCode"); render();
    return;
  }
  if (doc.bUid) {
    ui.pairBusy = ""; ui.pairError = L("pairFull"); render();
    return;
  }
  const fields = {
    bUid: myUid, bName: name, updatedAt: Date.now(),
    expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
  };
  const res = demo
    ? await demoTransport.pairUpdate(code, fields)
    : await transport.pairUpdate(code, fields);
  if (!res.ok) {
    ui.pairBusy = "";
    ui.pairError = res.status === 403 ? L("pairDemoWhy") : L("pairFull");
    render();
    return;
  }
  ui.pair = { code, side: "b", name, demo };
  ui.pairEnded = false; savePairLocal();
  ui.pairBusy = ""; cue("join"); buzz(50);
  await refreshPair(); render();
}

async function lockPairAnswer() {
  const doc = ui.pairDoc;
  if (!doc || !ui.pair) return;
  if (doc.day !== dayKey()) {
    // midnight crossed while this screen sat open: open
    // today's question instead of locking yesterday's
    await refreshPair();
    ui.pairError = L("pairNextDay");
    render();
    return;
  }
  const answer = cleanPairText($("#pairAnswer")?.value || ui.form.pairAnswer || "");
  const guess = cleanPairText($("#pairGuess")?.value || ui.form.pairGuess || "");
  if (!answer) { ui.pairError = L("pairAnswerFirst"); render(); return; }
  ui.pairBusy = "lock"; ui.pairError = ""; render();
  const salt = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const hash = await pairCommitment(doc.day, answer, guess, salt);
  const mine = { day: doc.day, answer, guess, salt, hash };
  try { localStorage.setItem(pairAnswerKey(), JSON.stringify(mine)); } catch {}
  // private copy first, then the public lock flag. if the
  // flag landed first and this phone died, the answer
  // would be locked with nothing behind it
  const priv = await pairTransport().pairPrivatePut(ui.pair.code, ui.pair.side, JSON.stringify(mine));
  if (!priv || !priv.ok) {
    ui.pairBusy = ""; ui.pairError = L("syncError"); render(); return;
  }
  const side = ui.pair.side;
  const res = await pairTransport().pairUpdate(ui.pair.code, {
    [side + "Done"]: true, [side + "Hash"]: hash,
    updatedAt: Date.now(),
    expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
  });
  ui.pairBusy = "";
  if (!res.ok) { ui.pairError = L("syncError"); render(); return; }
  ui.form.pairAnswer = ""; ui.form.pairGuess = "";
  cue("correct"); buzz(40);
  await refreshPair(); render();
}

async function leavePair() {
  if (!ui.pair) return;
  const code = ui.pair.code;
  const side = ui.pair.side;
  try { await pairTransport().pairPrivateDelete(code, side); } catch {}
  try { await pairTransport().pairDelete(code); } catch {}
  try { localStorage.removeItem(pairAnswerKey()); } catch {}
  ui.pair = null; ui.pairDoc = null; ui.pairEnded = false;
  ui.pairConfirmLeave = false; savePairLocal();
  render();
}

function pairBadgeText() {
  const status = pairStatus(ui.pairDoc);
  if (status === "partnerDone") return L("pairBadgeWaiting");
  if (status === "revealPending" || status === "revealed") return L("pairBadgeReveal");
  if (status === "needsAnswer") return L("pairBadgeAnswer");
  return "";
}

function pairCard() {
  const badge = ui.pair ? pairBadgeText() : "";
  const streak = ui.pairDoc && ui.pairDoc.streak
    ? `<span class="tag solid">${esc(L("pairStreak", { n: fmt(ui.pairDoc.streak) }))}</span>` : "";
  return `<div class="card pair-card">
    <div class="pair-card-head"><h3>${esc(L("pairTitle"))}</h3>${helpBtn("pair")}</div>
    <p>${esc(L("pairSub"))}</p>
    <div class="meta">
      ${badge ? `<span class="tag coral"><span class="dot-badge"></span>${esc(badge)}</span>` : ""}
      ${streak}
      ${ui.pair && ui.pair.demo ? `<span class="tag">${esc(L("demoSync"))}</span>` : ""}
    </div>
    <div class="btnrow">
      <button class="btn marigold" data-act="goPair">${esc(ui.pair ? L("pairToday") : L("pairCreate"))} →</button>
    </div>
  </div>`;
}

function renderPair() {
  const doc = ui.pairDoc;
  const status = pairStatus(doc);
  let inner = `<button class="pill" data-act="home">← ${esc(L("back"))}</button>
    <h2 class="section">${esc(L("pairTitle"))} ${helpBtn("pair")}</h2>
    <p class="path-sub">${esc(L("pairSub"))}</p>`;
  if (ui.pairError) inner += `<p class="error-box">${esc(ui.pairError)}</p>`;
  if (status === "loading") {
    inner += `<div class="card center"><p>${esc(L("waitingOthers"))}</p>
      <div class="btnrow"><button class="btn paper" data-act="pairRefresh">${esc(L("pairRefresh"))}</button></div></div>`;
    return shell(inner);
  }
  if (!ui.pair || status === "ended") {
    if (status === "ended") inner += `<div class="card center"><p>${esc(L("pairLeft"))}</p></div>`;
    inner += `<div class="card">
      <div class="field"><label>${esc(L("yourName"))}</label>
        <input class="input" id="pairName" maxlength="18" aria-label="${esc(L("yourName"))}" value="${esc(ui.form.pairName || (ui.pair ? ui.pair.name : ""))}"
          placeholder="${esc(L("yourName"))}" autocomplete="off"></div>
      <button class="btn block" data-act="pairCreate" ${ui.pairBusy ? "disabled" : ""}>${esc(L("pairCreate"))}</button>
      <div class="field"><label>${esc(L("pairCodeLabel"))}</label>
        <input class="input code-input" id="pairCodeInput" aria-label="${esc(L("pairCodeLabel"))}" inputmode="numeric" maxlength="7"
          value="${esc(ui.form.pairCodeInput || "")}" placeholder="123 456" autocomplete="off"></div>
      <button class="btn block marigold" data-act="pairJoin" ${ui.pairBusy ? "disabled" : ""}>${esc(L("pairJoin"))}</button>
      <p class="muted">${esc(L("pairPrivacy"))}</p>
    </div>`;
    return shell(inner);
  }
  const s = pairSides(doc);
  const question = pairQuestion(doc);
  inner += `<div class="card pair-main">
    <div class="pair-head">
      <span class="badge">${esc(L("pairCodeLabel"))} ${esc(formatCode(ui.pair.code))}</span>
      ${doc.streak ? `<span class="badge live">${esc(L("pairStreak", { n: fmt(doc.streak) }))}</span>` : ""}
      ${ui.pair.demo ? `<span class="badge">${esc(L("demoSync"))}</span>` : syncBadge()}
    </div>`;
  if (ui.pair.demo) inner += `<p class="pair-demo-note">${esc(L("pairDemo"))}<br><small>${esc(L("pairDemoWhy"))}</small></p>`;
  if (status === "waitingJoin") {
    inner += `<div class="center">
      <button class="code-copy" data-act="pairCopy" aria-label="${esc(L("copyCode"))}">
        <span class="code-big">${esc(formatCode(ui.pair.code))}</span>
        <span class="code-copy-hint">${esc(L("copyCode"))}</span>
      </button>
      <p class="muted">${esc(L("pairShare"))}</p>
      <p>${esc(L("pairWaitingJoin"))}</p>
      ${ui.pair.demo ? `<div class="field"><label>${esc(L("yourName"))}</label>
          <input class="input" id="pairDemoName" maxlength="18" value="${esc(ui.form.pairDemoName || "")}"
            placeholder="${esc(L("yourName"))}" autocomplete="off"></div>
        <button class="btn block marigold" data-act="pairDemoJoin">${esc(L("pairDemoJoin"))}</button>` : ""}
    </div>`;
  } else {
    inner += `<p class="muted center" style="margin-bottom:2px">${esc(s.myName || ui.pair.name)} 💞 ${esc(s.theirName || "…")}</p>
      <p class="muted center">${esc(L("pairToday"))} · ${esc(doc.day)}</p>
      <div class="prompt pair-question">${X(question)}</div>`;
    if (status === "needsAnswer" || status === "partnerDone") {
      if (status === "partnerDone") {
        inner += `<p class="center"><span class="tag coral">${esc(L("pairPartnerDone", { name: s.theirName }))}</span></p>`;
      }
      inner += `<div class="field"><label>${esc(L("pairYourAnswer"))}</label>
          <textarea class="input" id="pairAnswer" rows="3" maxlength="240"
            placeholder="${esc(L("typeHere"))}">${esc(ui.form.pairAnswer || "")}</textarea></div>
        <div class="field"><label>${esc(L("pairGuess"))}</label>
          <input class="input" id="pairGuess" maxlength="240" value="${esc(ui.form.pairGuess || "")}"
            placeholder="${esc(L("pairGuessHint"))}" autocomplete="off">
          <p class="muted">${esc(L("pairGuessHint"))}</p></div>
        <button class="btn block" data-act="pairLock" ${ui.pairBusy ? "disabled" : ""}>${esc(L("pairLock"))}</button>
        <p class="muted">${esc(L("pairPrivacy"))}</p>`;
    } else if (status === "waitingPartner") {
      const mine = loadPairAnswer(doc.day);
      inner += `<div class="center">
        <p><span class="tag solid">✓ ${esc(L("pairLocked"))}</span></p>
        ${mine ? `<p class="muted">${esc(L("pairYourAnswer"))}: <b>${esc(mine.answer)}</b></p>` : ""}
        <p>${esc(L("pairWaitingPartner", { name: s.theirName }))}</p>
      </div>`;
    } else if (status === "revealPending") {
      inner += `<p class="center">${esc(L("pairWaitingReveal", { name: s.theirName }))}</p>`;
    } else if (status === "revealed") {
      const mine = s.myReveal;
      const theirs = s.theirReveal;
      const myGuessRight = mine.guess && guessMatches(mine.guess, [theirs.answer]);
      const theirGuessRight = theirs.guess && guessMatches(theirs.guess, [mine.answer]);
      const card = (name, reveal, guessRight, extra) => `<div class="pair-reveal-card">
          <h4>${esc(name)}</h4>
          <p class="pair-answer">${esc(reveal.answer)}</p>
          ${reveal.guess ? `<p class="muted">${esc(L("pairGuess"))}: ${esc(reveal.guess)}
            <span class="tag ${guessRight ? "solid" : ""}">${esc(L(guessRight ? "pairGuessRight" : "pairGuessWrong"))}</span></p>` : ""}
          ${extra || ""}
        </div>`;
      inner += `<h3 class="center">${esc(L("pairRevealTitle"))}</h3>
        <div class="pair-reveal">
          ${card(s.myName || L("pairYou"), mine, myGuessRight)}
          ${card(s.theirName, theirs, theirGuessRight,
            ui.pairVerified === true ? `<p class="muted"><small>${esc(L("pairVerified"))}</small></p>`
            : ui.pairVerified === false ? `<p class="error-box">${esc(L("pairMismatch"))}</p>` : "")}
        </div>
        <p class="center muted">${esc(L("pairTomorrow"))}</p>`;
    }
  }
  inner += `<div class="btnrow">
      <button class="btn paper" data-act="pairRefresh">${esc(L("pairRefresh"))}</button>
      ${ui.pair.demo && doc.bUid ? `<button class="btn paper" data-act="pairSwitchSide">${esc(L("pairSwitchSide"))}</button>` : ""}
      <button class="btn ghost" data-act="pairLeave">${esc(L("pairLeave"))}</button>
    </div>
    ${ui.pairConfirmLeave ? `<p class="error-box">${esc(L("pairLeaveConfirm"))}</p>
      <div class="btnrow">
        <button class="btn marigold" data-act="pairLeaveNo">${esc(L("stay"))}</button>
        <button class="btn ghost" data-act="pairLeaveYes">${esc(L("pairLeave"))}</button>
      </div>` : ""}
  </div>`;
  return shell(inner);
}

// ---- custom pack share-by-code ----
// packs/{code} holds the prompts only, no names. anyone
// with the code can read it for 30 days, like a room code
async function sharePack() {
  const s = ui.session;
  if (!s) return;
  const prompts = $("#customPrompts")?.value ?? ui.form.config?.customPrompts ?? "";
  const words = $("#customWords")?.value ?? ui.form.config?.customWords ?? "";
  // keep what was typed in the box after the share re-render
  ui.form.config = ui.form.config || {};
  ui.form.config.customPrompts = prompts;
  ui.form.config.customWords = words;
  let items = String(prompts).split("\n").map((x) => x.trim()).filter(Boolean);
  if (!items.length && s.gameId === "faking") items = parseCustomWords(words);
  const pack = cleanPack({ gameId: s.gameId, title: "", items });
  if (!pack) { toast(L("packEmpty")); return; }
  const now = Date.now();
  const doc = {
    packJson: JSON.stringify(pack), gameId: pack.gameId,
    ownerUid: "", createdAt: now, expiresAt: now + 30 * 24 * 60 * 60 * 1000,
  };
  const uid = IS_LIVE ? await transport.myUid() : "";
  if (IS_LIVE && uid) {
    doc.ownerUid = uid;
    for (let i = 0; i < 5; i++) {
      const code = makeRoomCode();
      const res = await transport.packCreate(code, doc);
      if (res.ok) {
        ui.packCode = code; ui.packDemo = false;
        cue("join"); render();
        return;
      }
      if (res.status === 403 || res.status === 0) break;
    }
  }
  doc.ownerUid = "demo";
  for (let i = 0; i < 5; i++) {
    const code = makeRoomCode();
    const res = await demoTransport.packCreate(code, doc);
    if (res.ok) {
      ui.packCode = code; ui.packDemo = true;
      render();
      return;
    }
  }
  toast(L("syncError"));
}

async function fetchPack(code) {
  if (IS_LIVE) {
    const got = await transport.packGet(code);
    if (got.ok && got.doc) {
      const pack = cleanPack(got.doc.packJson);
      if (pack && pack.gameId === got.doc.gameId
        && num(got.doc.expiresAt) > Date.now()) return { pack, demo: false };
      return null;
    }
  }
  const local = await demoTransport.packGet(code);
  if (local.ok && local.doc) {
    const pack = cleanPack(local.doc.packJson);
    if (pack && num(local.doc.expiresAt) > Date.now()) return { pack, demo: true };
  }
  return null;
}

function applyPackToConfig(pack) {
  ui.form.config = ui.form.config || {};
  ui.form.config.customPrompts = pack.items.join("\n");
  ui.form.config.useCustom = "yes";
  if (pack.gameId === "faking") {
    ui.form.config.customWords = pack.items.join(", ").slice(0, 500);
    ui.form.config.pack = "custom";
  }
  saveGameConfig();
}

async function loadPack(code, fromConfig) {
  const clean = String(code || "").replace(/\D/g, "");
  if (!isValidCode(clean)) { toast(L("packWrong")); return; }
  if (joinAttemptsBlocked()) { toast(L("tooManyTries")); return; }
  const found = await fetchPack(clean);
  if (!found) { noteJoinTry(); toast(L("packWrong")); return; }
  const game = gameById(found.pack.gameId);
  const gameName = game ? pickText(ui.lang, game.name) : found.pack.gameId;
  if (fromConfig && ui.session) {
    if (found.pack.gameId !== ui.session.gameId) {
      toast(L("packWrongGame", { game: gameName }));
      return;
    }
    applyPackToConfig(found.pack);
    ui.form.packNote = found.demo
      ? L("packLoadedDemo", { n: fmt(found.pack.items.length) })
      : L("packLoaded", { n: fmt(found.pack.items.length), game: gameName });
    cue("correct"); render();
    return;
  }
  try { localStorage.setItem("pd_pending_pack", JSON.stringify(found.pack)); } catch {}
  if (game && game.paths.length === 1) ui.homePath = game.paths[0];
  toast(L("packSavedPending", { game: gameName }));
  render();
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
    if (ui.sound) unlockAudio();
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
  goJoin() { ui.screen = "join"; ui.error = ""; ui.joinFocused = false; render(); },
  maxStep(el) {
    const game = gameById(ui.gameId);
    if (!game) return;
    const cur = Number(ui.form.maxPlayers) || Math.min(8, game.max);
    ui.form.maxPlayers = Math.max(game.min, Math.min(game.max, cur + Number(el.dataset.v)));
    render();
  },
  maxPick(el) {
    const game = gameById(ui.gameId);
    if (!game) return;
    ui.form.maxPlayers = Math.max(game.min, Math.min(game.max, Number(el.dataset.v) || game.min));
    render();
  },
  chatCoachOk() {
    try { localStorage.setItem("pd_chat_coach_seen", "1"); } catch {}
    render();
  },
  retryConn() {
    ui.online = navigator.onLine !== false;
    if (ui.online) { retrySync(); loadStats(); render(); }
    else toast(L("offlineNote"));
  },
  retryStats() { ui.statsError = false; loadStats(); render(); },
  retryError() {
    // validation errors: take them to the field. service
    // errors: run the same action again
    const focus = (sel) => { const el = $(sel); if (el) { el.focus(); el.select && el.select(); } };
    if (ui.error === L("nameFirst")) {
      focus(ui.screen === "join" ? "#joinName" : ui.screen === "create" ? "#createName" : "[data-name-input]");
      return;
    }
    if (ui.error === L("wrongCode") || ui.error === L("tooManyTries")) { focus("#joinCode"); return; }
    if (ui.screen === "oneSetup") {
      const empty = [...document.querySelectorAll("[data-name-input]")].find((el) => !el.value.trim());
      if (empty) { empty.focus(); return; }
      startOne(); return;
    }
    if (ui.screen === "join") { joinRoom(); return; }
    if (ui.screen === "create") { createRoom(); return; }
    if (ui.session && ui.session.phase === "config") {
      ui.advOpen = true;
      render();
      focus($("#customWords") ? "#customWords" : "#customPrompts");
      return;
    }
    ui.error = "";
    render();
  },
  goPair() {
    ensureContent();
    ui.screen = "pair"; ui.pairError = "";
    render(); refreshPair();
  },
  pairCreate() { createPair(); },
  pairJoin() { joinPair(); },
  pairLock() { lockPairAnswer(); },
  pairRefresh() { refreshPair(); },
  pairLeave() { ui.pairConfirmLeave = true; render(); },
  pairLeaveNo() { ui.pairConfirmLeave = false; render(); },
  pairLeaveYes() { leavePair(); },
  async pairDemoJoin() {
    if (!ui.pair || !ui.pair.demo) return;
    const name = cleanName($("#pairDemoName")?.value || ui.form.pairDemoName || "");
    if (!name) { ui.pairError = L("nameFirst"); render(); return; }
    const res = await demoTransport.pairUpdate(ui.pair.code, {
      bUid: "demo-b", bName: name, updatedAt: Date.now(),
      expiresAt: Date.now() + 90 * 24 * 60 * 60 * 1000,
    });
    if (res.ok) { ui.pair.side = "b"; ui.pair.name = name; savePairLocal(); }
    await refreshPair(); render();
  },
  pairSwitchSide() {
    if (!ui.pair || !ui.pair.demo) return;
    ui.pair.side = ui.pair.side === "a" ? "b" : "a";
    savePairLocal(); render(); refreshPair();
  },
  async pairCopy() {
    if (!ui.pair) return;
    try {
      await navigator.clipboard.writeText(ui.pair.code);
      toast(L("codeCopied"));    } catch { toast(formatCode(ui.pair.code)); }
  },
  packShare() { sharePack(); },
  packLoadConfig() { loadPack($("#packCodeConfig")?.value || ui.form.packCodeConfig, true); },
  async packCopy() {
    if (!ui.packCode) return;
    try {
      await navigator.clipboard.writeText(ui.packCode);
      toast(L("codeCopied"));    } catch { toast(formatCode(ui.packCode)); }
  },
  goSolo() { ui.screen = "solo"; ui.soloId = ""; ensureSolo(); render(); },
  dismissDailyFunnel() {
    try { localStorage.setItem("pd_daily_funnel_dismiss", dailyStatus().date); } catch {}
    render();
  },
  async goSoloFromResults() {
    // leaving the finished room for solo, same cleanup as leave
    await ACTIONS.leaveYes();
    ui.screen = "solo";
    ui.soloId = "";
    ensureSolo();
    render();
  },
  quickGame(el) {
    // home pick: default one-phone setup, content loads now
    ui.path = ui.homePath || "friends";
    ui.device = "one";
    ACTIONS.game(el);
  },
  game(el) {
    ensureContent();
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
    rememberModalOpener(el);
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
  leave(el) {
    const session = ui.session;
    const midGame = session && (session.phase === "play" || session.phase === "config" ||
      (ui.isHost && session.players.length > 1 && session.phase === "lobby"));
    if (midGame && !ui.confirmLeave) {
      rememberModalOpener(el);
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
  async shareCode() {
    const code = ui.session && ui.session.device === "separate" && ui.session.code;
    if (!code) return;
    const text = L("shareCodeText", { code: formatCode(code) });
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        toast(L("codeCopied"));
      }
      transport.bumpStat("shares");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(text);
        transport.bumpStat("shares");
        toast(L("codeCopied"));
      } catch { toast(formatCode(code)); }
    }
  },
  async copyCode() {
    const code = ui.session && ui.session.code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      transport.bumpStat("shares");
      toast(L("codeCopied"));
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
    const numeric = ["rounds", "answerSecs", "discussSecs", "foreheadSecs", "passLimit", "maxPlayers", "impostors", "justTarget", "mindSecs"];
    ui.form.config[el.dataset.name] = numeric.includes(el.dataset.name)
      ? Number(el.dataset.v) : el.dataset.v;
    // tapping nye makes it the user's own choice, saved as-is
    if (el.dataset.name === "nye") ui.form.nyeAuto = false;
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
  async applyConfig() {
    if (!contentReady()) {
      toast(L("loading"));
      await ensureContent();
      if (!contentReady()) { toast(L("syncError")); return; }
    }
    const cfg = { ...(ui.form.config || {}) };
    cfg.rounds = cfg.rounds || 3;
    if ($("#customWords")) cfg.customWords = $("#customWords").value;
    else if (ui.form.customWords) cfg.customWords = ui.form.customWords;
    if ($("#customPrompts")) cfg.customPrompts = $("#customPrompts").value;
    ui.form.config = { ...cfg };
    saveGameConfig();
    if (cfg.pack === "custom" && !parseCustomWords(cfg.customWords).length) {
      ui.error = L("customWordsError");
      render();
      const words = $("#customWords");
      if (words) words.focus();
      return;
    }
    try { localStorage.setItem("pd_played", "1"); } catch {}
    try { localStorage.setItem("pd_seen_" + ui.session.gameId, "1"); } catch {}
    ui.error = "";
    ui.passKey = "";
    ui.emojiTurn = 0;
    myAction("config", cfg);
    if (ui.session && ui.session.phase === "play") {
      transport.bumpStat("played");
      transport.heartbeat(ui.session.players.length);
      buzz(70);
    }
  },
  helpOpen(el) {
    rememberModalOpener(el);
    ensureHelp();
    ui.helpId = el.dataset.v;
    try { localStorage.setItem("pd_seen_" + ui.helpId, "1"); } catch {}
    // host / one phone: pause the clock while reading.
    // guests cannot pause the room, the note says so
    const s = ui.session;
    ui.helpPaused = false;
    const d = s && s.data;
    if (s && s.phase === "play" && d && !s.paused
      && (d.endsAt || d.explodeAt || (d.phase === "spin" && d.bottle))
      && (s.device === "one" || ui.isHost)) {
      ui.helpPaused = true;
      myAction("pause", true);
    }
    render();
  },
  helpClose() {
    ui.helpId = "";
    if (ui.helpPaused && ui.session && ui.session.paused) myAction("pause", false);
    ui.helpPaused = false;
    render();
  },
  passReady() { ui.passKey = ui.pendingPassKey; saveSeat(); render(); },
  react(el) {
    const pid = ui.session && ui.session.device === "one" ? actorId(ui.session) : ui.myId;
    act({ type: "react", playerId: pid, value: el.dataset.v });
  },
  chatOpen() {
    try { localStorage.setItem("pd_chat_coach_seen", "1"); } catch {}
    // expand in place and bring the card to the thumb.
    // unread waits at the divider, otherwise latest first
    const unread = unreadChat(ui.session);
    ui.chatDividerId = unread.firstId;
    ui.chatNewCount = unread.count;
    ui.chatOpen = true;
    ui.chatJustOpened = true;
    render();
    const card = document.getElementById("chatCard");
    if (card) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const input = $("#chatInput");
    if (input && window.innerWidth > 860) input.focus();
  },
  chatClose() {
    const box = $("#chatMsgs");
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 90) markChatSeen();
    ui.chatOpen = false;
    ui.chatDividerId = "";
    render();
  },
  chatJumpNew() {
    const box = $("#chatMsgs");
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    markChatSeen();
    document.querySelector(".chat-new-pill")?.remove();
    document.querySelector(".chat-divider")?.remove();
    updateChatFab();
  },
  chatSend() {
    const value = ($("#chatInput")?.value || ui.form.chatInput || "").trim();
    if (!value) return;
    if (Date.now() - ui.lastChatAt < 1500) { toast(L("qpWait")); return; }
    ui.lastChatAt = Date.now();
    ui.form.chatInput = "";
    myAction("chat", { text: value });
    render();
  },
  quickPhrase(el) {
    if (Date.now() - ui.lastChatAt < 1500) { toast(L("qpWait")); return; }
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
    // the full copy belongs to the new host now. keeping
    // ours would let a later refresh roll the room back
    try { localStorage.removeItem("pd_host_" + session.code); } catch {}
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
    act({ type: "lastGuess", playerId: ui.session.device === "one" ? (ui.session.data.guesserId || ui.session.data.fakerId) : ui.myId, value });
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
    if (ui.session.data.phase !== "roundEnd") cue("correct");
    buzz(35);
  },
  async tiltPlay() {
    if (ui.tiltOn) {
      // toggle off: listener out, not just ignored
      if (ui.tiltHandler) window.removeEventListener("deviceorientation", ui.tiltHandler);
      ui.tiltHandler = null;
      ui.tiltOn = false;
      render();
      return;
    }
    try {
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) throw new Error("no tilt");
      if (typeof DOE.requestPermission === "function") {
        const granted = await DOE.requestPermission();
        if (granted !== "granted") throw new Error("denied");
      }
      let armed = true;
      ui.tiltHandler = (event) => {
        if (!ui.tiltOn || !ui.session || ui.session.gameId !== "forehead") return;
        const beta = num(event.beta, 90);
        // phone held upright on the forehead: beta near 90.
        // nod down past 55 = correct, tip back past 125 = pass,
        // and it must return to level before it can fire again
        if (armed && beta < 55) { armed = false; ACTIONS.foreCorrect(); }
        else if (armed && beta > 125) { armed = false; ACTIONS.forePass(); }
        else if (beta > 75 && beta < 105) armed = true;
      };
      window.addEventListener("deviceorientation", ui.tiltHandler);
      ui.tiltOn = true;
      toast(L("tiltOn"));
    } catch {
      toast(L("tiltDenied"));
    }
    render();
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
    if (ui.session.data.phase === "guess" && ui.session.data.lastWrong === actor) cue("wrong");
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
    myAction("spin");
  },
  tdChoose(el) { act({ type: "choose", playerId: ui.session.data.currentId, value: el.dataset.v }); },
  tdDone(el) { act({ type: "tdDone", playerId: ui.session.device === "one" ? ui.session.data.currentId : ui.myId, value: el.dataset.v === "1" }); },
  submitStatements() {
    const texts = [0, 1, 2].map((i) => ($("#stmt" + i)?.value || "").trim());
    if (texts.some((x) => !x)) { toast(L("typeHere")); return; }
    const lieIndex = Number(document.querySelector("input[name=lieIndex]:checked")?.value || 0);
    ui.form.stmt0 = ui.form.stmt1 = ui.form.stmt2 = "";
    ui.form.lieIndex = "0";
    act({ type: "statements", playerId: ui.session.data.subjectId, value: { texts, lieIndex } });
  },
  voteStatement(el) {
    act({ type: "vote", playerId: actorId(ui.session), value: { idx: Number(el.dataset.v), bet: num(ui.form.bet) } });
    ui.form.bet = 0;
  },
  betPick(el) { ui.form.bet = Number(el.dataset.v); render(); },
  storySend() {
    const value = ($("#storyInput")?.value || "").trim();
    ui.form.storyInput = "";
    act({ type: "story", playerId: ui.session.data.subjectId, value });
  },
  crownVote(el) { act({ type: "crownVote", playerId: actorId(ui.session), value: Number(el.dataset.v) }); },
  hideCaption(el) { myAction("hideCaption", Number(el.dataset.v)); },
  chipAsk(el) { act({ type: "question", playerId: ui.session.data.turnId, value: L(el.dataset.v) }); },
  defendDone() { myAction("defendDone"); },
  flagVote(el) { act({ type: "flagVote", playerId: actorId(ui.session), value: el.dataset.v }); },
  flagDone() { myAction("flagDone"); },
  mindSubmit() {
    const value = ($("#mindInput")?.value || "").trim();
    if (!value) return;
    ui.form.mindInput = "";
    act({ type: "submit", playerId: actorId(ui.session), value });
  },
  mindJudge(el) { myAction("judge", el.dataset.v); },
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
  ratherStage(el) { ui.form.wyrPick = el.dataset.v; render(); },
  ratherPick(el) {
    const predictOn = ((ui.session.data.config || {}).wyrPredict === "on") && ui.form.wyrPick;
    const value = predictOn ? { pick: ui.form.wyrPick, predict: el.dataset.v } : el.dataset.v;
    ui.form.wyrPick = "";
    act({ type: "pick", playerId: actorId(ui.session), value });
  },
  askQuestion() {
    const value = ($("#questionInput")?.value || "").trim();
    if (!value) return;
    ui.form.questionInput = "";
    act({ type: "question", playerId: ui.session.data.turnId, value });
  },
  answerYN(el) { myAction("answerYN", el.dataset.v); },
  boardCard(el) {
    act({ type: "guessCard", playerId: ui.session.data.turnId, value: el.dataset.v });
    const d = ui.session.data;
    if (d.phase !== "roundEnd" && d.pops) cue("wrong");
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
  if (el.dataset.act.startsWith("solo:")) { if (solo) solo.handle(el.dataset.act, el); return; }
  const fn = ACTIONS[el.dataset.act];
  if (fn) {
    // instant feedback: guest actions land after the next
    // poll, the tap itself must still feel answered
    el.classList.add("tap-pending");
    setTimeout(() => el.classList.remove("tap-pending"), 900);
    fn(el);
  }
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
  if (el.id === "joinCode") {
    const digits = el.value.replace(/\D/g, "").slice(0, 6);
    el.value = digits.length > 3 ? digits.slice(0, 3) + " " + digits.slice(3) : digits;
  }
  if (el.id) ui.form[el.id] = el.value;
  if (el.id === "customWords" || el.id === "customPrompts") {
    // the config box renders from ui.form.config, so typed
    // text must land there or any re-render (pack share,
    // toast, a guest joining) wipes it
    ui.form.config = ui.form.config || {};
    ui.form.config[el.id] = el.value;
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
document.addEventListener("toggle", (event) => {
  if (event.target && event.target.id === "advancedBox") {
    ui.advOpen = event.target.open;
  }
}, true);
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
  else if (event.key === "Escape" && (ui.avatarTarget || ui.crop)) ACTIONS.avatarClose();
  else if (event.key === "Escape" && ui.confirmLeave) ACTIONS.stay();
  else if (event.key === "Escape" && ui.chatOpen) ACTIONS.chatClose();
  if (event.key === "Tab") {
    const modal = document.querySelector(".modal");
    if (modal) {
      const focusable = [...modal.querySelectorAll("button, input, select, textarea, a[href], [tabindex]")]
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (focusable.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first.focus();
        } else if (!modal.contains(document.activeElement)) {
          event.preventDefault(); first.focus();
        }
      }
    }
  }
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
  if (d.endsAt && d.phase !== "roundEnd") {
    const left = clockLeft(d.endsAt);
    if ((d.phase === "countdown" || d.phase === "revealCountdown")
      && left >= 1 && left <= 3 && ui.lastCountCue !== s.round + "-" + d.phase + "-" + left) {
      ui.lastCountCue = s.round + "-" + d.phase + "-" + left;
      cue("count");
      buzz(30);
    }
    if (left <= 0 && hostSide) {
      if (d.phase === "countdown") myAction("countdownDone");
      else if (d.phase === "reveal") myAction("flagDone");
      else if (d.phase === "revealCountdown") myAction("revealDone");
      else if (d.phase === "defend") myAction("defendDone");
      else {
        const buzzKey = "t-" + s.round + "-" + d.phase + "-" + d.endsAt;
        if (ui.lastTimeoutBuzz !== buzzKey) { ui.lastTimeoutBuzz = buzzKey; buzz([80, 60, 80]); }
        if (s.gameId === "forehead" && d.phase === "play") myAction("timeUp");
        else myAction("answerTimeUp");
      }
    }
  }
  if (s.gameId === "bomb" && d.phase === "play" && hostSide && Date.now() >= d.explodeAt) {
    const buzzKey = "b-" + s.round + "-" + d.explodeAt;
    if (ui.lastTimeoutBuzz !== buzzKey) { ui.lastTimeoutBuzz = buzzKey; buzz([120, 60, 160]); }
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
function heartbeatNow() {
  const s = ui.session;
  if (IS_LIVE && s && (s.device === "one" || ui.isHost)) {
    transport.heartbeat(s.players.length);
  }
}
async function loadStats() {
  const st = await transport.fetchStats();
  if (st) {
    ui.stats = st;
    ui.statsError = false;
  } else if (!ui.stats) {
    ui.statsError = true;
  }
  if (!ui.session && ui.screen === "home") render();
}
if (!IS_LIVE) ui.statsError = true;
if (IS_LIVE) {
  if (!localStorage.getItem("pd_visited_counted")) {
    transport.bumpStat("visited").then((ok) => {
      if (ok) localStorage.setItem("pd_visited_counted", "1");
      loadStats();
    });
  }
  loadStats();
  setInterval(() => { if (!ui.session && ui.screen === "home") loadStats(); }, 30000);
  setInterval(heartbeatNow, 45000);
  // background tabs get their timers throttled, so presence
  // can expire while the phone is locked. say we are back
  // the moment the page is visible again
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") heartbeatNow();
  });
  window.addEventListener("pageshow", heartbeatNow);
  // closing the tab should stop the now-playing count at
  // once, not leave a ghost room for up to 100 seconds.
  // a refresh re-heartbeats from restore, so this is safe
  window.addEventListener("pagehide", () => {
    const s = ui.session;
    if (s && (s.device === "one" || ui.isHost)) transport.clearPresence(true);
  });
}

render();
restoreSeat();
// async pair: check on open for the home badge, then keep
// the pair screen fresh while it is open. slow poll on
// purpose, this is a once-a-day question, not a room
if (ui.pair) refreshPair();
setInterval(() => {
  if (ui.pair && !ui.session && (ui.screen === "pair" || ui.screen === "home")) refreshPair();
}, 6000);
