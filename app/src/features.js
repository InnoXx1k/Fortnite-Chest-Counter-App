// Extras only the desktop app has: mini window over the game, chest count on the tray icon,
// Windows notifications, daily backups and automatic updates.
import { app, BrowserWindow, Notification, nativeImage, screen } from "electron";
import fs from "node:fs";
import path from "node:path";
import { TREASURES } from "../../src/rewards.js";

// ---------- mini window (always on top) ----------

export class MiniWindow {
  constructor(ctx) {
    this.ctx = ctx; // { config, saveConfig, preload, file, icon, data() }
    this.win = null;
  }

  get on() {
    return !!this.ctx.config.mini;
  }

  set(on) {
    this.ctx.config.mini = !!on;
    this.ctx.saveConfig();
    if (on) this.open();
    else this.close();
  }

  open() {
    if (this.win) return this.win.showInactive();
    const { config } = this.ctx;
    const W = 230, H = 98;
    let b = config.miniBounds;
    // back on screen if the monitor it was on is gone
    if (b && !screen.getAllDisplays().some((d) => b.x >= d.bounds.x - 50 && b.y >= d.bounds.y - 50 && b.x < d.bounds.x + d.bounds.width - 50 && b.y < d.bounds.y + d.bounds.height - 50)) b = null;
    const wa = screen.getPrimaryDisplay().workArea;
    this.win = new BrowserWindow({
      width: W, height: H,
      x: b ? b.x : wa.x + wa.width - W - 24,
      y: b ? b.y : wa.y + 24,
      frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
      skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false,
      title: "Chest Counter mini", icon: this.ctx.icon,
      webPreferences: { preload: this.ctx.preload, contextIsolation: true, sandbox: true },
    });
    this.win.setAlwaysOnTop(true, "screen-saver");
    this.win.setVisibleOnAllWorkspaces?.(true);
    this.clickThrough();
    this.win.loadFile(this.ctx.file);
    this.win.once("ready-to-show", () => this.win?.showInactive());
    this.win.webContents.on("did-finish-load", () => this.update());
    this.win.on("moved", () => { config.miniBounds = this.win.getBounds(); this.ctx.saveConfig(); });
    this.win.on("closed", () => { this.win = null; });
  }

  close() {
    if (this.win) this.win.destroy();
    this.win = null;
  }

  /** Click-through: clicks go to the game under the window (it can't be dragged meanwhile). */
  clickThrough() {
    if (this.win) this.win.setIgnoreMouseEvents(!!this.ctx.config.miniClick);
  }

  update() {
    if (this.win && !this.win.webContents.isDestroyed()) this.win.webContents.send("mini", this.ctx.data());
  }

  /** The mini page measures its content and asks for a fitting size (only the mini page may). */
  resize(sender, w, h) {
    if (!this.win || this.win.webContents !== sender) return;
    const W = Math.round(Math.min(420, Math.max(120, w || 0))), H = Math.round(Math.min(260, Math.max(64, h || 0)));
    const b = this.win.getBounds();
    if (b.width === W && b.height === H) return;
    // a window sitting at the right edge of the screen grows to the left
    const wa = screen.getDisplayMatching(b).workArea;
    const right = b.x + b.width >= wa.x + wa.width - 60;
    this.win.setBounds({ x: right ? b.x + b.width - W : b.x, y: b.y, width: W, height: H });
  }

  flash(color, label) {
    if (this.win && !this.win.webContents.isDestroyed()) this.win.webContents.send("miniFlash", color, label);
  }
}

// ---------- tray icon with the chest count ----------

/** Draws the count of the current game on the tray icon. Uses a hidden canvas page (no extra libraries). */
export class TrayIcon {
  constructor() {
    this.win = null;
    this.ready = null;
    this.cache = new Map();
  }

  _page() {
    if (this.ready) return this.ready;
    this.win = new BrowserWindow({ show: false, width: 64, height: 64, webPreferences: { offscreen: true, sandbox: true, contextIsolation: true } });
    const html = `<canvas id=c width=64 height=64></canvas><script>
function draw(n,big){var c=document.getElementById("c"),s=big?64:32;c.width=c.height=s;var x=c.getContext("2d"),k=s/32;
x.clearRect(0,0,s,s);var g=x.createLinearGradient(0,0,0,s);g.addColorStop(0,"#ffe27a");g.addColorStop(1,"#e0a21b");
x.fillStyle=g;x.beginPath();x.roundRect(1*k,1*k,30*k,30*k,7*k);x.fill();x.lineWidth=2*k;x.strokeStyle="#8a5a00";x.stroke();
var t=String(n);if(n>=10000)t=Math.floor(n/1000)+"k";var f=t.length<=2?22:t.length===3?16:12;
x.fillStyle="#2b1a00";x.font="900 "+f*k+"px Arial, sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(t,16*k,17*k);
return c.toDataURL("image/png")}</script>`;
    this.ready = this.win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
    return this.ready;
  }

  async image(n) {
    n = Math.max(0, Number(n) || 0);
    if (this.cache.has(n)) return this.cache.get(n);
    await this._page();
    const [small, big] = await Promise.all([this.win.webContents.executeJavaScript(`draw(${n},false)`), this.win.webContents.executeJavaScript(`draw(${n},true)`)]);
    const img = nativeImage.createEmpty();
    img.addRepresentation({ scaleFactor: 1, dataURL: small });
    img.addRepresentation({ scaleFactor: 2, dataURL: big });
    if (this.cache.size > 50) this.cache.clear();
    this.cache.set(n, img);
    return img;
  }

  destroy() {
    if (this.win) this.win.destroy();
  }
}

// ---------- Windows notifications ----------

