// Desktop app 1.2: profiles, themes, custom sounds and Discord. Pure helpers; main.js wires them in.
import fs from "node:fs";
import path from "node:path";
import { Store } from "../../src/state.js";

// ---------- tags (solo / duo / trio / squad / own); were separate profiles before 1.4 ----------

export const DEFAULT_PROFILES = [
  { id: "main", name: "Solo" },
  { id: "duo", name: "Duo" },
  { id: "trio", name: "Trio" },
  { id: "squad", name: "Squad" },
];
export const MAX_PROFILES = 12;

export function cleanProfileName(v) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function newProfileId(list) {
  let n = 1;
  while (list.some((p) => p.id === "p" + n)) n++;
  return "p" + n;
}

/**
 * 1.4: profiles became tags. Merges the data of every profile into one: each game keeps its old
 * profile as its tag, totals and days add up, and treasure chest numbers are renumbered on the
 * merged timeline. A game still running in another profile is saved as a finished game.
 * The game running in the active profile stays running (unless the main profile has one too).
 * main: data of the main profile (data.json); others: [{ id, data }]. Returns the merged data.
 */
export function mergeProfiles(main, others, now = Date.now(), active = "main") {
  const load = (d) => { const st = new Store(); st._apply(d || {}, true); return st; };
  const m = load(main);
  const srcs = [{ id: "main", st: m, main: true }, ...others.map((o) => ({ id: o.id, st: load(o.data) }))]
    .filter((x) => x.main || x.st.total > 0 || x.st.games.length || x.st.treasures.length);
  const used = new Set();
  const uniq = (t) => { while (used.has(t)) t++; used.add(t); return t; };
  const games = [], drops = [];
  let extra = 0, total = 0, k = 0, running = null;
  const days = {};
  for (const src of srcs) {
    const st = src.st;
    total += st.total;
    for (const [d, n] of Object.entries(st.days)) days[d] = (days[d] || 0) + n;
    // chest numbers inside this profile: chests outside saved games come first
    const sum = st.games.reduce((a, g) => a + g.n, 0);
    const own = Math.max(0, st.total - sum - st.game);
    extra += own;
    let cum = own;
    const map = new Map(); // old game t -> merged game
    for (const g of st.games) {
      const ng = { ...g, t: uniq(g.t) };
      if (!ng.tag) ng.tag = src.id;
      map.set(g.t, { g: ng, from: cum });
      cum += g.n;
      games.push(ng);
    }
    let cur = null;
    const keep = st.game > 0 && (src.main || (src.id === active && !(m.game > 0)));
    if (keep) running = st;
    if (st.game > 0 && !keep) {
      const t = uniq(Math.max(now - 1000 + k++, (st.games.at(-1)?.t || 0) + 1));
      const ng = { t, n: st.game, tag: src.id };
      if (st.gameStart > 0 && t - st.gameStart < 86400000) ng.d = t - st.gameStart;
      if (st.gameNote) ng.note = st.gameNote;
      games.push(ng);
      cur = { g: ng, from: cum };
    } else if (keep) cur = { g: null, from: cum };
    for (const x of st.treasures) {
      const at = x.game === -1 ? cur : map.get(x.game);
      drops.push({ x, at, off: at ? x.chest - at.from : 0 });
    }
  }
  games.sort((a, b) => a.t - b.t);
  // where each merged game starts on the merged timeline
  const start = new Map();
  let c = extra;
  for (const g of games) { start.set(g, c); c += g.n; }
  const treasures = drops.map(({ x, at, off }) => {
    let chest, game = x.game;
    if (at && at.g) { chest = start.get(at.g) + Math.min(at.g.n, Math.max(1, off)); game = at.g.t; }
    else if (at) chest = c + Math.max(1, off); // the main profile's running game
    else { chest = extra + games.filter((g) => g.t <= x.t).reduce((a, g) => a + g.n, 0); }
    return { ...x, chest: Math.min(total, Math.max(0, chest)), game };
  }).sort((a, b) => a.t - b.t);
  const out = { ...m.data(), total, days, games, treasures };
  if (running && running !== m) Object.assign(out, { game: running.game, gameStart: running.gameStart, gameNote: running.gameNote });
  return out;
}

// ---------- themes ----------

