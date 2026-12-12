// Desktop app 1.2: profiles, themes, custom sounds and Discord. Pure helpers; main.js wires them in.
import fs from "node:fs";
import path from "node:path";
import { Store } from "../../src/state.js";

// ---------- profiles (solo / duo / trio / squad / other accounts) ----------

export const DEFAULT_PROFILES = [
  { id: "main", name: "Solo" },
  { id: "duo", name: "Duo" },
  { id: "trio", name: "Trio" },
  { id: "squad", name: "Squad" },
];
export const MAX_PROFILES = 12;

/** Each profile has its own data file. The first one ("main") keeps the old data.json, so nothing moves on update. */
export function profileFile(dir, id) {
  return id === "main" ? path.join(dir, "data.json") : path.join(dir, "profiles", `${id}.json`);
}

export function cleanProfileName(v) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function newProfileId(list) {
  let n = 1;
  while (list.some((p) => p.id === "p" + n)) n++;
  return "p" + n;
}

/**
 * Moves a saved game from the running store into another profile's file.
 * read(file) -> data | null, write(file, data). Returns true when moved.
 */
export function moveGameToFile(store, t, file, read, write) {
  const p = store.takeGame(t);
  if (!p) return false;
  const other = new Store(); // not loaded: changes here never save to the running profile
  other._apply(read(file) || {}, true);
  if (!other.putGame(p)) {
    store.putGame(p); // put it back
    return false;
  }
  write(file, other.data());
  return true;
}

// ---------- themes ----------

export const THEMES = {
  dark: { bg: "#12142a", card: "#1c1f3b", line: "#2d3158", txt: "#f3f4ff", mut: "#9aa0cc", glow: "#272b55", field: "#0d0f22", btn: "#14172e", side: "#14162a", key: "#0b0d1c", light: false },
  black: { bg: "#000000", card: "#0e0e12", line: "#24242c", txt: "#f4f4f6", mut: "#9a9aa8", glow: "#000000", field: "#050507", btn: "#121216", side: "#07070a", key: "#000000", light: false },
  blue: { bg: "#08162b", card: "#0f2340", line: "#1d3a63", txt: "#eef5ff", mut: "#8fb0d6", glow: "#123462", field: "#061021", btn: "#0c1d36", side: "#0a1a31", key: "#050e1c", light: false },
  light: { bg: "#eef0f7", card: "#ffffff", line: "#d5d9ea", txt: "#1b1e33", mut: "#5d6283", glow: "#ffffff", field: "#e4e7f2", btn: "#ffffff", side: "#f6f7fc", key: "#dfe2ee", light: true },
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
  const t = THEMES[config.theme] || THEMES.dark;
  const [acc, acc2] = ACCENTS[config.accent] || ACCENTS.gold;
  return { ...t, id: THEMES[config.theme] ? config.theme : "dark", acc, acc2, accent: ACCENTS[config.accent] ? config.accent : "gold" };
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
  if (th.id === "dark" && th.accent === "gold") return sc;
  let css = sc + `:root{--bg:${th.bg}!important;--card:${th.card}!important;--line:${th.line}!important;--txt:${th.txt}!important;--mut:${th.mut}!important;--gold:${th.acc}!important;--gold2:${th.acc2}!important}
html{background:var(--bg)!important}
body{background:radial-gradient(circle at 50% -10%,${th.glow},var(--bg) 60%) fixed!important}
.bar,.grow .b,.grow .n,.tools input[type=text],.tr input,.srow .sb,.gfilter input,.mnote input,.seasAdd input,.mmove select{background:${th.field}!important}
.demoBtn,.sndBtn,.sumTop select,.sumTop button,.sumTop input[type=date],.wrNav,.langSw,#twLang{background:${th.btn}!important}
.bar>i,.grow .b i,.srow .sb i{background:linear-gradient(90deg,${th.acc2},${th.acc})!important}
.beta{background:linear-gradient(135deg,${th.acc},${th.acc2})!important}`;
  if (th.light) {
    css += `
html{color-scheme:light}
button:hover,.tools a.btn:hover{background:${th.line}!important}
.demoBar b,.twCode,.legend span.rare{color:${th.txt}!important}
.modal .mbox{background:${th.card}!important}
.sumTop input[type=date],.seasAdd input[type=date]{color-scheme:light}
#fxToast{background:${th.card}!important;color:${th.txt}!important}`;
  }
  return css;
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
