// Fortnite Chest Counter as a desktop app. The counting, stats page, overlay, Twitch and hotkeys are the
// same code as the Stream Deck plugin (../../src). Here the Stream Deck keys become on-screen keys in a side
// panel, the stats page opens inside the app window, and the app keeps running in the tray.
import { app, BaseWindow, BrowserWindow, WebContentsView, Tray, Menu, ipcMain, shell, nativeImage, dialog, Notification, clipboard, safeStorage } from "electron";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { execFile } from "node:child_process";
import { setHost } from "../../src/host.js";
import { Deck } from "../../src/deck.js";
import { loadGetAsyncKeyState } from "../../src/hotkeys.js";
import { TREASURES } from "../../src/rewards.js";
import { texts } from "./texts.js";
import { FriendsHub, friendStats } from "../../src/friends.js";
import { challengeSummary } from "../../src/challenges.js";
import { FIREBASE } from "../../src/firebase-config.js";
import { writeBackup } from "../../src/backup.js";
import { DEFAULT_TAGS, MAX_TAGS, cleanTagList, cleanTagName, newTagId } from "../../src/tags.js";
import { THEMES, ACCENTS, themeOf, statsCss } from "../../src/theme.js";
import { SOUND_IDS, SOUND_EXT, saveSound, saveSoundData, removeSound, soundInfo } from "../../src/sounds.js";
import { cleanWebhook, postDiscord } from "../../src/discord.js";
import { MiniWindow, TrayIcon, noticesFor, notifyAll, pushNotice, defaultBackupDir, Updater, canUpdate } from "./features.js";
import { mergeProfiles, MINI_ITEMS, cleanMiniShow, cleanMiniOpacity, tokenEta, bestHour } from "./more.js";
import { popup } from "./popup.js";
import { NEWS, HISTORY } from "./news.js";
import { bugReport } from "./report.js";
import { loadChecked } from "./datacheck.js";
import { eveningSummary } from "./endplay.js";
import { cleanQuiet, inQuiet, hotkeyIssues } from "../../src/qol.js";
import { buildMove, readMove, MOVE_EXT } from "./move.js";
import { setSeasonFeed, fetchSeasonFeed } from "../../src/seasons.js";

const SIDE_W = 256;
const SIDE_MIN = 52; // the panel folded away: just a thin strip
const PLUGIN_PORT = 28999; // the Stream Deck plugin (and this app) prefer this port for the stats page
const MAX_KEYS = 15;
const DEFAULT_KEYS = [
  { id: "k1", type: "counter" },
  { id: "k2", type: "treasure", treasure: "gizmo" },
  { id: "k3", type: "treasure", treasure: "loading" },
  { id: "k4", type: "treasure", treasure: "jam" },
  { id: "k5", type: "treasure", treasure: "pickaxe" },
  { id: "k6", type: "treasure", treasure: "vehicle" },
  { id: "k7", type: "treasure", treasure: "shop" },
  { id: "k8", type: "treasure", treasure: "gold" },
];

// tests (and anyone who wants a portable copy) can point the data somewhere else
if (process.env.CHESTCOUNTER_DATA) app.setPath("userData", path.resolve(process.env.CHESTCOUNTER_DATA));

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const dir = app.getPath("userData");
const DATA = path.join(dir, "data.json");
const CONFIG = path.join(dir, "app.json");
const ROOT = app.getAppPath();
const ASSETS = path.join(ROOT, "assets");
fs.mkdirSync(path.join(dir, "logs"), { recursive: true });

// ---------- log + files ----------

const logFile = path.join(dir, "logs", "app.log");
try { if (fs.statSync(logFile).size > 1_000_000) fs.renameSync(logFile, logFile + ".old"); } catch {}
function log(level, m, e) {
  const line = `${new Date().toISOString()} ${level} ${m}${e ? " " + (e?.stack || e) : ""}\n`;
  try { fs.appendFileSync(logFile, line); } catch {}
  if (!app.isPackaged) process.stdout.write(line);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") log("error", "read " + file, e);
    return null;
  }
}

/** Writes through a temp file, so a crash or power cut never leaves half a file. The last good one stays as .bak. */
function writeJson(file, obj) {
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj));
  try { fs.copyFileSync(file, file + ".bak"); } catch {}
  fs.renameSync(tmp, file);
}

let firstRun = !fs.existsSync(DATA);
let dataCheck = null; // what the start-up check of data.json found (datacheck.js)
fs.mkdirSync(path.join(dir, "profiles"), { recursive: true });
setHost({
  log: { error: (m, e) => log("error", m, e), warn: (m, e) => log("warn", m, e) },
  load: async () => {
    dataCheck = loadChecked(DATA, config.backupDir || defaultBackupDir());
    if (dataCheck.from !== "file" && dataCheck.from !== "new") {
      log("warn", `data.json ${dataCheck.from}${dataCheck.broken ? ", damaged file kept as " + path.basename(dataCheck.broken) : ""}`);
      writeJson(DATA, dataCheck.data); // a good data.json again right away (else the next start would count as a first start)
    }
    return dataCheck.data;
  },
  save: async (d) => writeJson(DATA, d),
  // profiles are tags since 1.4: one set of stats, each game tagged solo / duo / …
  profiles: () => ({ active: config.profile, list: config.profiles.map((p) => ({ id: p.id, name: p.name })) }),
  // the Stream Deck plugin's Game Tag key, while the app keeps the data
  setTag: (p) => {
    const list = config.profiles;
    const id = p && p.cmd === "next" ? list[(list.findIndex((x) => x.id === config.profile) + 1) % list.length]?.id : String((p && p.id) || "");
    if (!id || !list.some((x) => x.id === id)) return false;
    switchProfile(id);
    return true;
  },
  customSounds: () => Object.fromEntries(Object.entries(config.sounds).map(([id, v]) => [id, v.v])),
  soundFile: (id) => soundInfo(dir, config.sounds, id),
  discordReady: () => !!config.discord,
  discord: (png, text) => (config.discord ? postDiscord(config.discord, png, text) : false),
  statsCss: () => statsCss(themeOf(config)),
  quiet: () => config.quiet,
  notices: () => config.notices,
  role: "app",
  onLink: (d) => linkPlugin(d),
});

const config = Object.assign(
  { keys: DEFAULT_KEYS, bounds: null, maximized: false, trayHint: false, compact: false, mini: false, miniBounds: null, notify: true, backup: true, backupDir: "", backupLast: "", updates: true,
    profiles: DEFAULT_TAGS, profile: "main", theme: "mica", accent: "gold", sounds: {}, discord: "", sideCollapsed: false, miniShow: undefined, miniOpacity: 45, miniClick: false, saver: true, quiet: { on: false, from: "22:00", to: "08:00" }, notices: [], openWithGame: true, endOfPlay: true, streamMode: false, friends: {} },
  readJson(CONFIG) || {},
);
// repair what an old or hand-edited app.json may hold
config.profiles = cleanTagList(config.profiles);
if (!config.profiles.some((p) => p.id === config.profile)) config.profile = "main";
if (!config.sounds || typeof config.sounds !== "object") config.sounds = {};
// 1.4 design: whoever had the old default look gets the new one (a theme picked on purpose stays)
if (!config.designV2) { if (!config.theme || config.theme === "dark") config.theme = "mica"; config.designV2 = true; }
config.discord = cleanWebhook(config.discord);
if (!config.friends || typeof config.friends !== "object" || Array.isArray(config.friends)) config.friends = {};
config.miniShow = cleanMiniShow(config.miniShow);
config.miniOpacity = cleanMiniOpacity(config.miniOpacity);
config.quiet = cleanQuiet(config.quiet);
setSeasonFeed(config.seasonFeed); // the last list from GitHub, until a fresh one comes
if (!Array.isArray(config.notices)) config.notices = [];
const saveConfig = () => { try { writeJson(CONFIG, config); } catch (e) { log("error", "config", e); } };

