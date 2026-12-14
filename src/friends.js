// Friends' leaderboards (1.6). Strictly opt-in: nothing leaves the computer until the player creates or joins
// a group. Uses Firebase (free plan) through its plain REST API, so no Firebase SDK is bundled:
//   - Anonymous sign-in: no e-mail, no password. The account is just a random id kept in app.json.
//   - Firestore: groups/{code} and groups/{code}/members/{uid}. Access is checked by firebase/firestore.rules.
// What is sent: the nickname the player types and the numbers from friendStats() below. Nothing else.
// 1.7 adds small weekly numbers for the challenges (see weekStats) and the badges won; still no single games or notes.
import { dayKey, weekStart, weekDays } from "./time.js";
import { records } from "./records.js";
import { levelFor, TREASURES } from "./rewards.js";
import { seasonStartOf } from "./seasons.js";
import { weekChallenges, lastWeek, duelResult, party, badgesWon } from "./challenges.js";

export const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1: easy to read out loud
export const MAX_GROUPS = 5;
export const PROTOCOL = 1;
/** The same limits as firestore.rules: the numbers are clamped to them, so a write is never refused for them. */
export const LIMITS = { total: 999999, today: 2000, week: 10000, games: 100000, best: 300, bestDay: 2000, tokens: 100, treasures: 1000, level: 1000 };
const STAT_KEYS = ["total", "today", "week", "games", "best", "bestDay", "tokens", "treasures", "level"];
/** Limits of the 1.7 fields (also in firestore.rules). TIME_MAX: a time in ms up to the year 2100. */
export const TIME_MAX = 4102444800000;
export const TREASURE_IDS = TREASURES.map((c) => c.id);
export const BADGES = ["winner", "first100", "gizmo", "weekend", "duel"];
const SESSION_GAP = 30 * 60000;
const DAY = 86400000;

export function cleanName(s, max = 20) {
  return String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
}

/** "abcd-2345", " ABCD 2345 " -> "ABCD2345"; anything that can't be a code -> "". */
export function cleanCode(s) {
  const c = String(s ?? "").toUpperCase().replace(/[\s-]/g, "");
  return c.length === 8 && [...c].every((ch) => CODE_ABC.includes(ch)) ? c : "";
}
export const showCode = (c) => (c ? c.slice(0, 4) + "-" + c.slice(4) : "");

export function newCode(rand = (n) => crypto.getRandomValues(new Uint32Array(n))) {
  return [...rand(8)].map((x) => CODE_ABC[x % CODE_ABC.length]).join("");
}

const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

/** The numbers shared with the group: totals only, never single games, notes or times. */
export function friendStats(store, name, now = new Date()) {
  const r = records(store);
  const days = store.days || {};
  const week = weekDays(now).reduce((s, k) => s + (Number(days[k]) || 0), 0);
  const s = {
    v: PROTOCOL,
    name: cleanName(name) || "?",
    total: int(store.total, LIMITS.total),
    day: dayKey(now),
    today: int(days[dayKey(now)], LIMITS.today),
    wk: dayKey(weekStart(now)),
    week: int(week, LIMITS.week),
    games: int(store.games?.length, LIMITS.games),
    best: int(r.game?.n, LIMITS.best),
    bestDay: int(r.day?.n, LIMITS.bestDay),
    tokens: int(store.tokens, LIMITS.tokens),
    treasures: int(store.treasures?.length, LIMITS.treasures),
    level: int(levelFor(Number(store.xp) || 0).level, LIMITS.level),
  };
  // the rules want these to agree (hand-edited data may not)
  s.week = Math.min(s.week, s.total);
  s.today = Math.min(s.today, s.week);
  s.best = Math.min(s.best, s.total);
  s.bestDay = Math.min(s.bestDay, s.total);
  const t = store.treasures || [];
  s.tr = byId(countBy(t));
  const wk = weekStats(store, weekStart(now), now);
  s.wkd = weekDays(now).map((k) => int(days[k], LIMITS.today));
  s.wb = wk.best; s.we = wk.weekend; s.w100 = wk.w100; s.wtr = byId(wk.tr); s.wf = byId(wk.first);
  const prev = new Date(weekStart(now).getTime() - 3 * DAY);
  const pw = weekStats(store, weekStart(prev), weekStart(now).getTime() - 1);
  s.pw = { wk: dayKey(weekStart(prev)), week: int(weekDays(prev).reduce((a, k) => a + (Number(days[k]) || 0), 0), LIMITS.week), w100: pw.w100, gz: pw.first.gizmo || 0, we: pw.weekend, d: weekDays(prev).map((k) => int(days[k], LIMITS.today)) };
  s.play = int(store.game, LIMITS.best);
  s.sess = int(sessionChests(store.games || [], s.play, now.getTime()), LIMITS.today);
  // 1.7.5: avatar and this season's chests (for the season leaderboard)
  const me = store.me || {};
  if (me.ini) s.ini = String(me.ini).slice(0, 2);
  if (me.ini || me.col) s.av = int(me.col, 7);
  const ss = seasonStartOf(dayKey(now), store.seasons);
  if (ss) { s.ss = ss; s.sc = Math.min(s.total, int(Object.entries(days).reduce((a, [k, v]) => (k >= ss ? a + (Number(v) || 0) : a), 0), LIMITS.total)); }
  return s;
}