/** [title, body] pairs for a store change: milestones, records and rare treasures. */
export function noticesFor(info, t) {
  const out = [];
  for (const e of info.events || []) {
    if (e.kind === "milestone") out.push([t.nMilestone(e.n), t.nMilestoneSub]);
    else if (e.kind === "record") out.push(t.nRecord(e.rec || "game", e.n, e.prev));
  }
  if (info.treasure) {
    const c = TREASURES.find((x) => x.id === info.treasure);
    if (c?.rare) out.push(t.nTreasure(c));
  }
  return out;
}

/** Windows notifications (quiet hours: without a sound). */
export function notifyAll(list, icon, silent) {
  if (!Notification.isSupported()) return;
  for (const [title, body] of list) new Notification({ title, body, icon, silent: !!silent }).show();
}

// ---------- notification center (in the app) ----------

export const MAX_NOTICES = 50;
/** Adds a notice to the list (newest first), keeps the last 50. kind: record | milestone | treasure | winner | mod | evening | update */
export function pushNotice(list, kind, title, body, now = Date.now()) {
  const n = { t: now, kind: String(kind).slice(0, 12), title: String(title || "").slice(0, 120), body: String(body || "").slice(0, 240) };
  const out = [n, ...(Array.isArray(list) ? list : [])].filter((x) => x && Number(x.t) > 0);
  return out.slice(0, MAX_NOTICES);
}

// ---------- daily backups ----------

export const defaultBackupDir = () => path.join(app.getPath("documents"), "Fortnite Chest Counter", "Backups");

// ---------- automatic updates ----------

/** Only an installed app (setup .exe) can update itself; the zip / portable versions just say so. */
export function canUpdate() {
  return app.isPackaged && process.platform === "win32" && fs.existsSync(path.join(process.resourcesPath, "app-update.yml"));
}

/** 1.2.10 > 1.2.9 */
export function newer(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
}

/**
 * Installed app (setup .exe): electron-updater downloads and installs. ctx.ask*() show the pop-ups,
 * ctx.beforeInstall() saves the data and makes a backup right before the installer runs.
 * Zip / portable: only reads the version on GitHub and points to the download page.
 */
export class Updater {
  constructor(ctx) {
    this.ctx = ctx; // { log, onStatus, feed, auto(), askDownload(v), askInstall(v), askManual(v), beforeInstall() }
    this.status = { state: canUpdate() ? "idle" : "unsupported" };
    this.u = null;
    this.timer = null;
    this.asked = new Set(); // one pop-up per version and run
    this.installWhenReady = false;
  }

  _set(s) {
    this.status = s;
    this.ctx.onStatus(s);
  }

  async start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.check(), 6 * 3600 * 1000);
    if (!canUpdate()) {
      setTimeout(() => this.checkManual(), 4000);
      return;
    }
    const { autoUpdater } = await import("electron-updater");
    this.u = autoUpdater;
    // never downloads on its own: the pop-up comes first, as soon as a new version is found
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.logger = { info: () => {}, warn: (m) => this.ctx.log("warn", "update " + m), error: (m) => this.ctx.log("warn", "update " + m), debug: () => {} };
    autoUpdater.on("checking-for-update", () => { if (this.status.state !== "downloading") this._set({ state: "checking" }); });
    autoUpdater.on("update-not-available", () => this._set({ state: "latest", at: Date.now() }));
    autoUpdater.on("update-available", async (i) => {
      this._set({ state: "available", version: i.version });
      if (this.asked.has("d" + i.version)) return;
      this.asked.add("d" + i.version);
      if (await this.ctx.askDownload(i.version)) this.download(true);
      // "Later": with automatic updates on, it downloads quietly and installs when the app closes
      else if (this.ctx.auto()) this.download(false);
    });
    autoUpdater.on("download-progress", (p) => this._set({ state: "downloading", version: this.status.version, pct: Math.round(p.percent || 0) }));
    autoUpdater.on("update-downloaded", (i) => {
      this._set({ state: "ready", version: i.version });
      if (this.installWhenReady) this.install(); // the user already said yes
    });
    autoUpdater.on("error", (e) => { this.ctx.log("warn", "update", e); if (this.status.state !== "ready") this._set({ state: "error" }); });
    setTimeout(() => this.check(), 3000);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  setAuto(on) {
    if (on && this.status.state === "available") this.download(false);
  }

  check() {
    if (!canUpdate()) return this.checkManual();
    if (!this.u || ["ready", "downloading"].includes(this.status.state)) return;
    this.u.checkForUpdates().catch((e) => { this.ctx.log("warn", "update check", e); this._set({ state: "error" }); });
  }

  download(install) {
    if (!this.u) return;
    this.installWhenReady = !!install;
    this._set({ state: "downloading", version: this.status.version, pct: 0 });
    this.u.downloadUpdate().catch((e) => { this.ctx.log("warn", "update download", e); this._set({ state: "error" }); });
  }

  /** Zip / portable: compare with latest.yml on GitHub. */
  async checkManual() {
    try {
      const r = await fetch(this.ctx.feed + "/latest.yml", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const v = (/^version:\s*['"]?([\d.]+)/m.exec(await r.text()) || [])[1];
      if (!v) throw new Error("no version");
      if (!newer(v, app.getVersion())) return this._set({ state: "latest", at: Date.now(), manual: true });
      this._set({ state: "manual", version: v });
      if (this.asked.has("m" + v)) return;
      this.asked.add("m" + v);
      await this.ctx.askManual(v);
    } catch (e) {
      this.ctx.log("warn", "update check (zip)", e);
      this._set({ state: "error", manual: true });
    }
  }

  async install() {
    if (!this.u || this.status.state !== "ready") return;
    try { await this.ctx.beforeInstall(); } catch (e) { this.ctx.log("warn", "before update", e); }
    this.u.quitAndInstall(false, true);
  }
}