/**
 * 1.4: profiles became tags. The first start merges every profile file into data.json (each game keeps
 * its profile as its tag). Everything is copied to update-backups/before-tags-… first, and the old
 * profile files are only renamed (…-merged-….json), never deleted.
 */
function mergeProfilesOnce() {
  if (config.tagsMerged) return;
  const pdir = path.join(dir, "profiles");
  const others = [];
  try {
    for (const f of fs.readdirSync(pdir)) {
      const m = /^([a-z0-9]{1,12})\.json$/.exec(f);
      if (!m || m[1] === "main") continue;
      const data = readJson(path.join(pdir, f)) || readJson(path.join(pdir, f + ".bak"));
      if (data) others.push({ id: m[1], data, file: path.join(pdir, f) });
    }
  } catch {}
  const main = readJson(DATA) || readJson(DATA + ".bak");
  if (main || others.length) {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const bdir = path.join(dir, "update-backups", "before-tags-" + stamp);
    fs.mkdirSync(path.join(bdir, "profiles"), { recursive: true });
    if (fs.existsSync(DATA)) fs.copyFileSync(DATA, path.join(bdir, "data.json"));
    if (fs.existsSync(CONFIG)) fs.copyFileSync(CONFIG, path.join(bdir, "app.json"));
    for (const o of others) fs.copyFileSync(o.file, path.join(bdir, "profiles", path.basename(o.file)));
    // a profile that is not in the list any more still keeps its games, with a tag of its own
    for (const o of others) {
      if (!config.profiles.some((p) => p.id === o.id) && config.profiles.length < MAX_TAGS) config.profiles.push({ id: o.id, name: o.id });
    }
    writeJson(DATA, mergeProfiles(main || {}, others, Date.now(), config.profile));
    for (const o of others) fs.renameSync(o.file, o.file.replace(/\.json$/, `-merged-${stamp}.json`));
    log("info", `profiles merged into tags (${others.length} profiles), backup ${bdir}`);
  }
  config.tagsMerged = true;
  saveConfig();
}
try { mergeProfilesOnce(); } catch (e) { log("error", "merge profiles", e); }

// ---------- on-screen keys ----------

const images = new Map(); // key id -> last image (so a reloaded panel gets them back)
let side = null, stats = null, settings = null, settingsOpen = false, win = null, tray = null, quitting = false, welcome = null, friendsWin = null, friends = null;
const toSide = (ch, ...a) => { if (side && !side.webContents.isDestroyed()) side.webContents.send(ch, ...a); };
const toSettings = (ch, ...a) => { if (settings && !settings.webContents.isDestroyed()) settings.webContents.send(ch, ...a); };

function makeKey(k) {
  return {
    id: k.id,
    treasure: k.treasure,
    setImage: async (url) => { images.set(k.id, url); toSide("image", k.id, url); },
    showAlert: async () => toSide("flash", k.id, "alert"),
    showOk: async () => toSide("flash", k.id, "ok"),
  };
}
let keys = [];
function buildKeys() {
  keys = config.keys.map(makeKey);
}
buildKeys();
const keyOf = (id) => keys.find((k) => k.id === id);
const isCounter = (k) => config.keys.find((c) => c.id === k.id)?.type === "counter";

const binDir = app.isPackaged ? process.resourcesPath : path.join(ROOT, "build");
const deck = new Deck({
  counterKeys: () => keys.filter(isCounter),
  treasureKeys: () => keys.filter((k) => !isCounter(k)),
  treasureOf: (k) => k.treasure,
  openUrl: async () => { showWindow.stats = true; showWindow(); },
  onState: (s) => {
    const full = { ...s, ...appState() };
    toSide("state", full);
    toSettings("state", full);
    if (welcome && !welcome.webContents.isDestroyed()) welcome.webContents.send("state", full);
    updateTray(s);
    mini.update();
  },
  loadHotkeys: () => loadGetAsyncKeyState(binDir),
});
deck.store.gameTag = config.profile; // the next saved game gets the chosen tag
const T = () => texts(deck.isCs() ? "cs" : "en");
const ICON = path.join(ASSETS, "icon.png");
const ICON_DATA = (() => { try { return "data:image/png;base64," + fs.readFileSync(path.join(ASSETS, "mini.png")).toString("base64"); } catch { return ""; } })();

/** The app's own settings, shown in the side panel next to the plugin's. */
function appState() {
  return {
    autostart: autostart(),
    canAutostart: process.platform !== "linux",
    version: app.getVersion(),
    compact: !!config.compact,
    mini: !!config.mini,
    openWithGame: !!config.openWithGame,
    endOfPlay: !!config.endOfPlay,
    streamMode: !!config.streamMode,
    canWatchGame: process.platform === "win32",
    miniShow: config.miniShow,
    miniItems: MINI_ITEMS,
    miniOpacity: config.miniOpacity,
    miniClick: !!config.miniClick,
    hotkeyIssues: hotkeyIssues(deck.store.hotkeys),
    saver: !!config.saver,
    quiet: config.quiet,
    notify: !!config.notify,
    backup: !!config.backup,
    backupDir: config.backupDir || defaultBackupDir(),
    backupLast: config.backupLast,
    updates: !!config.updates,
    canUpdate: canUpdate(),
    update: updater?.status || { state: "unsupported" },
    profiles: config.profiles,
    profile: config.profile,
    theme: themeOf(config),
    themes: Object.fromEntries(Object.entries(THEMES).map(([id, t]) => [id, [t.bg, t.card]])),
    accents: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v[0]])),
    sounds: Object.keys(config.sounds),
    soundIds: SOUND_IDS,
    discord: !!config.discord,
    sideCollapsed: !!config.sideCollapsed,
    settingsOpen,
    friendsOn: !!friends?.on,
    gameStart: deck.store.gameStart,
    gameNote: deck.store.gameNote,
    gameSpot: deck.store.gameSpot,
    spots: recentSpots(deck.store.games),
    // the side panel lists the treasure keys as rows with these numbers
    cats: deck.store.treasureView().cats.map((c) => ({ id: c.id, found: c.found, items: c.items, odds: c.odds, token: c.token, full: c.full })),
    gameDrops: deck.store.treasures.reduce((m, x) => { if (x.game === -1) m[x.id] = (m[x.id] || 0) + 1; return m; }, {}),
  };
}