export const THEMES = {
  // 1.4 design (Windows 11 style): neutral surfaces, one accent. mica = the default, with a soft tint behind.
  mica: { bg: "#1d1f24", card: "#262930", line: "#353a44", txt: "#f3f4f6", mut: "#a9adb7", glow: "#1d1f24", field: "#1a1c21", btn: "#2e323a", side: "#191b1f", key: "#16181c", tint: ["#3a2f1a55", "#1a2a4a66"], light: false },
  dark: { bg: "#202020", card: "#2b2b2b", line: "#3a3a3a", txt: "#ffffff", mut: "#c5c5c5", glow: "#202020", field: "#1c1c1c", btn: "#323232", side: "#1c1c1c", key: "#181818", light: false },
  black: { bg: "#000000", card: "#0e0e12", line: "#24242c", txt: "#f4f4f6", mut: "#9a9aa8", glow: "#000000", field: "#050507", btn: "#121216", side: "#07070a", key: "#000000", light: false },
  blue: { bg: "#0d1726", card: "#14233a", line: "#22364f", txt: "#eef5ff", mut: "#9db3cf", glow: "#0d1726", field: "#0a1320", btn: "#182a44", side: "#0b1422", key: "#08101b", light: false },
  light: { bg: "#f3f3f3", card: "#ffffff", line: "#e0e0e0", txt: "#1b1b1b", mut: "#5f5f5f", glow: "#f3f3f3", field: "#f7f7f7", btn: "#fbfbfb", side: "#ebebeb", key: "#e5e5e5", light: true },
};
export const ACCENTS = {
  gold: ["#f5c542", "#e0a21b"],
  blue: ["#38bdf8", "#0284c7"],
  purple: ["#a78bfa", "#7c3aed"],
  green: ["#4ade80", "#16a34a"],
  pink: ["#f472b6", "#db2777"],
  red: ["#f87171", "#dc2626"],
  orange: ["#fb923c", "#ea580c"],
};

export function themeOf(config) {
  const t = THEMES[config.theme] || THEMES.mica;
  const [acc, acc2] = ACCENTS[config.accent] || ACCENTS.gold;
  return { ...t, id: THEMES[config.theme] ? config.theme : "mica", acc, acc2, accTxt: textOn(acc), accent: ACCENTS[config.accent] ? config.accent : "gold" };
}

/** Dark or white text, whichever reads better on the colour. */
export function textOn(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#1a1a1a" : "#ffffff";
}

/** CSS laid over the stats page (it is shared with the plugin, so it is changed from outside). */
/** Thin scrollbars in the theme's colours (Windows draws wide white ones otherwise). */
export function scrollCss(th) {
  return `::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:${th.line};border-radius:10px;border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:${th.acc};border:2px solid transparent;background-clip:padding-box}
::-webkit-scrollbar-corner{background:transparent}`;
}

