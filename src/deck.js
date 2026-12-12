import { Store } from "./state.js";
import { HotkeyListener } from "./hotkeys.js";
import { StatsServer } from "./server.js";
import { counterSvg, svgDataUrl, celebrateSvg, treasureSvg, chestTier } from "./image.js";
import { levelFor, TREASURES } from "./rewards.js";
import { PressTracker } from "./press.js";
import { effectiveLang } from "./lang.js";
import { Twitch } from "./twitch.js";
import { host } from "./host.js";

/**
 * Everything the keys do, without knowing what a key is. The Stream Deck plugin hands in its
 * real keys, the desktop app its on-screen ones. A key is { id, setImage(dataUrl), showAlert(), showOk() }.
 *
 * opts.counterKeys()  -> the chest counter keys shown right now
 * opts.treasureKeys() -> the treasure keys shown right now
 * opts.treasureOf(key) -> treasure id of a treasure key ("gizmo", "shop", ...)
 * opts.openUrl(url)   -> shows the stats page
 * opts.onState(state) -> the settings panel's data changed (piState())
 * opts.loadHotkeys    -> optional loader for the Windows key reader (see hotkeys.js)
 */
export class Deck {
  constructor(opts) {
    this.o = opts;
    this.store = new Store();
    this.server = new StatsServer(this.store);
    this.twitch = new Twitch(this.store, {
      lang: () => (this.isCs() ? "cs" : "en"),
      treasures: TREASURES,
      level: () => levelFor(this.store.xp).level,
      log: (m, e) => host.log.warn(m, e),
    });
    this.server.setTwitch(this.twitch);
    this.presses = new PressTracker(Number(process.env.CHEST_HOLD_MS) || 700);
    // Tap +1 = one chest. Hold +1 = end the game (saved separately). Tap -1 = take one back.
    this.hotkeys = new HotkeyListener((msg) => {
      const [tag, edge] = msg.split(" ");
      if (tag === "PLUS") {
        if (edge === "D") this._plusDown("hk:plus");
        else this.presses.up("hk:plus");
      } else if (edge === "D") this.store.add(-1);
    }, opts.loadHotkeys);
    this.lastImage = new Map(); // key id -> what it shows
    this.treasureImg = new Map(); // key id -> what it shows
    this.animating = new Set(); // key ids that show the drop celebration right now
    this.evQueue = Promise.resolve();

    this.store.onChange((info) => {
      this.paintAll();
      this.paintTreasures();
      for (const e of info.events || (info.event ? [info.event] : [])) this.evQueue = this.evQueue.then(() => this._celebrateEvent(e)).catch(() => {});
      try { this.twitch.onChange(info); } catch (e) { host.log.warn("twitch", e); }
      // a new achievement, finished quest or logged treasure flashes a check mark on the key
      if (info.treasure) this._celebrate(info.treasure).catch(() => {});
      else if (info.rewards?.length || info.ended) for (const a of this.o.counterKeys()) a.showOk().catch(() => {});
      if (info.hotkeys) this.hotkeys.update(this.store.hotkeys);
      this.pushState();
    });
  }

  async start() {
    await this.store.load();
    await this.server.start();
    this.hotkeys.update(this.store.hotkeys);
    await this.paintAll();
    await this.paintTreasures();
    this.twitch.start();
    this.pushState();
  }

  stop() {
    this.presses.clear();
    this.hotkeys.stop();
    this.twitch.stop();
    this.server.stop();
  }

  isCs() {
    return effectiveLang(this.store) === "cs";
  }

  statsUrl(path = "/") {
    return `http://127.0.0.1:${this.server.port}${path}`;
  }

  async openStats() {
    if (!this.server.port) await this.server.start();
    await this.o.openUrl(this.statsUrl());
  }

  // ---- chest counter key ----

  _plusDown(src) {
    this.presses.down(src, () => this.store.add(1), () => this._finishGame());
  }

  _finishGame() {
    // a saved game flashes OK through store.onChange (also when saved from the dashboard)
    if (!this.store.endGame()) for (const a of this.o.counterKeys()) a.showAlert().catch(() => {});
  }

  counterDown(key) {
    this._plusDown("sd:" + key.id);
  }

  counterUp(key) {
    this.presses.up("sd:" + key.id);
  }

  /** A key (re)appeared: paint it from scratch. */
  async counterShown(key) {
    this.lastImage.delete(key.id);
    await this.paint(key);
  }

  counterHidden(key) {
    this.lastImage.delete(key.id);
  }

  async paint(key) {
    if (!this.store._loaded || this.animating.has(key.id)) return;
    const n = this.store.game;
    const tier = chestTier(levelFor(this.store.xp).level);
    const k = n + ":" + tier;
    if (this.lastImage.get(key.id) === k) return;
    this.lastImage.set(key.id, k);
    await key.setImage(svgDataUrl(counterSvg(n, tier)));
  }

  async paintAll() {
    for (const a of this.o.counterKeys()) await this.paint(a);
  }

  /** Plays the drop celebration on every counter key, then shows the count again. */
  async _celebrate(id) {
    const cat = TREASURES.find((c) => c.id === id);
    if (!cat) return;
    await this._flashKeys(cat.color, (cat.scs || cat.cs).toUpperCase(), cat.rare ? 24 : 10, !!cat.rare);
  }