const mini = new MiniWindow({
  config,
  saveConfig,
  preload: path.join(ROOT, "src", "preload.cjs"),
  file: path.join(ROOT, "src", "mini.html"),
  icon: ICON,
  data: () => {
    const st = deck.store, show = config.miniShow;
    return {
      icon: ICON_DATA, theme: themeOf(config), gameStart: st.gameStart, game: st.game, today: st.today, total: st.total, lang: deck.isCs() ? "cs" : "en",
      show, opacity: config.miniOpacity,
      profile: config.profiles.find((p) => p.id === config.profile)?.name || "",
      token: show.includes("token") ? tokenEta(st.treasureView(), st.days) : null,
      hour: show.includes("hour") ? bestHour(st.games) : null,
    };
  },
});
const trayIcon = new TrayIcon();
const FEED = "https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/releases/download/app-latest";
const DOWNLOAD_PAGE = "https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/releases/latest";
/** A pop-up in the app's look; resolves with the index of the clicked button. */
const showPopup = (data) => popup({
  parent: win, preload: path.join(ROOT, "src", "preload.cjs"), file: path.join(ROOT, "src", "popup.html"), icon: ICON,
  data: { theme: themeOf(config), ...data },
});
const ask = async (title, detail, yes, no) => (await showPopup({ title, detail, buttons: [yes, no] })) === 0;
const updater = new Updater({
  log,
  feed: FEED,
  auto: () => config.updates,
  onStatus: () => { deck.pushState(); updateTray(); },
  askDownload: (v) => { const t = T(); return ask(t.upAsk(v, app.getVersion()), t.upSafe, t.upYes, t.upLater); },
  askInstall: (v) => { const t = T(); return ask(t.upReadyAsk(v), t.upSafe, t.upRestart, t.upOnQuit); },
  askManual: async (v) => { const t = T(); if (await ask(t.upAsk(v, app.getVersion()), t.upManual, t.upOpen, t.upLater)) shell.openExternal(DOWNLOAD_PAGE); },
  beforeInstall: async () => backupBeforeUpdate(),
});

/**
 * Right before an update installs: every profile is saved and copied to update-backups (the last 10 stay).
 * The data itself lives in %APPDATA%, which the installer never touches, so this is only a safety net.
 */
function backupBeforeUpdate() {
  try { deck.store.flush(); } catch {} // writes the file right away
  const to = path.join(dir, "update-backups");
  fs.mkdirSync(to, { recursive: true });
  const stamp = `${app.getVersion()}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`;
  if (fs.existsSync(DATA)) fs.copyFileSync(DATA, path.join(to, `data-${stamp}.json`));
  if (fs.existsSync(CONFIG)) fs.copyFileSync(CONFIG, path.join(to, `app-${stamp}.json`));
  const files = fs.readdirSync(to).sort((a, b) => fs.statSync(path.join(to, b)).mtimeMs - fs.statSync(path.join(to, a)).mtimeMs);
  const keep = 20;
  for (const f of files.slice(keep)) { try { fs.unlinkSync(path.join(to, f)); } catch {} }
  log("info", "backup before update " + stamp);
}

/**
 * The Stream Deck plugin (1.6+) became this app's remote and handed in its own data. Same data: nothing
 * to do. The plugin counted on while the app was closed: its data is newer, take it. Both changed: ask.
 * Whatever is replaced is saved to update-backups first, so nothing is ever lost.
 */