export function statsCss(th) {
  const sc = scrollCss(th);
  const sep = th.light ? "#0000000f" : "#ffffff12";
  const card2 = th.light ? "#ececec" : `color-mix(in srgb,${th.card},${th.txt} 6%)`;
  const bg = th.tint ? `radial-gradient(900px 520px at 85% -10%,${th.tint[0]},transparent 60%),radial-gradient(800px 600px at 0% 110%,${th.tint[1]},transparent 60%),${th.bg}` : th.bg;
  const icon = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`)}")`;
  const ICONS = {
    overview: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z",
    treasure: "M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z",
    quests: "M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
    rewards: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9 7 23l5-3 5 3-1.2-9.1",
    history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
    wrapped: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  };
  return sc + `:root{--bg:${th.bg}!important;--card:${th.card}!important;--line:${th.line}!important;--txt:${th.txt}!important;--mut:${th.mut}!important;--gold:${th.acc}!important;--gold2:${th.acc2}!important}
html{background:${th.bg}!important;${th.light ? "color-scheme:light;" : ""}}
body{background:${bg}!important;background-attachment:fixed!important;font:14px/1.45 "Segoe UI Variable Text","Segoe UI",system-ui,Arial,sans-serif!important;-webkit-font-smoothing:antialiased}
main{max-width:1180px!important;margin:0!important;padding:18px 28px 60px 218px!important}
h1{font-size:18px!important;font-weight:600!important;letter-spacing:0!important;display:flex;align-items:center;flex-wrap:wrap;gap:6px;min-height:34px}
h1 span{color:inherit!important}.brandF{font-size:12px!important;font-weight:600!important;letter-spacing:.04em!important}
.beta{background:transparent!important;color:${th.mut}!important;border:1px solid ${th.line};box-shadow:none!important;font-size:10.5px!important;letter-spacing:.08em!important;padding:1px 7px!important;border-radius:999px!important;vertical-align:middle!important}
.demoBtn,.sndBtn{margin-left:auto!important}.sndBtn{margin-left:6px!important}
.demoBtn,.sndBtn,.langSw{vertical-align:middle!important}
.sub{font-size:12.5px!important;margin:2px 0 18px!important}
.profTag{color:${th.txt}!important;font-weight:600!important;border:1px solid ${th.line};border-radius:999px;padding:1px 9px;font-size:12px}
.tabs{position:fixed!important;left:0;top:0;bottom:0;width:190px;z-index:20;flex-direction:column!important;flex-wrap:nowrap!important;gap:2px!important;margin:0!important;padding:14px 8px!important;border-right:1px solid ${sep};background:${th.light ? "#00000005" : "#00000014"}}
.tab,.tab.wtab{position:relative;display:flex!important;align-items:center;gap:10px;height:36px;padding:0 10px 0 12px!important;text-align:left;background:transparent!important;border:0!important;border-radius:6px!important;color:${th.mut}!important;font-weight:500!important;box-shadow:none!important;font-size:13.5px!important}
.tab::before{content:"";width:16px;height:16px;flex:none;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat}
${Object.entries(ICONS).map(([k, d]) => `.tab[data-tab=${k}]{--ic:${icon(d)}}`).join("\n")}
.tab[data-tab=wrapped]::before{display:none}
.grow .gd{width:auto!important;flex:1 1 160px!important;min-width:0!important}
.tab:hover{background:${card2}!important;color:${th.txt}!important}
.tab.on{background:${th.card}!important;color:${th.txt}!important}
.tab.on::after{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:3px;background:${th.acc}}
@media(max-width:820px){.tabs{width:56px}.tab,.tab.wtab{font-size:0!important;justify-content:center;padding:0!important}main{padding-left:80px!important}}
.card,.a{border-radius:8px!important;border:1px solid ${th.line}!important;background:${th.card}!important;box-shadow:none!important}
.a{opacity:.55}.a.on{opacity:1;border-color:color-mix(in srgb,var(--tc) 55%,${th.line})!important;animation:none!important}
.a .ic{border-radius:8px!important}.a .tier{border-radius:999px!important}
.big{color:${th.txt}!important;font-weight:600!important;font-size:30px!important;letter-spacing:-.01em}
.big.tok{color:${th.txt}!important}
.lbl{text-transform:none!important;letter-spacing:0!important;font-size:12.5px!important;color:${th.mut}!important}
.mut{color:${th.mut}}
.grid,.ach{gap:12px!important}
button{border-radius:6px!important;background:${th.btn}!important;border:1px solid ${th.line}!important;color:${th.txt}!important}
button:hover,.tools a.btn:hover{background:${card2}!important}
.tr .act .add,.mrow .add,button.on,.langSw button.on,.demoBtn.on{background:${th.acc}!important;border-color:${th.acc}!important;color:${th.accTxt}!important}
.langSw{border-radius:6px!important;border:1px solid ${th.line}!important;overflow:hidden}.langSw button{border:0!important;border-radius:0!important}
.bar,.grow .b,.srow .sb{background:${card2}!important;border-radius:4px!important}
.bar>i,.grow .b i,.srow .sb i{background:${th.acc}!important;border-radius:4px!important}
#p-overview .chart i{background:${card2}!important;border-radius:3px 3px 0 0!important}
#p-overview .chart div:last-child i{background:${th.acc}!important}
.grow .n,.tools input[type=text],.tr input,.gfilter input,.mnote input,.seasAdd input,.mmove select,input[type=search],input[type=text],input[type=number],select{background:${th.field}!important;border:1px solid ${th.line}!important;border-radius:6px!important;color:${th.txt}!important}
input:focus,select:focus{outline:none!important;border-color:${th.acc}!important}
.sumTop select,.sumTop input[type=date],.wrNav,#twLang{background:${th.btn}!important}
.modal .mbox{background:${th.card}!important;border:1px solid ${th.line}!important;border-radius:10px!important;box-shadow:0 20px 60px #0008!important}
.hdr .lbl{font-weight:600;color:${th.txt}!important;font-size:13.5px!important}
details.fold>summary .lbl{font-weight:600}
.tiers span{border-radius:999px!important}
#fxToast{background:${th.card}!important;color:${th.txt}!important;border:1px solid ${th.line}}
${th.light ? `.demoBar b,.twCode,.legend span.rare{color:${th.txt}!important}
.sumTop input[type=date],.seasAdd input[type=date]{color-scheme:light}` : ""}`;
}

