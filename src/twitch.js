/**
 * Optional Twitch chat integration. Off until the streamer connects their own Twitch account.
 *
 * Sign-in uses Twitch's Device Code flow for public apps: no secret and no redirect URL in the plugin.
 * The streamer opens twitch.tv/activate, types the short code, and the plugin gets a token with
 * chat:read + chat:edit only. The token stays in the plugin's local settings, never in backups.
 *
 * Chat goes through Twitch IRC over a secure WebSocket (wss). The bot is the streamer's own account
 * in their own channel. Features (each can be switched off):
 *   - !chests: today / this game / total / last treasure / level
 *   - drop announcements (and records / milestones)
 *   - !tip N: viewers guess in how many chests the next gizmo drops; the closest one wins
 *   - moderator commands (1.7.5): !chest +N/-N, !drop / !undrop, !save, !spot, !note, !tip open/close/reset,
 *     !modlock. Who may: the streamer always, moderators (on by default), VIPs (off), a named list.
 *     Every action is confirmed in chat and kept in a log with Undo (memory only, last 30).
 */

// Built-in Twitch app Client ID (Public client). Left empty on purpose: every streamer creates their
// own Twitch app and pastes its Client ID on the stats page (the guide there walks through it).
export const TWITCH_CLIENT_ID = "";

const SCOPES = "chat:read chat:edit";
const IRC = "wss://irc-ws.chat.twitch.tv:443";
const TIP_WINDOW = 3; // tips are taken until this many chests are opened in the round
const COOLDOWN = 10000;

/** Chat text for a record or milestone event. */
export function eventText(e, cs) {
  if (e.kind !== "record") return cs ? `🎉 Milník: ${fmtN(e.n, cs)}. otevřená chestka!` : `🎉 Milestone: chest #${fmtN(e.n, cs)}!`;
  const n = e.rec === "pace" ? String(e.n).replace(".", cs ? "," : ".") : fmtN(e.n, cs);
  const p = e.rec === "pace" ? String(e.prev).replace(".", cs ? "," : ".") : fmtN(e.prev, cs);
  const T = cs
    ? { game: `🏆 Nový rekord hry: ${n} chestek v jedné hře (předtím ${p})!`, day: `🔥 Denní rekord: dnes už ${n} chestek (předtím ${p})!`, week: `📈 Týdenní rekord: ${n} chestek za tento týden (předtím ${p})!`, loot: `💰 Rekord v pokladech: ${n} pokladů v jedné hře (předtím ${p})!`, pace: `⚡ Nejrychlejší hra: ${n} chestek za minutu (předtím ${p})!` }
    : { game: `🏆 New game record: ${n} chests in one game (was ${p})!`, day: `🔥 Daily record: ${n} chests today (was ${p})!`, week: `📈 Weekly record: ${n} chests this week (was ${p})!`, loot: `💰 Treasure record: ${n} treasures in one game (was ${p})!`, pace: `⚡ Fastest game: ${n} chests per minute (was ${p})!` };
  return T[e.rec || "game"] || T.game;
}

export const DEFAULT_FEATURES = { command: true, drops: true, records: true, bets: false };
export const DEFAULT_MODS = { mods: true, vip: false, list: [] };
const MOD_MAX = 5; // !chest +N at most this many at once
const MOD_LOG = 30;

// words a moderator may use for a treasure in !drop (accents dropped, lower case)
const DROP_WORDS = {
  gold: ["gold", "zlaty", "outfit", "skin"], shop: ["token", "shop", "pirate"], vehicle: ["vehicle", "vozidlo", "auto", "car", "polep", "decal"],
  pickaxe: ["pickaxe", "krumpac", "bling", "batoh", "backbling"], jam: ["jam", "jamtrack", "track"], loading: ["loading", "screen", "loadingscreen"], gizmo: ["gizmo"],
};
const plain = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Treasure id for a word from chat, or "". */
export function dropId(word) {
  const w = plain(word);
  if (!w) return "";
  for (const [id, words] of Object.entries(DROP_WORDS)) if (words.some((x) => w === x || (w.length >= 3 && x.startsWith(w)))) return id;
  return "";
}