  /** New best game or a milestone total: a gold flash on the counter keys. */
  _celebrateEvent(e) {
    const n = String(e.n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    const cs = this.isCs();
    const RL = cs ? { game: "REKORD", day: "DEN", week: "TÝDEN", loot: "POKLADY", pace: "TEMPO" } : { game: "RECORD", day: "DAY", week: "WEEK", loot: "LOOT", pace: "PACE" };
    const v = e.rec === "pace" ? String(e.n).replace(".", cs ? "," : ".") : n;
    const label = e.kind === "record" ? RL[e.rec || "game"] + " " + v : n + "!";
    return this._flashKeys("#facc15", label, 18, true);
  }

  async _flashKeys(color, label, frames, rare) {
    const keys = [...this.o.counterKeys()].filter((a) => !this.animating.has(a.id));
    for (const a of keys) this.animating.add(a.id);
    for (let f = 0; f < frames; f++) {
      const img = svgDataUrl(celebrateSvg(color, label, f, rare));
      for (const a of keys) a.setImage(img).catch(() => {});
      await new Promise((r) => setTimeout(r, 120));
    }
    for (const a of keys) {
      this.animating.delete(a.id);
      this.lastImage.delete(a.id);
      await this.paint(a);
    }
  }

  // ---- treasure keys: tap = log that treasure in the current game, hold = take the last one back ----

  _treasure(key) {
    const id = this.o.treasureOf(key);
    return TREASURES.find((c) => c.id === id) || TREASURES.find((c) => c.id === "gizmo");
  }

  async paintTreasure(key) {
    if (!this.store._loaded) return;
    const store = this.store;
    const cat = this._treasure(key);
    const found = store.treasures.filter((x) => x.id === cat.id).length;
    const cs = this.isCs();
    let count, sub = "";
    if (cat.token) count = found ? (cs ? "PADL" : "GOT IT") : (cs ? "NEPADL" : "NOT YET");
    else if (cat.items) count = `${found} / ${cat.items}`;
    else count = "×" + found;
    const full = !!cat.items && found >= cat.items;
    const label = (cs ? cat.scs || cat.cs : cat.sen || cat.en).toUpperCase();
    const n = store.odds[cat.id] || cat.odds;
    const odds = "1:" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    const k = [cat.id, count, full, label, odds].join("|");
    if (this.treasureImg.get(key.id) === k) return;
    this.treasureImg.set(key.id, k);
    await key.setImage(svgDataUrl(treasureSvg(cat.color, label, count, sub, full, odds)));
  }

  async paintTreasures() {
    for (const a of this.o.treasureKeys()) await this.paintTreasure(a);
  }

  /** A treasure key appeared or got another treasure: paint it from scratch. */
  async treasureShown(key) {
    this.treasureImg.delete(key.id);
    await this.paintTreasure(key);
  }

  treasureHidden(key) {
    this.treasureImg.delete(key.id);
  }

  treasureDown(key) {
    const cat = this._treasure(key);
    this.presses.down(
      "tr:" + key.id,
      () => {
        if (!this.store.logTreasure(cat.id)) key.showAlert().catch(() => {});
      },
      () => {
        if (this.store.undoTreasure(cat.id)) key.showOk().catch(() => {});
        else key.showAlert().catch(() => {});
      },
    );
  }

  /** Logs the key's treasure right away (desktop app: left click). */
  treasureLog(key) {
    if (!this.store.logTreasure(this._treasure(key).id)) key.showAlert().catch(() => {});
  }

  /** Takes the key's last treasure back (desktop app: right click). */
  treasureUndo(key) {
    if (this.store.undoTreasure(this._treasure(key).id)) key.showOk().catch(() => {});
    else key.showAlert().catch(() => {});
  }

  treasureUp(key) {
    this.presses.up("tr:" + key.id);
  }

  // ---- settings panel (Stream Deck: property inspector) ----

  state() {
    const store = this.store;
    const snap = store.snapshot();
    return {
      total: store.total,
      game: store.game,
      games: store.games.length,
      today: store.today,
      session: store.session,
      hotkeys: store.hotkeys,
      hotkeyStatus: this.hotkeys.status,
      platform: process.platform,
      port: this.server.port,
      tokens: store.tokens,
      tokenUntil: snap.treasure.tokenUntil,
      treasures: snap.treasure.anyFound,
      level: snap.level.level,
      questsDone: snap.quests.filter((q) => q.done).length,
      questsAll: snap.quests.length,
      lang: effectiveLang(store),
      langSet: store.lang,
    };
  }

  pushState() {
    if (this.o.onState) this.o.onState(this.state());
  }

  /** A command from the settings panel. */
  async command(p = {}) {
    switch (p.cmd) {
      case "setHotkey":
        this.store.setHotkey(p.which, p.hotkey);
        break;
      case "reset":
        this.store.reset();
        break;
      case "openStats":
        await this.openStats();
        break;
      case "lang":
        this.store.setLang(p.lang);
        break;
    }
    this.pushState();
  }
}