// ---------- custom sounds ----------

export const SOUND_IDS = ["tick", "minus", "drop", "rare", "fanfare", "vehicle", "gold", "token"];
const TYPES = { ".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".webm": "audio/webm" };
export const SOUND_EXT = Object.keys(TYPES).map((e) => e.slice(1));
export const SOUND_MAX = 5 * 1024 * 1024;

export function soundPath(dir, id, ext) {
  return path.join(dir, "sounds", id + ext);
}

/** Copies the picked file into the app's folder (so it still works if the original moves). Returns its extension. */
export function saveSound(dir, id, src) {
  const ext = path.extname(src).toLowerCase();
  if (!SOUND_IDS.includes(id) || !TYPES[ext]) throw new Error("bad type");
  if (fs.statSync(src).size > SOUND_MAX) throw new Error("too big");
  fs.mkdirSync(path.join(dir, "sounds"), { recursive: true });
  removeSound(dir, id);
  fs.copyFileSync(src, soundPath(dir, id, ext));
  return ext;
}

export function removeSound(dir, id) {
  for (const ext of Object.keys(TYPES)) { try { fs.unlinkSync(soundPath(dir, id, ext)); } catch {} }
}

export function soundInfo(dir, sounds, id) {
  const ext = sounds?.[id]?.ext;
  if (!ext || !TYPES[ext]) return null;
  const file = soundPath(dir, id, ext);
  return fs.existsSync(file) ? { file, type: TYPES[ext] } : null;
}

// ---------- Discord ----------

export function cleanWebhook(v) {
  const s = String(v || "").trim();
  return /^https:\/\/(discord\.com|discordapp\.com|canary\.discord\.com|ptb\.discord\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(s) ? s : "";
}

/** Posts the day summary image to the user's own Discord webhook. */
export async function postDiscord(url, png, text) {
  const fd = new FormData();
  fd.append("payload_json", JSON.stringify({ content: text || "", allowed_mentions: { parse: [] } }));
  fd.append("files[0]", new Blob([png], { type: "image/png" }), "chest-counter.png");
  const r = await fetch(url, { method: "POST", body: fd });
  return r.ok;
}

// ---------- mini window: what it shows ----------

export const MINI_ITEMS = ["today", "total", "timer", "pace", "profile", "token", "hour"];
export const MINI_DEFAULT = ["today", "total", "timer"];

/** Only known items, in the fixed order, no duplicates. */
export function cleanMiniShow(list) {
  if (!Array.isArray(list)) return [...MINI_DEFAULT];
  return MINI_ITEMS.filter((id) => list.includes(id));
}

/** Background opacity of the mini window in percent (10 to 100). */
export function cleanMiniOpacity(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(100, Math.max(10, n)) : 45;
}

/** Average chests per played day over the last 30 played days. */
export function chestsPerDay(days) {
  const k = Object.keys(days || {}).sort().slice(-30);
  return k.length ? k.reduce((s, d) => s + (days[d] || 0), 0) / k.length : 0;
}

/**
 * Token prediction: chests until a token drops with 50 % chance, and about how many days that is.
 * null when there are no odds; { active: true } when all tokens are already found.
 */
export function tokenEta(view, days) {
  const c = view?.cats?.find((x) => x.token);
  if (!c) return null;
  if (c.full) return { active: true };
  if (!c.median) return null;
  const pd = chestsPerDay(days);
  return { chests: c.median, days: pd ? Math.ceil(c.median / pd) : null };
}

/** Hour of day with the most chests per game (needs 3+ games in that hour); games are timed by their middle. */
export function bestHour(games) {
  const ch = new Array(24).fill(0), gn = new Array(24).fill(0);
  for (const g of games || []) {
    const h = new Date(g.t - (g.d || 0) / 2).getHours();
    ch[h] += g.n || 0;
    gn[h]++;
  }
  let best = -1, avg = 0;
  for (let i = 0; i < 24; i++) if (gn[i] >= 3 && ch[i] / gn[i] > avg) { avg = ch[i] / gn[i]; best = i; }
  return best < 0 ? null : { hour: best, avg: Math.round(avg * 10) / 10 };
}