/** Who wrote: "broadcaster", "mod", "vip" or "" (from the IRC tags). */
export function chatRole(tags, user, channel) {
  const b = String(tags?.badges || "");
  if (user === channel || /(^|,)broadcaster\//.test(b)) return "broadcaster";
  if (tags?.mod === "1" || /(^|,)moderator\//.test(b)) return "mod";
  if (/(^|,)vip\//.test(b) || tags?.vip === "1") return "vip";
  return "";
}

/** Parses one IRC line: tags, prefix, command, params, trailing text. */
export function parseIrc(line) {
  const m = { tags: {}, prefix: "", command: "", params: [], text: "" };
  let rest = line;
  if (rest.startsWith("@")) {
    const i = rest.indexOf(" ");
    for (const kv of rest.slice(1, i).split(";")) {
      const j = kv.indexOf("=");
      m.tags[j < 0 ? kv : kv.slice(0, j)] = j < 0 ? "" : kv.slice(j + 1).replace(/\\s/g, " ").replace(/\\:/g, ";").replace(/\\\\/g, "\\");
    }
    rest = rest.slice(i + 1);
  }
  if (rest.startsWith(":")) {
    const i = rest.indexOf(" ");
    m.prefix = rest.slice(1, i);
    rest = rest.slice(i + 1);
  }
  const t = rest.indexOf(" :");
  if (t >= 0) { m.text = rest.slice(t + 2); rest = rest.slice(0, t); }
  const parts = rest.split(" ").filter(Boolean);
  m.command = parts.shift() || "";
  m.params = parts;
  return m;
}

const fmtN = (n, cs) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, cs ? " " : ",");

export class Twitch {
  /**
   * store: the Store. opts: { clientId, fetch, WebSocket, lang: () => "cs" | "en", log, treasures, level: () => n }
   */
  constructor(store, opts = {}) {
    this.store = store;
    this.fetch = opts.fetch || globalThis.fetch;
    this.WS = opts.WebSocket || globalThis.WebSocket;
    this.lang = opts.lang || (() => "en");
    this.log = opts.log || (() => {});
    this.treasures = opts.treasures || [];
    this.level = opts.level || (() => 1);
    this.defaultClientId = opts.clientId ?? TWITCH_CLIENT_ID;
    this.state = "off"; // off | login | connecting | connected | error
    this.error = "";
    this.device = null; // { code, url, until }
    this.ws = null;
    this.retry = 0;
    this.last = {}; // command -> time (cooldowns)
    this.round = null; // { start, tips: Map(user -> { n, name }), closed }
    this.listeners = new Set();
    this.modLock = false; // !modlock: moderator commands paused (until the app restarts or it is lifted)
    this.modLog = []; // { id, t, name, text, undo, undone }
    this.onMod = opts.onMod || (() => {});
    this._modSeq = 0;
  }

  get cfg() {
    return this.store.twitch;
  }
  get clientId() {
    return this.cfg.clientId || this.defaultClientId || "";
  }
  get cs() {
    // chat language: chosen on the page (cs/en), otherwise the Stream Deck language
    const l = this.cfg.lang;
    return l === "cs" || l === "en" ? l === "cs" : this.lang() === "cs";
  }

  onStatus(fn) {
    this.listeners.add(fn);
  }
  _status() {
    for (const fn of this.listeners) try { fn(); } catch {}
  }

  /** What the dashboard may see (never the token). */
  view() {
    const c = this.cfg;
    const wins = Object.entries(c.wins || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n }));
    return {
      state: this.state,
      error: this.error,
      login: c.login || "",
      lang: c.lang || "",
      hasClientId: !!this.clientId,
      ownClientId: !!c.clientId,
      device: this.device,
      features: { ...DEFAULT_FEATURES, ...(c.features || {}) },
      mods: { ...DEFAULT_MODS, ...(c.mods || {}) },
      modLock: this.modLock,
      modLog: this.modLog.map((e) => ({ id: e.id, t: e.t, name: e.name, text: e.text, canUndo: !!e.undo && !e.undone, undone: !!e.undone })),
      round: this.round ? { open: this._tipsOpen(), tips: this.round.tips.size, left: Math.max(0, TIP_WINDOW - (this.store.total - this.round.start)) } : null,
      wins,
    };
  }

  start() {
    if (this.cfg.token) this.connect();
  }

  // ---------- sign-in (Device Code flow) ----------
  async login() {
    if (!this.clientId) { this.error = "no-client-id"; this.state = "error"; this._status(); return false; }
    this.stopLogin();
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/device", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: this.clientId, scopes: SCOPES }).toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.device_code) throw new Error(d.message || "device code failed");
      this.device = { code: d.user_code, url: d.verification_uri, until: Date.now() + d.expires_in * 1000 };
      this.state = "login";
      this.error = "";
      this._status();
      this._poll(d.device_code, Math.max(2, d.interval || 5));
      return true;
    } catch (e) {
      this.state = "error";
      this.error = String(e.message || e);
      this._status();
      return false;
    }
  }

  stopLogin() {
    clearTimeout(this._pollT);
    this._pollT = null;
    this.device = null;
    if (this.state === "login") this.state = "off";
  }

  _poll(deviceCode, every) {
    this._pollT = setTimeout(async () => {
      if (!this.device || Date.now() > this.device.until) { this.stopLogin(); this.error = "expired"; this._status(); return; }
      try {
        const r = await this.fetch("https://id.twitch.tv/oauth2/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: this.clientId, scopes: SCOPES, device_code: deviceCode, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }).toString(),
        });
        const d = await r.json();
        if (r.ok && d.access_token) {
          this.device = null;
          await this._gotToken(d);
          return;
        }
        if (d.message && !/pending/i.test(d.message)) { this.stopLogin(); this.state = "error"; this.error = d.message; this._status(); return; }
      } catch (e) {
        this.log("twitch poll", e);
      }
      this._poll(deviceCode, every);
    }, every * 1000);
  }

  async _gotToken(d) {
    const v = await this._validate(d.access_token);
    if (!v) { this.state = "error"; this.error = "token"; this._status(); return; }
    this.store.setTwitch({ token: d.access_token, refresh: d.refresh_token || "", login: v.login });
    this.connect();
  }

  async _validate(token) {
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/validate", { headers: { Authorization: "OAuth " + token } });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  async _refresh() {
    const c = this.cfg;
    if (!c.refresh || !this.clientId) return false;
    try {
      const r = await this.fetch("https://id.twitch.tv/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: this.clientId, grant_type: "refresh_token", refresh_token: c.refresh }).toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.access_token) return false;
      this.store.setTwitch({ token: d.access_token, refresh: d.refresh_token || c.refresh });
      return true;
    } catch {
      return false;
    }
  }

  logout() {
    this.stopLogin();
    this._close();
    this.store.setTwitch({ token: "", refresh: "", login: "" });
    this.state = "off";
    this.error = "";
    this.round = null;
    this._status();
  }

  /** Chat language: "cs", "en", or "" to follow the plugin language. */
  setLang(l) {
    if (l !== "cs" && l !== "en" && l !== "") return false;
    this.store.setTwitch({ lang: l });
    this._status();
    return true;
  }

  setFeatures(f) {
    const cur = { ...DEFAULT_FEATURES, ...(this.cfg.features || {}) };
    for (const k of Object.keys(DEFAULT_FEATURES)) if (typeof f?.[k] === "boolean") cur[k] = f[k];
    this.store.setTwitch({ features: cur });
    if (cur.bets && !this.round && this.state === "connected") this._newRound();
    if (!cur.bets) this.round = null;
    this._status();
  }

  /** Who may use moderator commands: { mods, vip, list } (the streamer always may). */
  setMods(m) {
    const cur = { ...DEFAULT_MODS, ...(this.cfg.mods || {}) };
    if (typeof m?.mods === "boolean") cur.mods = m.mods;
    if (typeof m?.vip === "boolean") cur.vip = m.vip;
    if (Array.isArray(m?.list)) cur.list = m.list;
    else if (typeof m?.list === "string") cur.list = m.list.split(/[\s,;]+/);
    this.store.setTwitch({ mods: cur });
    this._status();
  }

  setModLock(on) {
    this.modLock = !!on;
    this._status();
  }

  /** Takes back a logged moderator action. */
  modUndo(id) {
    const e = this.modLog.find((x) => x.id === Number(id));
    if (!e || !e.undo || e.undone) return false;
    const ok = e.undo() !== false;
    if (ok) { e.undone = true; this._status(); }
    return ok;
  }

  setClientId(id) {
    const v = String(id || "").trim();
    if (v && !/^[a-z0-9]{20,40}$/i.test(v)) return false;
    this.store.setTwitch({ clientId: v });
    this.error = "";
    if (this.state === "error") this.state = "off";
    this._status();
    return true;
  }

  // ---------- chat ----------
  async connect() {
    this._close();
    const c = this.cfg;
    if (!c.token || !this.WS) return;
    this.state = "connecting";
    this._status();
    let v = await this._validate(c.token);
    if (!v && (await this._refresh())) v = await this._validate(this.cfg.token);
    if (!v) { this.state = "error"; this.error = "token"; this._status(); return; }
    if (v.login && v.login !== c.login) this.store.setTwitch({ login: v.login });
    const ws = new this.WS(IRC);
    this.ws = ws;
    ws.onopen = () => {
      ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      ws.send("PASS oauth:" + this.cfg.token);
      ws.send("NICK " + this.cfg.login);
      ws.send("JOIN #" + this.cfg.login);
    };
    ws.onmessage = (ev) => {
      for (const line of String(ev.data).split("\r\n")) if (line) this._line(line);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.cfg.token) return;
      this.state = "connecting";
      this._status();
      const wait = Math.min(60000, 2000 * 2 ** this.retry++);
      this._reT = setTimeout(() => this.connect(), wait);
    };
    ws.onerror = () => {};
  }

  _close() {
    clearTimeout(this._reT);
    const ws = this.ws;
    this.ws = null;
    if (ws) try { ws.close(); } catch {}
  }

  stop() {
    this.stopLogin();
    this._close();
  }

  _send(text) {
    if (this.ws && this.state === "connected") this.ws.send(`PRIVMSG #${this.cfg.login} :${text.replace(/[\r\n]+/g, " ").slice(0, 480)}`);
  }

  _line(line) {
    const m = parseIrc(line);
    if (m.command === "PING") { this.ws?.send("PONG :" + m.text); return; }
    if (m.command === "JOIN" && m.prefix.startsWith(this.cfg.login + "!")) {
      if (this.state !== "connected") {
        this.state = "connected";
        this.error = "";
        this.retry = 0;
        if (this._f().bets && !this.round) this._newRound(true);
        this._status();
      }
      return;
    }
    if (m.command === "NOTICE" && /authentication failed|improperly formatted auth/i.test(m.text)) {
      this.state = "error";
      this.error = "token";
      this._close();
      this._status();
      return;
    }
    if (m.command === "RECONNECT") { this.connect(); return; }
    if (m.command === "PRIVMSG") this._chat(m);
  }

  _f() {
    return { ...DEFAULT_FEATURES, ...(this.cfg.features || {}) };
  }

  _cool(k) {
    const now = Date.now();
    if (now - (this.last[k] || 0) < COOLDOWN) return false;
    this.last[k] = now;
    return true;
  }

  _chat(m) {
    const text = m.text.trim();
    const name = m.tags["display-name"] || m.prefix.split("!")[0];
    const user = (m.prefix.split("!")[0] || name).toLowerCase();
    const f = this._f(), cs = this.cs;
    if (this._modCommand(text, m.tags, user, name)) return;
    if (f.command && /^!(chests|chestky|truhly)\b/i.test(text) && this._cool("chests")) {
      const s = this.store;
      const lastT = s.treasures.length ? s.treasures[s.treasures.length - 1] : null;
      const cat = lastT && this.treasures.find((c) => c.id === lastT.id);
      const lt = cat ? ` · ${cs ? "poslední poklad" : "last treasure"}: ${cs ? cat.scs || cat.cs : cat.sen || cat.en}` : "";
      this._send(cs
        ? `🧰 Dnes ${fmtN(s.today, cs)} chestek · tato hra ${fmtN(s.game, cs)} · celkem ${fmtN(s.total, cs)} · level ${this.level()}${lt}`
        : `🧰 Today ${fmtN(s.today, cs)} chests · this game ${fmtN(s.game, cs)} · total ${fmtN(s.total, cs)} · level ${this.level()}${lt}`);
      return;
    }
    if (!f.bets) return;
    const tip = text.match(/^!tip\s+(\d{1,4})\b/i);
    if (tip) {
      if (!this.round || !this._tipsOpen() || this.round.tips.has(user)) return;
      this.round.tips.set(user, { n: Number(tip[1]), name });
      this._status();
      return;
    }
    if (/^!(tipy|tips)\b/i.test(text) && this._cool("tips")) {
      const top = Object.entries(this.cfg.wins || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, w]) => `${n} ${w}×`).join(", ");
      const open = this.round && this._tipsOpen();
      this._send(cs
        ? `🎯 Tipovačka na gizmo: ${open ? `tipy jsou otevřené (${this.round.tips.size}), napiš !tip číslo` : "tipy jsou zavřené, čeká se na gizmo"}${top ? ` · nejlepší: ${top}` : ""}`
        : `🎯 Gizmo guessing: ${open ? `open (${this.round.tips.size} tips), type !tip number` : "closed, waiting for the gizmo"}${top ? ` · top: ${top}` : ""}`);
    }
  }

  _tipsOpen() {
    return !!this.round && !this.round.closed && this.store.total - this.round.start < TIP_WINDOW;
  }

  /** May this chatter use moderator commands? */
  _mayMod(tags, user) {
    const role = chatRole(tags, user, this.cfg.login);
    if (role === "broadcaster") return true;
    if (this.modLock) return false;
    const m = { ...DEFAULT_MODS, ...(this.cfg.mods || {}) };
    return (role === "mod" && m.mods) || (role === "vip" && m.vip) || m.list.includes(user);
  }

  /** Handles a moderator command. Returns true when the text was one (handled or refused). */
  _modCommand(text, tags, user, name) {
    const cmd = text.match(/^!(chest|drop|undrop|save|spot|note|tip|modlock)\b\s*(.*)$/i);
    if (!cmd) return false;
    const c = cmd[1].toLowerCase(), arg = cmd[2].trim();
    // "!tip 12" is the viewers' guess, not a moderator command
    if (c === "tip" && !/^(open|close|reset|otevrit|zavrit|znovu)$/i.test(arg)) return false;
    if (!this._mayMod(tags, user)) return c !== "tip";
    const cs = this.cs, s = this.store, role = chatRole(tags, user, this.cfg.login);
    const who = role === "broadcaster" ? name : `${role === "vip" ? "VIP" : "Mod"} ${name}`;
    const done = (txt, undo, chat) => {
      const e = { id: ++this._modSeq, t: Date.now(), name, text: txt, undo: undo || null, undone: false };
      this.modLog.unshift(e);
      this.modLog.length = Math.min(this.modLog.length, MOD_LOG);
      this._send(`✔ ${who}: ${chat || txt}`);
      try { this.onMod(e); } catch {}
      this._status();
      return true;
    };
    const no = (txt) => { this._send(`✖ ${who}: ${txt}`); return true; };
    if (c === "modlock") {
      if (role !== "broadcaster") return true;
      this.modLock = !this.modLock;
      this._send(this.modLock ? (cs ? "🔒 Příkazy moderátorů jsou vypnuté." : "🔒 Moderator commands are off.") : (cs ? "🔓 Příkazy moderátorů jsou zase zapnuté." : "🔓 Moderator commands are back on."));
      this._status();
      return true;
    }
    if (c === "chest") {
      const m = arg.match(/^([+-])\s*(\d{1,2})?$/);
      if (!m) return no(cs ? "použij !chest +1 nebo !chest -1" : "use !chest +1 or !chest -1");
      const n = Number(m[2] || 1);
      if (n < 1 || n > MOD_MAX) return no(cs ? `najednou max ${MOD_MAX}` : `at most ${MOD_MAX} at once`);
      const before = s.game;
      s.add(m[1] === "+" ? n : -n);
      const real = s.game - before;
      if (!real) return no(cs ? "hra je prázdná" : "the game is empty");
      const sign = real > 0 ? "+" + real : String(real);
      return done(`${sign} ${cs ? "chestky" : "chests"}`, () => { s.add(-real); }, `${sign} (${cs ? "dnes" : "today"} ${fmtN(s.today, cs)})`);
    }
    if (c === "drop") {
      const id = dropId(arg);
      const cat = id && this.treasures.find((x) => x.id === id);
      if (!cat) return no(cs ? "neznámý poklad (gizmo, jam, loading, krumpac, vozidlo, gold, token)" : "unknown treasure (gizmo, jam, loading, pickaxe, vehicle, gold, token)");
      if (!s.logTreasure(id)) return no(cs ? "tenhle poklad už máš celý" : "that treasure is complete");
      const nm = cs ? cat.scs || cat.cs : cat.sen || cat.en;
      return done(`${cat.icon} ${nm}`, () => s.undoTreasure(id, -1));
    }
    if (c === "undrop") {
      const last = s.treasures.filter((x) => x.game === -1).at(-1);
      if (!last) return no(cs ? "v téhle hře nic nepadlo" : "nothing dropped this game");
      const cat = this.treasures.find((x) => x.id === last.id);
      s.undoTreasure(last.id, -1);
      return done(`${cs ? "zpět" : "undo"} ${cat ? cat.icon + " " + (cs ? cat.scs || cat.cs : cat.sen || cat.en) : last.id}`, () => s.logTreasure(last.id));
    }
    if (c === "save") {
      const n = s.game;
      if (n <= 0 || !s.endGame()) return no(cs ? "hra je prázdná" : "the game is empty");
      const t = s.games.at(-1)?.t;
      return done(`${cs ? "hra uložena" : "game saved"} (${n})`, () => s.reopenGame(t));
    }
    if (c === "spot" || c === "note") {
      const prev = c === "spot" ? s.gameSpot : s.gameNote;
      if (c === "spot") s.setGameSpot(-1, arg); else s.setGameNote(-1, arg);
      const now = c === "spot" ? s.gameSpot : s.gameNote;
      const label = c === "spot" ? (cs ? "místo dropu" : "drop spot") : (cs ? "poznámka" : "note");
      return done(`${label}: ${now || "–"}`, () => (c === "spot" ? s.setGameSpot(-1, prev) : s.setGameNote(-1, prev)));
    }
    // !tip open / close / reset
    if (!this._f().bets) return no(cs ? "tipovačka je vypnutá" : "the guessing game is off");
    const a = plain(arg);
    if (a === "close" || a === "zavrit") {
      if (!this.round || !this._tipsOpen()) return no(cs ? "tipy už jsou zavřené" : "tips are already closed");
      this.round.closed = true;
      return done(cs ? `tipy zavřené (${this.round.tips.size})` : `tips closed (${this.round.tips.size})`);
    }
    if (a === "open" || a === "otevrit") {
      if (this.round && this._tipsOpen()) return no(cs ? "tipy jsou otevřené" : "tips are open");
      if (this.round && this.round.closed && this.store.total - this.round.start < TIP_WINDOW) this.round.closed = false;
      else this._newRound(true);
      return done(cs ? "tipy otevřené, pište !tip číslo" : "tips open, type !tip number");
    }
    this._newRound(true);
    return done(cs ? "nové kolo tipovačky, pište !tip číslo" : "new guessing round, type !tip number");
  }

  _newRound(quiet) {
    this.round = { start: this.store.total, tips: new Map() };
    if (!quiet)
      this._send(this.cs
        ? `🎯 Tipovačka: za kolik chestek padne další gizmo? Napiš !tip číslo (tipy beru do ${TIP_WINDOW}. chestky).`
        : `🎯 Guess: in how many chests will the next gizmo drop? Type !tip number (open until chest ${TIP_WINDOW}).`);
  }

  /** Called on every store change. */
  onChange(info) {
    if (this.state !== "connected") return;
    const f = this._f(), cs = this.cs;
    if (info.treasure) {
      const cat = this.treasures.find((c) => c.id === info.treasure);
      const lastT = this.store.treasures.filter((x) => x.id === info.treasure).at(-1);
      if (f.drops && cat) {
        const nm = cs ? cat.cs : cat.en;
        const odds = this.store.odds[cat.id] || cat.odds;
        this._send(cat.token
          ? (cs ? `🏴‍☠️🪙 JACKPOT! Padl ${nm}! 14 dní free item shopu! Šance 1:${fmtN(odds, cs)}` : `🏴‍☠️🪙 JACKPOT! ${nm} dropped! 14 days of free item shop! Odds 1 in ${fmtN(odds, cs)}`)
          : cat.rare
            ? (cs ? `${cat.icon}🔥 VZÁCNÝ DROP: ${nm}! Šance 1:${fmtN(odds, cs)}` : `${cat.icon}🔥 RARE DROP: ${nm}! Odds 1 in ${fmtN(odds, cs)}`)
            : (cs ? `${cat.icon} Padlo: ${nm} (chestka č. ${fmtN(lastT?.chest || this.store.total, cs)}, šance 1:${fmtN(odds, cs)})` : `${cat.icon} Dropped: ${nm} (chest #${fmtN(lastT?.chest || this.store.total, cs)}, odds 1 in ${fmtN(odds, cs)})`));
      }
      if (info.treasure === "gizmo" && f.bets && this.round) this._settle(lastT ? lastT.chest : this.store.total);
    }
    if (f.records) for (const e of info.events || (info.event ? [info.event] : [])) this._send(eventText(e, cs));
    if (f.bets && this.round && this.store.total - this.round.start === TIP_WINDOW && !this.round.closedSaid) {
      this.round.closedSaid = true;
      if (this.round.tips.size) this._send(cs ? `🔒 Tipy zavřené (${this.round.tips.size}). Uvidíme, kdo trefí gizmo!` : `🔒 Tips closed (${this.round.tips.size}). Let's see who calls the gizmo!`);
    }
    if (f.bets && this.round && this.store.total < this.round.start) this.round.start = this.store.total; // -1 / reset
  }

  _settle(chest) {
    const r = this.round;
    const actual = Math.max(1, chest - r.start);
    const cs = this.cs;
    if (r.tips.size) {
      let best = Infinity;
      for (const t of r.tips.values()) best = Math.min(best, Math.abs(t.n - actual));
      const win = [...r.tips.values()].filter((t) => Math.abs(t.n - actual) === best);
      const wins = { ...(this.cfg.wins || {}) };
      for (const w of win) wins[w.name] = (wins[w.name] || 0) + 1;
      this.store.setTwitch({ wins });
      const names = win.map((w) => "@" + w.name).join(", ");
      this._send(cs
        ? `🎯 Gizmo padlo po ${actual} chestkách! ${best === 0 ? "Přesně trefil(a)" : `Nejblíž (o ${best})`}: ${names} 🎉`
        : `🎯 The gizmo dropped after ${actual} chests! ${best === 0 ? "Spot on" : `Closest (off by ${best})`}: ${names} 🎉`);
    }
    this._newRound();
  }
}