/** { id: n } -> [n per treasure, in TREASURE_IDS order] (lists keep the database rules short). */
const byId = (m) => TREASURE_IDS.map((id) => m[id] || 0);
/** [n per treasure] -> { id: n } (only ids above 0). */
const fromIds = (l, max, ids = TREASURE_IDS) => (Array.isArray(l) ? Object.fromEntries(ids.map((id, i) => [id, int(l[i], max)]).filter(([, v]) => v > 0)) : {});

/** { id: count } of a treasure list, only ids that occur. */
function countBy(list) {
  const m = {};
  for (const x of list) if (TREASURE_IDS.includes(x.id)) m[x.id] = Math.min(LIMITS.treasures, (m[x.id] || 0) + 1);
  return m;
}

/**
 * One week's numbers for the challenges, from saved games and treasures between from (Monday 00:00) and to:
 * best game, best weekend game, when the week's saved games reached 100 chests (0 = not yet), treasures and
 * when each first dropped. Times are ms.
 */
export function weekStats(store, from, to) {
  const a = from.getTime(), b = Number(to);
  const games = (store.games || []).filter((g) => g.t >= a && g.t <= b).sort((x, y) => x.t - y.t);
  let sum = 0, w100 = 0, best = 0, weekend = 0;
  for (const g of games) {
    const n = int(g.n, LIMITS.best);
    best = Math.max(best, n);
    const d = new Date(g.t).getDay();
    if (d === 0 || d === 6) weekend = Math.max(weekend, n);
    sum += g.n;
    if (!w100 && sum >= 100) w100 = Math.min(g.t, TIME_MAX);
  }
  const tr = (store.treasures || []).filter((x) => x.t >= a && x.t <= b);
  const first = {};
  for (const x of tr) if (TREASURE_IDS.includes(x.id) && (!first[x.id] || x.t < first[x.id])) first[x.id] = Math.min(x.t, TIME_MAX);
  return { best, weekend, w100, tr: countBy(tr), first };
}

/** Chests of the evening being played: the running game plus saved games less than 30 min apart, back from now. */
export function sessionChests(games, running, now) {
  let sum = running, edge = now;
  for (let i = games.length - 1; i >= 0; i--) {
    if (edge - games[i].t > SESSION_GAP) break;
    sum += games[i].n;
    edge = games[i].t - (games[i].d || 0);
  }
  return sum;
}

