// Desktop app helpers: merging old profiles into tags, the mini window's items, token prediction and
// best hour. Pure helpers; main.js wires them in. Tags, themes, sounds and Discord live in src/ (shared with the plugin).
import { Store } from "../../src/state.js";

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