const syncPrint = (d) => [d.total, d.game, d.games?.length, d.games?.at?.(-1)?.t, d.treasures?.length, d.treasures?.at?.(-1)?.t].map((x) => Number(x) || 0).join("|");
const syncEmpty = (d) => !(Number(d.total) > 0) && !(Number(d.game) > 0) && !d.games?.length && !d.treasures?.length;
function linkBackup(d, kind) {
  const to = path.join(dir, "update-backups");
  fs.mkdirSync(to, { recursive: true });
  const f = path.join(to, `${kind}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`);
  fs.writeFileSync(f, JSON.stringify({ app: "chestcounter", version: 1, exported: new Date().toISOString(), data: d }));
  return f;
}
function linkPlugin(p) {
  const d = p && typeof p === "object" && p.data && typeof p.data === "object" ? p.data : p;
  if (!d || !Number.isFinite(Number(d.total)) || !d.days || typeof d.days !== "object") return false;
  const a = deck.store.data();
  if (syncEmpty(d) || syncPrint(d) === syncPrint(a)) return true;
  const fileP = linkBackup(d, "plugin");
  log("info", "plugin linked with other data, backup " + fileP);
  if (syncEmpty(a) || (Number(d.syncBase) > 0 && Number(d.syncBase) === Number(a.rev))) {
    // the plugin carried on from this app's data: it's simply newer
    linkBackup(a, "app-before-plugin");
    deck.store.importData(d);
    return true;
  }
  // both changed: ask (the plugin shows the app's data meanwhile, nothing is counted twice)
  setTimeout(async () => {
    const t = T();
    const r = await dialog.showMessageBox(win?.isVisible() ? win : undefined, {
      type: "question", title: t.linkTitle, message: t.linkAsk, detail: t.linkDetail(fileP),
      buttons: [t.linkApp, t.linkPlugin], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (r.response === 1) {
      const fileA = linkBackup(deck.store.data(), "app-before-plugin");
      log("info", "plugin data kept, app data backed up to " + fileA);
      deck.store.importData(d);
    }
  }, 500);
  return true;
}

// celebrations reach the mini window, and (if on) Windows notifications
deck.store.onChange((info) => {
  if (info.treasure) {
    const c = TREASURES.find((x) => x.id === info.treasure);
    if (c) mini.flash(c.color, (deck.isCs() ? c.scs || c.cs : c.sen || c.en).toUpperCase());
  }
  for (const e of info.events || []) mini.flash("#facc15", e.kind === "record" ? T().miniRecord : e.n + "!");
  const list = noticesFor(info, T());
  if (!list.length) return;
  for (const [title, body] of list) addNotice(info.treasure && !(info.events || []).length ? "treasure" : "record", title, body);
  if (config.notify) { try { notifyAll(list, ICON, inQuiet(config.quiet)); } catch (e) { log("warn", "notify", e); } }
});

/** The notification center on the stats page (bell): last 50 records, milestones, drops, winners, mod actions. */
function addNotice(kind, title, body) {
  config.notices = pushNotice(config.notices, kind, title, body);
  saveConfig();
  deck.server.broadcast();
}
// moderators' Twitch commands land there too
deck.twitch.onMod = (e) => addNotice("mod", T().modNotice(e.name), e.text);

// our numbers go to the friends' groups a while after they change (only when the player joined a group)
deck.store.onChange(() => friends?.changed());

// ---------- daily backups ----------

function backupNow(manual) {
  try {
    const file = writeBackup(deck.store, config.backupDir || defaultBackupDir(), deck.isCs(), "");
    config.backupLast = new Date().toISOString();
    saveConfig();
    deck.pushState();
    if (manual) shell.showItemInFolder(file);
    return file;
  } catch (e) {
    log("error", "backup", e);
    if (manual) dialog.showMessageBox(win, { type: "error", title: "Fortnite Chest Counter", message: T().backupFail, detail: String(e.message || e) });
  }
}
// one file per day (the newest 30 stay); today's file is refreshed a minute after the data changes
function backupDaily() {
  if (!config.backup) return;
  if (deck.store.total <= 0 && !deck.store.games.length) return; // nothing to keep yet
  backupNow(false);
}
let backupTimer = null;
deck.store.onChange(() => {
  if (!config.backup) return;
  clearTimeout(backupTimer);
  backupTimer = setTimeout(backupDaily, Number(process.env.CHESTCOUNTER_BACKUP_MS) || 60000);
});
async function pickBackupDir() {
  const r = await dialog.showOpenDialog(win, { title: T().backupPick, defaultPath: config.backupDir || defaultBackupDir(), properties: ["openDirectory", "createDirectory"] });
  if (r.canceled || !r.filePaths[0]) return;
  config.backupDir = r.filePaths[0];
  config.backupLast = "";
  saveConfig();
  backupDaily();
  deck.pushState();
}

// ---------- compact mode: just the key panel ----------

function setCompact(on) {
  config.compact = !!on;
  saveConfig();
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  const b = win.getBounds();
  const frame = b.width - win.getContentBounds().width;
  if (on) {
    config.bounds = b;
    win.setMinimumSize(SIDE_W + frame, 420);
    win.setBounds({ x: b.x, y: b.y, width: SIDE_W + frame, height: b.height });
  } else {
    win.setMinimumSize(900, 560);
    const w = Math.max(900, config.bounds?.width || 1360);
    win.setBounds({ x: b.x, y: b.y, width: w, height: b.height });
  }
  layout();
  deck.pushState();
  updateTray();
}

async function repaintKeys() {
  images.clear();
  for (const k of keys) {
    if (isCounter(k)) await deck.counterShown(k);
    else await deck.treasureShown(k);
  }
}

function sendKeys() {
  toSide("keys", config.keys, TREASURES.map((t) => ({ id: t.id, cs: t.cs, en: t.en, scs: t.scs, sen: t.sen, icon: t.icon, color: t.color })));
  for (const [id, url] of images) toSide("image", id, url);
}

ipcMain.on("ready", () => { sendKeys(); deck.pushState(); });
ipcMain.on("down", (_e, id) => {
  const k = keyOf(id);
  if (!k) return;
  // left click: chest = +1 (hold = save the game), treasure = dropped
  if (isCounter(k)) deck.counterDown(k);
  else deck.treasureLog(k);
});
ipcMain.on("up", (_e, id) => {
  const k = keyOf(id);
  if (k && isCounter(k)) deck.counterUp(k);
});
ipcMain.on("remove", (_e, id) => {
  // right click: chest = −1, treasure = take the last one back
  const k = keyOf(id);
  if (!k) return;
  if (isCounter(k)) deck.store.add(-1);
  else deck.treasureUndo(k);
});
ipcMain.on("setKeys", async (_e, list) => {
  if (!Array.isArray(list)) return;
  const ids = new Set(TREASURES.map((t) => t.id));
  const clean = [];
  for (const k of list.slice(0, MAX_KEYS)) {
    if (!k || typeof k.id !== "string" || !/^[\w-]{1,20}$/.test(k.id) || clean.some((c) => c.id === k.id)) continue;
    if (k.type === "counter") clean.push({ id: k.id, type: "counter" });
    else if (k.type === "treasure" && ids.has(k.treasure)) clean.push({ id: k.id, type: "treasure", treasure: k.treasure });
  }
  config.keys = clean;
  saveConfig();
  for (const k of keys) { deck.counterHidden(k); deck.treasureHidden(k); }
  buildKeys();
  await repaintKeys();
  sendKeys();
});
ipcMain.on("miniSize", (e, w, h) => mini.resize(e.sender, w, h));
ipcMain.on("command", (_e, p) => deck.command(p && typeof p === "object" ? p : {}));
ipcMain.on("app", (_e, cmd, v) => {
  if (cmd === "autostart") setAutostart(!!v);
  else if (cmd === "browser") openInBrowser();
  else if (cmd === "overlay") copyOverlay();
  else if (cmd === "import") importFromPlugin(false);
  else if (cmd === "folder") shell.openPath(dir);
  else if (cmd === "compact") setCompact(!config.compact);
  else if (cmd === "welcome") openWelcome();
  else if (cmd === "friendsOpen") openFriends();
  else if (cmd === "settings") showSettings(!!v);
  else if (cmd === "bugReport") reportBug();
  else if (cmd === "welcomeDone") { config.welcomeDone = true; saveConfig(); welcome?.close(); }
  else if (cmd === "openWithGame") { config.openWithGame = !!v; saveConfig(); deck.pushState(); }
  else if (cmd === "endOfPlay") { config.endOfPlay = !!v; saveConfig(); deck.pushState(); }
  else if (cmd === "streamMode") { config.streamMode = !!v; saveConfig(); deck.pushState(); deck.server.friendsBroadcast(); }
  else if (cmd === "mini") { mini.set(!!v); deck.pushState(); updateTray(); }
  else if (cmd === "miniShow") { config.miniShow = cleanMiniShow(v); saveConfig(); deck.pushState(); mini.update(); }
  else if (cmd === "miniOpacity") { config.miniOpacity = cleanMiniOpacity(v); saveConfig(); deck.pushState(); mini.update(); }
  else if (cmd === "miniClick") { config.miniClick = !!v; saveConfig(); mini.clickThrough(); deck.pushState(); }
  else if (cmd === "saver") { config.saver = !!v; saveConfig(); applySaver(); deck.pushState(); }
  else if (cmd === "quiet") { config.quiet = cleanQuiet(v); saveConfig(); deck.pushState(); deck.server.broadcast(); }
  else if (cmd === "moveExport") moveExport();
  else if (cmd === "moveImport") moveImport();
  else if (cmd === "changelog") showChangelog();
  else if (cmd === "notify") { config.notify = !!v; saveConfig(); deck.pushState(); }
  else if (cmd === "backup") { config.backup = !!v; saveConfig(); backupDaily(); deck.pushState(); }
  else if (cmd === "backupDir") pickBackupDir();
  else if (cmd === "backupNow") backupNow(true);
  else if (cmd === "backupOpen") { const d = config.backupDir || defaultBackupDir(); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); }
  else if (cmd === "updates") { config.updates = !!v; saveConfig(); updater.setAuto(config.updates); if (config.updates) updater.check(); deck.pushState(); }
  else if (cmd === "updateDownload") { if (updater.status.state === "manual") shell.openExternal(DOWNLOAD_PAGE); else updater.download(true); }
  else if (cmd === "updateCheck") updater.check();
  else if (cmd === "updateInstall") { quitting = true; updater.install(); }
  else if (cmd === "collapse") { config.sideCollapsed = !config.sideCollapsed; if (config.compact) config.sideCollapsed = false; saveConfig(); layout(); deck.pushState(); }
  else if (cmd === "profile") switchProfile(String(v || ""));
  else if (cmd === "profileAdd") addProfile(v);
  else if (cmd === "profileRename") renameProfile(v?.id, v?.name);
  else if (cmd === "profileDelete") deleteProfile(String(v || ""));
  else if (cmd === "theme") { if (THEMES[v]) { config.theme = v; saveConfig(); applyTheme(); deck.pushState(); mini.update(); } }
  else if (cmd === "accent") { if (ACCENTS[v]) { config.accent = v; saveConfig(); applyTheme(); deck.pushState(); mini.update(); } }
  else if (cmd === "soundPick") pickSound(String(v || ""));
  else if (cmd === "soundReset") { if (SOUND_IDS.includes(v)) { removeSound(dir, v); delete config.sounds[v]; saveConfig(); soundsChanged(); } }
  else if (cmd === "soundTest") { if (SOUND_IDS.includes(v)) stats?.webContents.executeJavaScript(`window.CCSound&&(CCSound.unlock(),CCSound.play(${JSON.stringify(v)}))`).catch(() => {}); }
  else if (cmd === "discord") { const u = cleanWebhook(v); if (u || !v) { config.discord = u; saveConfig(); deck.server.broadcast(); deck.pushState(); } toSettings("discordSaved", !!u || !v); }
  else if (cmd === "discordTest") discordTest();
  else if (cmd === "note") deck.store.setGameNote(-1, v);
  else if (cmd === "spot") deck.store.setGameSpot(-1, v);
  else if (cmd === "plus") deck.store.add(1);
  else if (cmd === "minus") deck.store.add(-1);
  else if (cmd === "endGame") { if (!deck.store.endGame()) for (const k of keys.filter(isCounter)) k.showAlert(); }
});

// ---------- profiles ----------

/** Picks the tag the next saved game gets (and the game being played, when it is saved). */
function switchProfile(id) {
  if (id === config.profile || !config.profiles.some((p) => p.id === id)) return;
  config.profile = id;
  deck.store.gameTag = id;
  saveConfig();
  log("info", "tag " + id);
  deck.server.broadcast();
  deck.pushState();
  mini.update();
  updateTray();
}
function addProfile(name) {
  const n = cleanTagName(name);
  if (!n || config.profiles.length >= MAX_TAGS) return;
  config.profiles.push({ id: newTagId(config.profiles), name: n });
  saveConfig();
  deck.server.broadcast();
  deck.pushState();
}
function renameProfile(id, name) {
  const p = config.profiles.find((x) => x.id === id), n = cleanTagName(name);
  if (!p || !n) return;
  p.name = n;
  saveConfig();
  deck.server.broadcast();
  deck.pushState();
  updateTray();
}
function deleteProfile(id) {
  if (id === "main" || !config.profiles.some((p) => p.id === id)) return;
  if (id === config.profile) switchProfile("main");
  // the games stay, they just lose the tag
  for (const g of deck.store.games.filter((x) => x.tag === id)) deck.store.setGameTag(g.t, "");
  config.profiles = config.profiles.filter((p) => p.id !== id);
  saveConfig();
  deck.server.broadcast();
  deck.pushState();
}

// ---------- look, sounds, Discord ----------

// the stats server sends the theme's CSS with the page (host.statsCss), also to a browser or the plugin's Stats key
function applyTheme() {
  deck.server.friendsBroadcast();
  if (stats && !stats.webContents.isDestroyed()) stats.webContents.reload();
}

function soundsChanged() {
  // the stats page loads the sound list once: reload it (the OBS overlay picks them up on its next refresh)
  stats?.webContents.reload();
  deck.pushState();
}
async function pickSound(id) {
  if (!SOUND_IDS.includes(id)) return;
  const r = await dialog.showOpenDialog(win, { title: T().soundPick, properties: ["openFile"], filters: [{ name: "Audio", extensions: SOUND_EXT }] });
  if (r.canceled || !r.filePaths[0]) return;
  try {
    const ext = saveSound(dir, id, r.filePaths[0]);
    config.sounds[id] = { ext, v: Date.now() };
    saveConfig();
    soundsChanged();
  } catch (e) {
    dialog.showMessageBox(win, { type: "error", title: "Fortnite Chest Counter", message: T().soundBad });
  }
}
// ---------- move to a new PC: one file with data, settings and own sounds ----------

async function moveExport() {
  const t = T();
  const r = await dialog.showSaveDialog(win, { title: t.moveSave, defaultPath: path.join(app.getPath("documents"), `chest-counter-${new Date().toISOString().slice(0, 10)}.${MOVE_EXT}`), filters: [{ name: "Chest Counter", extensions: [MOVE_EXT] }] });
  if (r.canceled || !r.filePath) return;
  const sounds = {};
  for (const id of Object.keys(config.sounds)) {
    const f = soundInfo(dir, config.sounds, id);
    if (f) sounds[id] = { ext: config.sounds[id].ext, b64: fs.readFileSync(f.file).toString("base64") };
  }
  fs.writeFileSync(r.filePath, JSON.stringify(buildMove(deck.store.data(), config, sounds, app.getVersion())));
  log("info", "move file written");
  shell.showItemInFolder(r.filePath);
}

async function moveImport() {
  const t = T();
  const r = await dialog.showOpenDialog(win, { title: t.moveLoad, properties: ["openFile"], filters: [{ name: "Chest Counter", extensions: [MOVE_EXT] }] });
  if (r.canceled || !r.filePaths[0]) return;
  let m;
  try { m = readMove(fs.readFileSync(r.filePaths[0], "utf8")); } catch (e) {
    await showPopup({ title: t.moveTitle, text: t.moveBad, buttons: [t.dataOk] });
    return;
  }
  if ((await showPopup({ title: t.moveTitle, text: t.moveAsk(m.data.total, (m.data.games || []).length), detail: t.moveSafe, buttons: [t.moveYes, t.upLater] })) !== 0) return;
  // what was here stays in update-backups
  linkBackup(deck.store.data(), "before-move");
  const keepTwitch = { token: deck.store.twitch.token, refresh: deck.store.twitch.refresh, login: deck.store.twitch.login };
  if (!deck.store.importData({ ...m.data, twitch: { ...(m.data.twitch || {}), ...keepTwitch } })) { await showPopup({ title: t.moveTitle, text: t.moveBad, buttons: [t.dataOk] }); return; }
  if (m.data.hotkeys) for (const w of ["plus", "minus"]) deck.store.setHotkey(w, m.data.hotkeys[w] || null);
  Object.assign(config, m.settings);
  config.sounds = {};
  for (const [id, x] of Object.entries(m.sounds)) {
    try { config.sounds[id] = { ext: saveSoundData(dir, id, x.ext, Buffer.from(String(x.b64), "base64")), v: Date.now() }; } catch (e) { log("warn", "move sound", e); }
  }
  saveConfig();
  await deck.store.flush();
  log("info", "moved data loaded, restarting");
  quitting = true;
  setTimeout(() => { app.relaunch(); app.exit(0); }, 600);
}

async function discordTest() {
  let ok = false;
  try {
    const img = await stats.webContents.executeJavaScript(`(function(){var c=document.getElementById("sumCv");return c&&c.width?c.toDataURL("image/png"):""})()`);
    const m = /^data:image\/png;base64,(.+)$/.exec(img || "");
    ok = !!(m && config.discord && (await postDiscord(config.discord, Buffer.from(m[1], "base64"), T().discordTest)));
  } catch (e) { log("warn", "discord test", e); }
  toSettings("discordTested", ok);
}

// ---------- autostart ----------

// the portable .exe unpacks itself to a temp folder on every start, so Windows must start the .exe itself
const loginOpts = () => ({ args: ["--hidden"], ...(process.env.PORTABLE_EXECUTABLE_FILE ? { path: process.env.PORTABLE_EXECUTABLE_FILE } : {}) });
function autostart() {
  try { return app.getLoginItemSettings(loginOpts()).openAtLogin; } catch { return false; }
}
function setAutostart(on) {
  try { app.setLoginItemSettings({ openAtLogin: on, ...loginOpts() }); } catch (e) { log("warn", "autostart", e); }
  deck.pushState();
  updateTray();
}

// ---------- window ----------

function layout() {
  if (!win) return;
  const { width, height } = win.getContentBounds();
  const compact = !!config.compact;
  const sw = compact ? width : config.sideCollapsed ? SIDE_MIN : SIDE_W;
  side.setBounds({ x: 0, y: 0, width: sw, height });
  const main = { x: sw, y: 0, width: compact ? 0 : Math.max(0, width - sw), height };
  stats.setVisible(!compact && !settingsOpen);
  stats.setBounds(main);
  settings.setVisible(!compact && settingsOpen);
  settings.setBounds(main);
}

/** Settings is its own page in the stats area (like Windows 11 Settings); the stats page stays loaded underneath. */
function showSettings(on) {
  settingsOpen = on;
  if (on && config.compact) setCompact(false);
  layout();
  if (on) settings.webContents.focus();
  deck.pushState();
}

function isAppUrl(url) {
  return url.startsWith(deck.statsUrl("/"));
}

function guardLinks(wc) {
  // links to other sites (Twitch, guides, the OBS test page) open in the normal browser
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    if (wc === stats.webContents && isAppUrl(url)) return;
    e.preventDefault();
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
  });
}