/** A member as the leaderboard shows it: today / this week only count when they are from today / this week. */
export function boardRow(m, now = new Date()) {
  const fresh = m.day === dayKey(now);
  const freshWk = m.wk === dayKey(weekStart(now));
  const row = { uid: m.uid, name: m.name, updated: m.updated || 0, wk: m.wk || "" };
  for (const k of STAT_KEYS) row[k] = Number(m[k]) || 0;
  if (!fresh) row.today = 0;
  if (!freshWk) row.week = 0;
  // 1.7 fields (members still on 1.6 have none of them)
  const map = (o) => (o && typeof o === "object" && !Array.isArray(o) ? o : {});
  row.v17 = Array.isArray(m.tr); // members on 1.6 share no treasures, badges or weekly numbers
  row.tr = fromIds(m.tr, LIMITS.treasures); row.bdg = fromIds(m.bdg, LIMITS.treasures, BADGES);
  const list7 = (l) => [0, 1, 2, 3, 4, 5, 6].map((i) => int(Array.isArray(l) ? l[i] : 0, LIMITS.today));
  row.wkd = freshWk ? list7(m.wkd) : list7(null);
  row.wb = freshWk ? Number(m.wb) || 0 : 0;
  row.we = freshWk ? Number(m.we) || 0 : 0;
  row.w100 = freshWk ? Number(m.w100) || 0 : 0;
  row.wtr = freshWk ? fromIds(m.wtr, LIMITS.treasures) : {};
  row.wf = freshWk ? fromIds(m.wf, TIME_MAX) : {};
  // last week: their "previous week" numbers, or, when they haven't played since, what was then their current week
  const lw = dayKey(weekStart(new Date(weekStart(now).getTime() - 3 * DAY)));
  const pw = map(m.pw);
  row.last = m.wk === lw ? { week: Number(m.week) || 0, w100: Number(m.w100) || 0, gz: fromIds(m.wf, TIME_MAX).gizmo || 0, we: Number(m.we) || 0, d: list7(m.wkd) }
    : pw.wk === lw ? { week: Number(pw.week) || 0, w100: Number(pw.w100) || 0, gz: Number(pw.gz) || 0, we: Number(pw.we) || 0, d: list7(pw.d) }
    : null;
  // playing now: their numbers changed in the last 20 minutes and a game or an evening is going on
  row.ini = typeof m.ini === "string" ? m.ini.slice(0, 2) : "";
  row.av = int(m.av, 7);
  row.ss = typeof m.ss === "string" ? m.ss : "";
  row.sc = Number(m.sc) || 0;
  row.live = fresh && now.getTime() - row.updated < 20 * 60000 && (Number(m.play) > 0 || Number(m.sess) > 0) ? Number(m.sess) || 0 : -1;
  return row;
}

/** Sorted by one number (ties: whoever got there first, then by name). */
export function rank(rows, by) {
  return [...rows].sort((a, b) => b[by] - a[by] || b.total - a.total || String(a.name).localeCompare(String(b.name)));
}

// ---------- Firestore REST values ----------

const toValue = (v) =>
  typeof v === "number" ? { integerValue: String(Math.trunc(v)) }
  : typeof v === "boolean" ? { booleanValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(toValue) } }
  : v && typeof v === "object" ? { mapValue: { fields: toFields(v) } }
  : { stringValue: String(v) };
const fromValue = (v) =>
  "integerValue" in v ? Number(v.integerValue)
  : "doubleValue" in v ? Number(v.doubleValue)
  : "stringValue" in v ? v.stringValue
  : "booleanValue" in v ? v.booleanValue
  : "timestampValue" in v ? Date.parse(v.timestampValue) || 0
  : "arrayValue" in v ? (v.arrayValue.values || []).map(fromValue)
  : "mapValue" in v ? fromFields(v.mapValue.fields)
  : null;
export function toFields(obj) {
  const f = {};
  for (const [k, v] of Object.entries(obj)) f[k] = toValue(v);
  return f;
}
export function fromFields(fields = {}) {
  const o = {};
  for (const [k, v] of Object.entries(fields)) o[k] = fromValue(v);
  return o;
}

export class FriendsError extends Error {
  constructor(kind, message) {
    super(message || kind);
    this.kind = kind; // "offline", "notFound", "denied", "exists", "config", "auth", "other"
  }
}