function createWindow(hidden) {
  const b = config.bounds || {};
  win = new BaseWindow({
    width: config.compact ? SIDE_W + 16 : b.width || 1360,
    height: b.height || 860,
    x: b.x, y: b.y,
    minWidth: config.compact ? 266 : 900,
    minHeight: 560,
    backgroundColor: themeOf(config).bg,
    title: "Fortnite Chest Counter",
    icon: path.join(ASSETS, "icon.png"),
    autoHideMenuBar: true,
    show: false,
  });
  win.setMenu?.(null);
  side = new WebContentsView({
    webPreferences: { preload: path.join(ROOT, "src", "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  stats = new WebContentsView({
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, autoplayPolicy: "no-user-gesture-required", backgroundThrottling: false },
  });
  side.setBackgroundColor(themeOf(config).side);
  stats.setBackgroundColor(themeOf(config).bg);
  win.contentView.addChildView(side);
  settings = new WebContentsView({
    webPreferences: { preload: path.join(ROOT, "src", "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  settings.setBackgroundColor(themeOf(config).bg);
  win.contentView.addChildView(stats);
  win.contentView.addChildView(settings);
  guardLinks(side.webContents);
  guardLinks(stats.webContents);
  guardLinks(settings.webContents);
  side.webContents.loadFile(path.join(ROOT, "src", "deck.html"));
  settings.webContents.loadFile(path.join(ROOT, "src", "settings.html"));
  settings.webContents.on("did-finish-load", () => deck.pushState());
  for (const v of [side, stats, settings]) v.webContents.on("did-finish-load", () => { saverKeys.delete(v.webContents); applySaver(); });
  stats.webContents.loadURL(deck.statsUrl("/"));
  stats.webContents.on("did-fail-load", () => setTimeout(() => stats.webContents.loadURL(deck.statsUrl("/")), 1500));
  layout();
  win.on("resize", layout);
  if (config.maximized) win.maximize();
  const remember = () => {
    if (!win.isMaximized() && !win.isMinimized() && !config.compact) config.bounds = win.getBounds();
    config.maximized = win.isMaximized();
    saveConfig();
  };
  win.on("resized", remember);
  win.on("moved", remember);
  win.on("close", (e) => {
    remember();
    if (quitting) return;
    // closing keeps the app in the tray: hotkeys, overlay and Twitch go on working
    e.preventDefault();
    win.hide();
    if (!config.trayHint && Notification.isSupported()) {
      config.trayHint = true;
      saveConfig();
      new Notification({ title: "Fortnite Chest Counter", body: T().trayHint, icon: path.join(ASSETS, "icon.png") }).show();
    }
  });
  if (!hidden) win.show();
  win.on("show", () => { showDataCheck(); showNews(); });
  showDataCheck();
  showNews();
}

function showWindow() {
  if (!win) createWindow(false);
  if (config.compact && showWindow.stats) setCompact(false);
  showWindow.stats = false;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// ---------- first start: a short guide ----------
function openWelcome() {
  if (welcome) { welcome.show(); welcome.focus(); return; }
  welcome = new BrowserWindow({
    parent: win || undefined, width: 640, height: 580, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
    title: "Fortnite Chest Counter", icon: path.join(ASSETS, "icon.png"), backgroundColor: themeOf(config).bg, autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(ROOT, "src", "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  welcome.setMenu(null);
  welcome.loadFile(path.join(ROOT, "src", "welcome.html"));
  welcome.once("ready-to-show", () => welcome?.show());
  welcome.on("closed", () => {
    welcome = null;
    if (!config.welcomeDone) { config.welcomeDone = true; saveConfig(); }
  });
}

// ---------- after an update: what's new (once per version) ----------

let newsPending = false;
/** Remembers the version that last ran; an update to a version with notes shows them once the window is visible. */
function checkNews() {
  const v = app.getVersion();
  newsPending = !firstRun && config.lastVersion !== v && !!NEWS[v];
  if (config.lastVersion !== v) { config.lastVersion = v; saveConfig(); }
}
/** A damaged data.json was replaced at start: say what was restored (once the window is visible). */
async function showDataCheck() {
  if (!dataCheck?.broken || !win?.isVisible()) return;
  const d = dataCheck, t = T();
  dataCheck = null;
  const r = await showPopup({ title: t.dataTitle, text: t.dataText[d.from](d.backup ? path.basename(d.backup) : ""), detail: t.dataKept(path.basename(d.broken)), buttons: [t.dataOk, t.dataFolder] });
  if (r === 1) shell.showItemInFolder(d.broken);
}
/** Settings → About: every version's notes, newest first. */
function showChangelog() {
  const cs = deck.isCs(), t = T();
  const all = { ...HISTORY, ...NEWS };
  const items = Object.keys(all).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })).flatMap((v) => ["## " + t.changelogV(v), ...all[v][cs ? "cs" : "en"]]);
  showPopup({ title: t.changelogTitle, items, buttons: [t.newsOk] });
}
function showNews() {
  if (!newsPending || !win?.isVisible()) return;
  newsPending = false;
  const cs = deck.isCs(), v = app.getVersion();
  showPopup({ title: T().newsTitle(v), items: NEWS[v][cs ? "cs" : "en"], buttons: [T().newsOk] });
}

// ---------- report a bug ----------

const ISSUES = "https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues/new";
const SUPPORT_MAIL = "innoxgamescz@gmail.com";
/** Writes the report into the data folder, shows it, and offers GitHub or e-mail to send it. */
async function reportBug() {
  const t = T(), v = app.getVersion();
  const file = path.join(dir, "logs", `bug-report-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.txt`);
  try {
    fs.writeFileSync(file, bugReport({ version: v, electron: process.versions.electron, logFile, config, lang: deck.isCs() ? "cs" : "en", port: deck.server.port }));
  } catch (e) {
    log("error", "bug report", e);
    dialog.showMessageBox(win, { type: "error", title: "Fortnite Chest Counter", message: t.bugFail, detail: String(e.message || e) });
    return;
  }
  log("info", "bug report " + path.basename(file));
  const r = await showPopup({ title: t.bugTitle, text: t.bugText, detail: t.bugDetail(SUPPORT_MAIL), buttons: [t.bugGithub, t.bugMail, t.bugClose] });
  if (r === 2) return;
  shell.showItemInFolder(file);
  const subject = `Bug report ${v}`;
  if (r === 0) shell.openExternal(`${ISSUES}?title=${encodeURIComponent(subject)}&body=${encodeURIComponent(t.bugBody(v, path.basename(file)))}`);
  else shell.openExternal(`mailto:${SUPPORT_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(t.bugBody(v, path.basename(file)))}`);
}

// ---------- friends' leaderboards (1.6, opt-in) ----------

// The anonymous Firebase account (a random id + its sign-in token) is kept encrypted by Windows when it can be.
function friendsSession() {
  const s = config.friends.session;
  if (!s || typeof s.uid !== "string") return null;
  try {
    if (s.enc) return safeStorage.isEncryptionAvailable() ? { uid: s.uid, refresh: safeStorage.decryptString(Buffer.from(s.enc, "base64")) } : null;
    return typeof s.refresh === "string" ? { uid: s.uid, refresh: s.refresh } : null;
  } catch (e) {
    log("warn", "friends session", e);
    return null;
  }
}
function keepFriendsSession(s) {
  try {
    config.friends.session = safeStorage.isEncryptionAvailable()
      ? { uid: s.uid, enc: safeStorage.encryptString(s.refresh).toString("base64") }
      : { uid: s.uid, refresh: s.refresh };
  } catch { config.friends.session = { uid: s.uid, refresh: s.refresh }; }
  saveConfig();
}
const myFriendStats = (name) => friendStats(deck.store, name);
// the leaderboard page (src/friends.html) is served by the stats server and talks to it over HTTP
setHost({
  friends: () => friends && {
    payload: () => { const st = friends.state(); return { ...st, me: myFriendStats(st.name), stream: !!config.streamMode, theme: themeOf(config), lang: deck.isCs() ? "cs" : "en" }; },
    command: friendsCommand,
    watch: (on) => friends.watch(on),
    badges: () => friends.state().badges,
    summary: () => challengeSummary(friends.board, friends.api.uid),
  },
});
// new seasons come from seasons.json on GitHub (once a day), so they show without an app update
async function refreshSeasons() {
  const list = await fetchSeasonFeed();
  if (!list) return;
  if (JSON.stringify(list) === JSON.stringify(config.seasonFeed)) return;
  config.seasonFeed = list;
  saveConfig();
  setSeasonFeed(list);
  deck.server.broadcast();
  log("info", `season list from GitHub: ${list.length} seasons`);
}
setTimeout(refreshSeasons, 15000);
setInterval(refreshSeasons, 24 * 3600000);

function startFriends() {
  friends = new FriendsHub({
    // tests run against the local Firebase emulator: CHESTCOUNTER_FIREBASE_EMULATOR=127.0.0.1:8085,127.0.0.1:9099
    cfg: process.env.CHESTCOUNTER_FIREBASE_EMULATOR
      ? (([emulator, authEmulator]) => ({ ...FIREBASE, projectId: "demo-cc", emulator, authEmulator }))(process.env.CHESTCOUNTER_FIREBASE_EMULATOR.split(","))
      : FIREBASE,
    conf: config.friends,
    save: saveConfig,
    session: friendsSession(),
    onSession: keepFriendsSession,
    stats: myFriendStats,
    log: { warn: (m) => log("warn", m), info: (m) => log("info", m) },
    // last week's winner of a group, once a week (the leaderboard also shows it with a crown)
    notify: (x) => {
      if (x.kind !== "winner") return;
      const t = T(), title = t.winnerTitle(x.group), body = x.me ? t.winnerMe(x.n) : t.winnerBody(x.names.join(", "), x.n);
      addNotice("winner", title, body);
      if (Notification.isSupported()) new Notification({ title, body, icon: ICON, silent: inQuiet(config.quiet) }).show();
    },
    onState: (st) => {
      deck.server.friendsBroadcast();
      // badges show in the stats page's Profile
      const bk = JSON.stringify(st.badges);
      if (bk !== startFriends.badges) { startFriends.badges = bk; deck.server.broadcast(); }
      // the side panel only shows whether sharing is on
      const on = st.groups.length > 0;
      if (on !== startFriends.on) { startFriends.on = on; deck.pushState(); }
    },
  });
  startFriends.on = friends.on;
  friends.changed(); // fresh numbers for the groups shortly after start
  // a look at the open group now and then, so last week's winner and won badges show up without opening it
  setTimeout(() => friends.on && friends.refresh(), 30000);
  setInterval(() => friends.on && friends.refresh(), 3 * 3600000);
}
function friendsCommand(p) {
  if (!friends || !p || typeof p !== "object") return;
  const c = p.cmd;
  if (c === "name") friends.setName(p.name);
  else if (c === "create") { if (p.name !== undefined) friends.setName(p.name); friends.create(p.group); }
  else if (c === "join") { if (p.name !== undefined) friends.setName(p.name); friends.join(p.code); }
  else if (c === "select") friends.select(String(p.code || ""));
  else if (c === "refresh") friends.refresh();
  else if (c === "leave") friends.leave(String(p.code || ""));
  else if (c === "leaveAll") friends.leaveAll();
  else if (c === "kick") friends.kick(String(p.code || ""), String(p.uid || ""));
  else if (c === "duel") friends.duel(String(p.uid || ""));
  else if (c === "duelCancel") friends.cancelDuel(String(p.id || ""));
  else if (c === "rename") friends.renameGroup(String(p.code || ""), p.name);
}
function openFriends() {
  if (friendsWin) { friendsWin.show(); friendsWin.focus(); return; }
  friendsWin = new BrowserWindow({
    width: 860, height: 660, minWidth: 680, minHeight: 520,
    title: "Fortnite Chest Counter", icon: path.join(ASSETS, "icon.png"), backgroundColor: themeOf(config).bg, autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  friendsWin.setMenu(null);
  guardLinks(friendsWin.webContents);
  // the page loads the leaderboard while it is open (its live connection to the stats server)
  friendsWin.loadURL(deck.statsUrl("/friends"));
  friendsWin.once("ready-to-show", () => friendsWin?.show());
  friendsWin.on("closed", () => { friendsWin = null; });
}

/** Drop spots used lately (newest first, 12), offered in the side panel's drop spot field. */
function recentSpots(games) {
  const out = [];
  for (let i = games.length - 1; i >= 0 && out.length < 12; i--) if (games[i].spot && !out.includes(games[i].spot)) out.push(games[i].spot);
  return out;
}

// ---------- Fortnite started: bring the app up ----------
// Only the Windows process list is read (tasklist), like Task Manager does. The game, its files and its
// memory are never touched, so this stays clear of Easy Anti-Cheat.
const GAME_EXE = "FortniteClient-Win64-Shipping.exe";
let gameRunning = null, playSince = 0;
function watchGame() {
  if (process.platform !== "win32") return;
  const check = () => {
    if (!config.openWithGame && !config.endOfPlay && !config.saver) { if (gameRunning) { gameRunning = null; applySaver(); } playSince = 0; return; }
    execFile("tasklist", ["/FI", `IMAGENAME eq ${GAME_EXE}`, "/FO", "CSV", "/NH"], { windowsHide: true, timeout: 8000 }, (err, out) => {
      if (err) return;
      const on = String(out).toLowerCase().includes(GAME_EXE.toLowerCase());
      if (on && gameRunning === false && config.openWithGame) onGameStart();
      if (on && !playSince) playSince = gameStart();
      if (!on && gameRunning && playSince && config.endOfPlay) onGameEnd(playSince);
      if (!on) playSince = 0;
      const changed = gameRunning !== on;
      gameRunning = on;
      if (changed) applySaver();
    });
  };
  check();
  setInterval(check, 10000);
}
// low-resource mode: while Fortnite runs, the main window drops its animations and effects.
// The mini window is left exactly as it is.
const SAVER_CSS = "*,*::before,*::after{animation:none!important;transition:none!important;backdrop-filter:none!important}";
const saverKeys = new WeakMap();
async function saverOn(wc, on) {
  if (!wc || wc.isDestroyed()) return;
  const k = saverKeys.get(wc);
  if (on && !k) { saverKeys.set(wc, "…"); saverKeys.set(wc, await wc.insertCSS(SAVER_CSS)); }
  else if (!on && k) { saverKeys.delete(wc); if (k !== "…") await wc.removeInsertedCSS(k); }
}
function applySaver() {
  const on = !!config.saver && !!gameRunning;
  for (const v of [side, stats, settings]) if (v) saverOn(v.webContents, on).catch((e) => log("warn", "saver", e));
}
/** When this play started: the running game's start if it began earlier (the app was opened mid-game), else now. */
function gameStart() {
  const now = Date.now(), g = deck.store.gameStart;
  return g > 0 && g < now && now - g < 6 * 3600000 ? g : now;
}
/** Fortnite closed: save the running game and show how the evening went. */
async function onGameEnd(since) {
  const saved = deck.store.game > 0 ? deck.store.game : 0;
  if (saved) deck.store.endGame();
  const sum = eveningSummary(deck.store.games, deck.store.treasures, since, Date.now());
  log("info", "Fortnite closed", saved ? `game saved (${saved})` : "", sum ? `${sum.games} games, ${sum.chests} chests` : "no games");
  if (!sum) return;
  const t = T(), cs = deck.isCs();
  addNotice("evening", t.endTitle, t.endText(sum));
  const drops = Object.entries(sum.treasures).map(([id, n]) => { const c = TREASURES.find((x) => x.id === id); return `${c.icon} ${cs ? c.scs : c.sen}${n > 1 ? " ×" + n : ""}`; });
  showWindow();
  await showPopup({
    title: t.endTitle,
    text: t.endText(sum),
    detail: [drops.length ? t.endDrops + " " + drops.join(", ") : t.endNoDrops, saved ? t.endSaved(saved) : ""].filter(Boolean).join(" "),
    buttons: [t.endOk],
  });
}

function onGameStart() {
  log("info", "Fortnite started");
  // shown without taking the focus away from the game
  if (!win) createWindow(true);
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.showInactive();
  if (config.mini) mini.open();
}

function openInBrowser() {
  shell.openExternal(deck.statsUrl("/"));
}
function copyOverlay() {
  clipboard.writeText(deck.statsUrl("/overlay"));
}

// ---------- tray ----------

function updateTray(s = deck.state()) {
  if (!tray) return;
  const t = T();
  tray.setToolTip(`Fortnite Chest Counter\n${t.game}: ${s.game} · ${t.today}: ${s.today} · ${t.total}: ${s.total}`);
  if (tray._n !== s.game) {
    tray._n = s.game;
    trayIcon.image(s.game).then((img) => { if (tray && tray._n === s.game && !img.isEmpty()) tray.setImage(img); }).catch((e) => log("warn", "tray icon", e));
  }
  const up = updater.status;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: t.show, click: showWindow },
    { type: "separator" },
    { label: t.plus, click: () => deck.store.add(1) },
    { label: t.minus, click: () => deck.store.add(-1) },
    { label: t.endGame, click: () => deck.store.endGame() },
    { type: "separator" },
    ...(config.profiles.length > 1 ? [{ label: t.profile, submenu: config.profiles.map((p) => ({ label: p.name, type: "radio", checked: p.id === config.profile, click: () => switchProfile(p.id) })) }] : []),
    { label: t.compact, type: "checkbox", checked: !!config.compact, click: (i) => { showWindow(); setCompact(i.checked); } },
    { label: t.mini, type: "checkbox", checked: !!config.mini, click: (i) => { mini.set(i.checked); deck.pushState(); } },
    { type: "separator" },
    { label: t.friends, click: openFriends },
    { label: t.browser, click: openInBrowser },
    { label: t.overlay, click: copyOverlay },
    { label: t.importPlugin, click: () => importFromPlugin(false) },
    { type: "separator" },
    ...(process.platform !== "linux" ? [{ label: t.autostart, type: "checkbox", checked: autostart(), click: (i) => setAutostart(i.checked) }] : []),
    ...(up.state === "ready" ? [{ label: t.updateInstall(up.version), click: () => { quitting = true; updater.install(); } }] : []),
    { label: t.quit, click: () => { quitting = true; app.quit(); } },
  ]));
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(ASSETS, "tray.png"));
  tray = new Tray(img);
  tray.on("click", showWindow);
  tray.on("double-click", showWindow);
  updateTray();
}

// ---------- data from the Stream Deck plugin ----------

/** The plugin's stats page serves a full backup; if the plugin runs, its data can be taken over in one click. */
function fetchPluginBackup() {
  return new Promise((resolve) => {
    const r = http.get({ host: "127.0.0.1", port: PLUGIN_PORT, path: "/api/export?format=json", timeout: 1500 }, (res) => {
      let d = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { d += c; if (d.length > 20_000_000) r.destroy(); });
      res.on("end", () => {
        try {
          const j = JSON.parse(d);
          resolve(j && j.app === "chestcounter" && j.data ? j : null);
        } catch { resolve(null); }
      });
    });
    r.on("timeout", () => r.destroy());
    r.on("error", () => resolve(null));
  });
}

/** Before start (first run): the backup becomes the data file. Later: imported into the running app. */
async function importFromPlugin(beforeStart) {
  const t = T();
  // while this app holds the port itself, the plugin can't be reached there (we would read our own data)
  const b = beforeStart || deck.server.port !== PLUGIN_PORT ? await fetchPluginBackup() : null;
  if (!b) {
    if (!beforeStart) dialog.showMessageBox(win, { type: "info", title: t.importTitle, message: t.importNone });
    return false;
  }
  const n = Number(b.data.total) || 0;
  const r = await dialog.showMessageBox(win?.isVisible() ? win : undefined, {
    type: "question",
    title: t.importTitle,
    message: t.importAsk(n),
    detail: t.importDetail,
    buttons: [t.importYes, t.importNo],
    defaultId: 0,
    cancelId: 1,
  });
  if (r.response !== 0) return false;
  if (beforeStart) {
    writeJson(DATA, b.data);
  } else if (!deck.store.importData(b)) {
    dialog.showMessageBox(win, { type: "error", title: t.importTitle, message: t.importFail });
    return false;
  }
  dialog.showMessageBox(win?.isVisible() ? win : undefined, { type: "info", title: t.importTitle, message: t.importDone, detail: t.pluginOff });
  return true;
}

// ---------- start ----------

app.on("second-instance", showWindow);
app.on("window-all-closed", () => {}); // stays in the tray
app.on("before-quit", () => {
  quitting = true;
  // nothing may wait in the 250 ms save timer when the app closes
  try { deck.store.flush(); } catch {}
  // a downloaded update installs on quit: back up first
  if (updater.status.state === "ready") { try { backupBeforeUpdate(); } catch (e) { log("warn", "backup before update", e); } }
});
app.on("will-quit", () => {
  try { deck.stop(); } catch {}
  try { trayIcon.destroy(); mini.close(); } catch {}
  try { friends?.stop(); } catch {}
  if (backupTimer) { clearTimeout(backupTimer); backupDaily(); }
});

app.whenReady().then(async () => {
  if (process.platform === "win32") app.setAppUserModelId("com.fonko.chestcounter.app");
  // first start: take over the data of a running Stream Deck plugin
  if (firstRun) await importFromPlugin(true).catch((e) => log("warn", "import", e));
  await deck.start();
  startFriends();
  await repaintKeys();
  createTray();
  checkNews();
  createWindow(process.argv.includes("--hidden"));
  if (config.mini) mini.open();
  // the guide is for new users; whoever already has data skips it
  if (!config.welcomeDone) {
    if (firstRun && !process.argv.includes("--hidden")) openWelcome();
    else { config.welcomeDone = true; saveConfig(); }
  }
  backupDaily();
  watchGame();
  updater.start().catch((e) => log("warn", "updater", e)); // always checks; downloads by itself only if allowed
  // only when nothing answers the sync (an old plugin or another program holds the port)
  if (deck.server.port !== PLUGIN_PORT) {
    log("warn", `port ${PLUGIN_PORT} busy, stats on ${deck.server.port}`);
    const t = T();
    dialog.showMessageBox(win?.isVisible() ? win : undefined, { type: "warning", title: "Fortnite Chest Counter", message: t.portBusy, detail: t.portDetail(deck.statsUrl("/overlay")) });
  }
  log("info", `started ${app.getVersion()} on port ${deck.server.port}`);
}).catch((e) => {
  log("error", "start failed", e);
  dialog.showErrorBox("Fortnite Chest Counter", String(e?.stack || e));
  app.exit(1);
});