/**
 * Talks to Firebase. `session` holds the anonymous account ({ uid, refresh }); onSession is called whenever
 * it changes, so the caller can save it. fetch can be swapped for tests (or the local emulator: cfg.emulator).
 */
export class FriendsApi {
  constructor({ cfg, session, onSession, fetch: f = globalThis.fetch }) {
    this.cfg = cfg || {};
    this.session = session?.uid && session?.refresh ? { uid: session.uid, refresh: session.refresh } : null;
    this.onSession = onSession || (() => {});
    this.fetch = f;
    this.token = null;
    this.tokenUntil = 0;
  }

  get ready() {
    return !!(this.cfg.apiKey && this.cfg.projectId);
  }
  get uid() {
    return this.session?.uid || "";
  }

  _authUrl(p) {
    return this.cfg.emulator ? `http://${this.cfg.authEmulator}/${p.replace(/^https:\/\//, "")}` : p;
  }
  get _db() {
    const base = this.cfg.emulator ? `http://${this.cfg.emulator}` : "https://firestore.googleapis.com";
    return `${base}/v1/projects/${this.cfg.projectId}/databases/(default)/documents`;
  }
  _name(path) {
    return `projects/${this.cfg.projectId}/databases/(default)/documents/${path}`;
  }

  async _json(url, opts) {
    let res;
    try {
      res = await this.fetch(url, { ...opts, signal: AbortSignal.timeout(15000) });
    } catch (e) {
      throw new FriendsError("offline", String(e?.message || e));
    }
    const text = await res.text();
    let j = null;
    try { j = text ? JSON.parse(text) : {}; } catch {}
    if (!res.ok) {
      const st = j?.error?.status || "";
      const msg = j?.error?.message || `HTTP ${res.status}`;
      if (res.status === 404 || st === "NOT_FOUND") throw new FriendsError("notFound", msg);
      if (res.status === 409 || st === "ALREADY_EXISTS" || st === "FAILED_PRECONDITION") throw new FriendsError("exists", msg);
      if (res.status === 403 || st === "PERMISSION_DENIED") throw new FriendsError("denied", msg);
      if (res.status === 400 && /TOKEN|API_KEY|USER_NOT_FOUND|USER_DISABLED|OPERATION_NOT_ALLOWED|ADMIN_ONLY/i.test(msg)) throw new FriendsError("auth", msg);
      if (res.status >= 500 || res.status === 429) throw new FriendsError("offline", msg);
      throw new FriendsError("other", msg);
    }
    return j || {};
  }

  /** A valid ID token; signs in anonymously the first time. */
  async _auth() {
    if (!this.ready) throw new FriendsError("config");
    if (this.token && Date.now() < this.tokenUntil) return this.token;
    const key = encodeURIComponent(this.cfg.apiKey);
    if (this.session) {
      try {
        const j = await this._json(this._authUrl(`https://securetoken.googleapis.com/v1/token?key=${key}`), {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(this.session.refresh),
        });
        this._took(j.id_token, j.refresh_token, j.user_id, j.expires_in);
        return this.token;
      } catch (e) {
        // the account is gone (deleted in the console, cleaned up): start with a new one
        if (e.kind !== "auth" && e.kind !== "other") throw e;
        this.session = null;
      }
    }
    const j = await this._json(this._authUrl(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnSecureToken: true }),
    });
    this._took(j.idToken, j.refreshToken, j.localId, j.expiresIn);
    return this.token;
  }
  _took(token, refresh, uid, expires) {
    if (!token || !uid) throw new FriendsError("auth", "no token");
    this.token = token;
    this.tokenUntil = Date.now() + Math.max(60, (Number(expires) || 3600) - 300) * 1000;
    const changed = !this.session || this.session.uid !== uid || this.session.refresh !== refresh;
    this.session = { uid, refresh: refresh || this.session?.refresh };
    if (changed) this.onSession(this.session);
  }

  async _req(method, path, body) {
    const token = await this._auth();
    return this._json(`${this._db}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  _commit(writes) {
    return this._req("POST", ":commit", { writes });
  }
  _memberWrite(code, stats, mustExist) {
    return {
      update: { name: this._name(`groups/${code}/members/${this.uid}`), fields: toFields(stats) },
      updateTransforms: [{ fieldPath: "updated", setToServerValue: "REQUEST_TIME" }],
      ...(mustExist ? { currentDocument: { exists: true } } : {}),
    };
  }

  async getGroup(code) {
    const d = await this._req("GET", `/groups/${code}`);
    return { code, ...fromFields(d.fields) };
  }

  /** A new group with a fresh code (tries again if the code is taken). Returns { code, name }. */
  async createGroup(name, stats) {
    await this._auth();
    for (let i = 0; i < 5; i++) {
      const code = newCode();
      try {
        await this._commit([{
          update: { name: this._name(`groups/${code}`), fields: toFields({ name, owner: this.uid }) },
          updateTransforms: [{ fieldPath: "created", setToServerValue: "REQUEST_TIME" }],
          currentDocument: { exists: false },
        }]);
      } catch (e) {
        if (e.kind === "exists" || e.kind === "notFound") continue; // that code is someone else's group
        throw e;
      }
      await this._commit([this._memberWrite(code, stats, false)]);
      return { code, name, owner: this.uid };
    }
    throw new FriendsError("other", "no free code");
  }

  /** Joins with a code. A wrong code gives FriendsError("notFound"). */
  async joinGroup(code, stats) {
    const g = await this.getGroup(code);
    await this._commit([this._memberWrite(code, stats, false)]);
    return { code, name: g.name || code, owner: g.owner || "" };
  }

  /** Updates our numbers. Refused (denied / notFound) also when we are no longer in the group. */
  pushStats(code, stats) {
    return this._commit([this._memberWrite(code, stats, true)]);
  }

  async members(code) {
    const j = await this._req("GET", `/groups/${code}/members?pageSize=100`);
    return (j.documents || []).map((d) => ({ uid: d.name.split("/").pop(), ...fromFields(d.fields) }));
  }

  /** Leaves (uid = ours) or, for the owner, removes someone. */
  removeMember(code, uid = this.uid) {
    return this._commit([{ delete: this._name(`groups/${code}/members/${uid}`) }]);
  }

  renameGroup(code, name) {
    return this._commit([{ update: { name: this._name(`groups/${code}`), fields: toFields({ name }) }, updateMask: { fieldPaths: ["name"] }, currentDocument: { exists: true } }]);
  }

  /** The group's duels: [{ id, type, a, b, day, created }]. */
  async challenges(code) {
    const j = await this._req("GET", `/groups/${code}/challenges?pageSize=100`);
    return (j.documents || []).map((d) => ({ id: d.name.split("/").pop(), ...fromFields(d.fields) }));
  }

  /** We challenge member b to a duel on day (YYYY-MM-DD). Returns its id. */
  async createDuel(code, b, day) {
    await this._auth();
    const id = newCode() + newCode();
    await this._commit([{
      update: { name: this._name(`groups/${code}/challenges/${id}`), fields: toFields({ type: "duel", a: this.uid, b, day }) },
      updateTransforms: [{ fieldPath: "created", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false },
    }]);
    return id;
  }

  removeChallenge(code, id) {
    return this._commit([{ delete: this._name(`groups/${code}/challenges/${id}`) }]);
  }
}

/**
 * Everything the app or plugin does with friends: keeps its settings' `friends` part, sends our numbers a while after
 * they change (at most every PUSH_MS), and loads the leaderboard of the group that is open.
 * conf: { name, session, groups: [{ code, name, owner }], active }
 */
export class FriendsHub {
  constructor({ cfg, conf, save, stats, log, onState, notify, fetch, session, onSession, pushMs = 20000, refreshMs = 60000, now = () => new Date() }) {
    this.conf = conf;
    this.notify = notify || (() => {}); // ({ kind: "winner", group, names, n }) once per group and week
    this.now = now;
    this.save = save || (() => {});
    this.stats = stats; // (name) => friendStats(...)
    this.log = log || { warn() {}, info() {} };
    this.onState = onState || (() => {});
    this.pushMs = pushMs;
    this.refreshMs = refreshMs;
    // the account can be kept elsewhere (the app encrypts it); by default it sits in conf.session
    const keep = onSession || ((s) => { this.conf.session = s; this.save(); });
    this.api = new FriendsApi({ cfg, fetch, session: session !== undefined ? session : conf.session, onSession: keep });
    this.board = null; // { code, rows, at }
    this.busy = "";
    this.error = "";
    this.notice = "";
    this.lastSent = "";
    this.fails = 0;
    this.timer = null;
    this.watchTimer = null;
    this.stopped = false;
    this.clean();
  }

  /** Repairs what an old or hand-edited app.json holds. */
  clean() {
    const c = this.conf;
    c.name = cleanName(c.name);
    c.groups = (Array.isArray(c.groups) ? c.groups : [])
      .map((g) => ({ code: cleanCode(g?.code), name: cleanName(g?.name, 30) || showCode(cleanCode(g?.code)), owner: typeof g?.owner === "string" ? g.owner.slice(0, 128) : "" }))
      .filter((g, i, a) => g.code && a.findIndex((x) => x.code === g.code) === i)
      .slice(0, MAX_GROUPS);
    if (!c.groups.some((g) => g.code === c.active)) c.active = c.groups[0]?.code || "";
    // badges won (counts) and the keys of wins already counted or announced
    const b = c.badges && typeof c.badges === "object" ? c.badges : {};
    c.badges = { n: Object.fromEntries(BADGES.map((id) => [id, int(b.n?.[id], LIMITS.treasures)]).filter(([, v]) => v > 0)), got: (Array.isArray(b.got) ? b.got : []).filter((k) => typeof k === "string").slice(-200) };
  }

  get on() {
    return this.conf.groups.length > 0;
  }

  state() {
    const b = this.board && this.board.code === this.conf.active ? this.board : null;
    return {
      ready: this.api.ready,
      name: this.conf.name,
      uid: this.api.uid,
      groups: this.conf.groups,
      active: this.conf.active,
      max: MAX_GROUPS,
      board: b,
      badges: this.conf.badges.n,
      busy: this.busy,
      error: this.error,
      notice: this.notice,
    };
  }
  _emit() {
    try { this.onState(this.state()); } catch {}
  }

  async _do(kind, fn) {
    if (this.busy) return false;
    this.busy = kind;
    this.error = "";
    this.notice = "";
    this._emit();
    try {
      await fn();
      return true;
    } catch (e) {
      this.error = e instanceof FriendsError ? e.kind : "other";
      this.log.warn(`friends ${kind}: ${e?.message || e}`);
      return false;
    } finally {
      this.busy = "";
      this._emit();
    }
  }

  _mine() {
    return { ...this.stats(this.conf.name), bdg: BADGES.map((id) => this.conf.badges.n[id] || 0) };
  }

  setName(name) {
    const n = cleanName(name);
    if (!n) return false;
    this.conf.name = n;
    this.save();
    this.lastSent = "";
    this.changed(true);
    this._emit();
    return true;
  }

  create(groupName) {
    const n = cleanName(groupName, 30);
    if (!n || !this.conf.name || this.conf.groups.length >= MAX_GROUPS) return Promise.resolve(false);
    return this._do("create", async () => {
      const g = await this.api.createGroup(n, this._mine());
      this._addGroup(g);
    });
  }

  join(code) {
    const c = cleanCode(code);
    if (!c) { this.error = "badCode"; this._emit(); return Promise.resolve(false); }
    if (!this.conf.name || this.conf.groups.length >= MAX_GROUPS) return Promise.resolve(false);
    if (this.conf.groups.some((g) => g.code === c)) { this.select(c); return Promise.resolve(true); }
    return this._do("join", async () => {
      const g = await this.api.joinGroup(c, this._mine());
      this._addGroup(g);
    });
  }

  _addGroup(g) {
    this.conf.groups.push({ code: g.code, name: cleanName(g.name, 30) || showCode(g.code), owner: g.owner || "" });
    this.conf.active = g.code;
    this.save();
    this.board = null;
    this.lastSent = "";
    this.refresh();
  }

  select(code) {
    if (!this.conf.groups.some((g) => g.code === code)) return;
    this.conf.active = code;
    this.save();
    this.error = "";
    this._emit();
    this.refresh();
  }

  _dropGroup(code) {
    this.conf.groups = this.conf.groups.filter((g) => g.code !== code);
    if (this.conf.active === code) this.conf.active = this.conf.groups[0]?.code || "";
    if (this.board?.code === code) this.board = null;
    this.save();
  }

  leave(code) {
    if (!this.conf.groups.some((g) => g.code === code)) return Promise.resolve(false);
    return this._do("leave", async () => {
      try { await this.api.removeMember(code); } catch (e) { if (e.kind !== "notFound" && e.kind !== "denied") throw e; }
      this._dropGroup(code);
      if (this.conf.active) this.refresh();
    });
  }

  /** Turns sharing off: leaves every group. The anonymous account stays, so joining again is quick. */
  async leaveAll() {
    for (const g of [...this.conf.groups]) await this.leave(g.code);
    return !this.on;
  }

  kick(code, uid) {
    const g = this.conf.groups.find((x) => x.code === code);
    if (!g || g.owner !== this.api.uid || !uid || uid === this.api.uid) return Promise.resolve(false);
    return this._do("kick", async () => {
      await this.api.removeMember(code, uid);
      if (this.board?.code === code) this.board.rows = this.board.rows.filter((r) => r.uid !== uid);
    });
  }

  renameGroup(code, name) {
    const g = this.conf.groups.find((x) => x.code === code), n = cleanName(name, 30);
    if (!g || !n || g.owner !== this.api.uid) return Promise.resolve(false);
    return this._do("rename", async () => {
      await this.api.renameGroup(code, n);
      g.name = n;
      this.save();
    });
  }

  /** Loads the open group's leaderboard. */
  refresh() {
    if (!this._ref) this._ref = this._refresh().finally(() => { this._ref = null; });
    return this._ref;
  }
  async _refresh() {
    const code = this.conf.active;
    if (!code || !this.api.ready || this.stopped) { this._emit(); return; }
    try {
      const [list, g, duels] = await Promise.all([this.api.members(code), this.api.getGroup(code).catch((e) => (e.kind === "notFound" ? null : Promise.reject(e))), this.api.challenges(code)]);
      if (!g) throw new FriendsError("notFound", "group deleted");
      const grp = this.conf.groups.find((x) => x.code === code);
      if (grp && g) {
        const n = cleanName(g.name, 30);
        if ((n && n !== grp.name) || (g.owner && g.owner !== grp.owner)) { grp.name = n || grp.name; grp.owner = g.owner || grp.owner; this.save(); }
      }
      const now = this.now(), rows = list.map((m) => boardRow(m, now));
      this.board = { code, at: Date.now(), rows, challenges: this._challenges(code, rows, duels, now) };
      if (this.error === "offline") this.error = "";
    } catch (e) {
      // removed from the group by its owner (the group is there, but we can't read it), or the group is gone
      if ((e.kind === "denied" || e.kind === "notFound") && (await this._gone(code))) {
        if (this.conf.groups.some((x) => x.code === code)) {
          this._dropGroup(code);
          this.notice = "removed";
        }
      } else {
        this.error = e.kind || "other";
      }
      this.log.warn(`friends refresh: ${e?.message || e}`);
    } finally {
      this._emit();
    }
  }

  /** Challenges of the open group for the page, plus badges won and last week's winner announced (once each). */
  _challenges(code, rows, duels, now) {
    const list = duels.filter((d) => d.type === "duel").map((d) => ({ id: d.id, a: d.a, b: d.b, day: d.day, ...duelResult(d, rows, now) }));
    const me = this.api.uid, got = this.conf.badges.got;
    let changed = false;
    for (const w of badgesWon(rows, list, me, code, now)) {
      if (got.includes(w.key)) continue;
      got.push(w.key);
      this.conf.badges.n[w.id] = Math.min(LIMITS.treasures, (this.conf.badges.n[w.id] || 0) + 1);
      changed = true;
    }
    const last = lastWeek(rows);
    const seen = `${code}:seen:${dayKey(weekStart(now))}`;
    if (last.winner.uids.length && !got.includes(seen)) {
      got.push(seen);
      changed = true;
      const g = this.conf.groups.find((x) => x.code === code);
      this.notify({ kind: "winner", group: g?.name || showCode(code), names: rows.filter((r) => last.winner.uids.includes(r.uid)).map((r) => r.name), n: last.winner.v, me: last.winner.uids.includes(me) });
    }
    if (changed) {
      this.conf.badges.got = got.slice(-200);
      this.save();
      this.lastSent = "";
      this.changed();
    }
    // duels that can't be counted any more are removed by one of the two players
    for (const d of list) if (d.old && (d.a === me || d.b === me)) this.api.removeChallenge(code, d.id).catch((e) => this.log.warn(`friends duel cleanup: ${e?.message || e}`));
    return { week: weekChallenges(rows), last, duels: list.filter((d) => !d.old), party: party(rows) };
  }

  /** Challenge a member of the open group to a duel today. */
  duel(uid) {
    const code = this.conf.active;
    if (!code || !uid || uid === this.api.uid || !this.board?.rows.some((r) => r.uid === uid)) return Promise.resolve(false);
    return this._do("duel", async () => {
      await this.api.createDuel(code, uid, dayKey(this.now()));
      await this.refresh();
    });
  }

  /** Call off a duel (either player, or the group's owner). */
  cancelDuel(id) {
    const code = this.conf.active;
    if (!code || !/^[A-Z2-9]{16}$/.test(String(id))) return Promise.resolve(false);
    return this._do("duel", async () => {
      await this.api.removeChallenge(code, id);
      await this.refresh();
    });
  }

  /** True only when we surely are no longer in the group (never because of a network or rules problem). */
  async _gone(code) {
    try {
      await this.api.getGroup(code);
    } catch (e) {
      return e.kind === "notFound";
    }
    try {
      await this.api.members(code);
      return false;
    } catch (e) {
      return e.kind === "denied";
    }
  }

  /** The leaderboard window is open: reload every refreshMs. */
  watch(on) {
    clearInterval(this.watchTimer);
    this.watchTimer = null;
    if (on && !this.stopped) {
      this.refresh();
      this.watchTimer = setInterval(() => this.refresh(), this.refreshMs);
    }
  }

  /** Our numbers changed: send them a while later (now = as soon as allowed). */
  changed(now = false) {
    if (!this.on || !this.api.ready || this.stopped) return;
    if (now) { clearTimeout(this.timer); this.timer = null; }
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.push(); }, now ? 1000 : this.pushMs);
  }

  async push() {
    if (!this.on || !this.api.ready || this.stopped || !this.conf.name) return;
    const stats = this._mine();
    const key = JSON.stringify(stats);
    if (key === this.lastSent) return;
    let retry = 0;
    for (const g of [...this.conf.groups]) {
      try {
        await this.api.pushStats(g.code, stats);
      } catch (e) {
        if ((e.kind === "notFound" || e.kind === "denied") && (await this._gone(g.code))) { this._dropGroup(g.code); this.notice = "removed"; this._emit(); continue; }
        // too soon after the last write (denied), or no internet: try again later
        retry = Math.max(retry, Math.min(600000, (e.kind === "offline" ? 60000 : this.pushMs) * 2 ** Math.min(this.fails, 5)));
        this.log.warn(`friends push: ${e?.message || e}`);
      }
    }
    if (retry) {
      this.fails++;
      if (!this.timer && !this.stopped) this.timer = setTimeout(() => { this.timer = null; this.push(); }, retry);
      return;
    }
    this.lastSent = key;
    this.fails = 0;
    if (this.watchTimer && this.conf.active) this.refresh();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    clearInterval(this.watchTimer);
  }
}
