/**
 * Personal records, always computed from the data (so deleting or editing a game updates them):
 *   game  – most chests in one game
 *   day   – most chests in one day
 *   week  – most chests in one week (Monday to Sunday)
 *   loot  – most treasures logged in one game
 *   pace  – fastest game (chests per minute; games of at least 5 minutes and 5 chests)
 * Each record has its value, when it was set, and the runner-up value (what it beat).
 */
import { dayKey, weekStart } from "./time.js";

export const RECORD_KINDS = ["game", "day", "week", "loot", "pace"];
/** A record only "breaks" (and celebrates) once the old one is at least this big. */
export const RECORD_MIN = { game: 5, day: 5, week: 10, loot: 2, pace: 0 };
/** Fastest-game records need this many qualifying earlier games. */
export const PACE_MIN_GAMES = 3;
const PACE_MIN_MS = 5 * 60000, PACE_MIN_N = 5;

export function weekKey(day) {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(weekStart(new Date(y, m - 1, d)));
}

export function gamePace(g) {
  if (!g || !(g.d >= PACE_MIN_MS) || !(g.n >= PACE_MIN_N)) return null;
  return Math.round((g.n / (g.d / 60000)) * 100) / 100;
}

/** Best and runner-up of a list of {v, at} (ties: the earlier one keeps the record). */
function top2(list) {
  let best = null, second = null;
  for (const x of list) {
    if (!best || x.v > best.v || (x.v === best.v && x.at < best.at)) { second = best; best = x; }
    else if (!second || x.v > second.v) second = x;
  }
  return best ? { n: best.v, at: best.at, prev: second ? second.v : 0 } : null;
}

export function weekTotals(days) {
  const w = {};
  for (const [k, v] of Object.entries(days || {})) if (v > 0) { const wk = weekKey(k); w[wk] = (w[wk] || 0) + v; }
  return w;
}

/** Treasures per saved game (by game id). */
export function lootPerGame(treasures) {
  const c = {};
  for (const x of treasures || []) if (x.game > 0) c[x.game] = (c[x.game] || 0) + 1;
  return c;
}

export function records(data) {
  const games = data.games || [];
  const loot = lootPerGame(data.treasures);
  const paces = games.map((g) => ({ v: gamePace(g), at: g.t })).filter((x) => x.v != null);
  return {
    game: top2(games.map((g) => ({ v: g.n, at: g.t }))),
    day: top2(Object.entries(data.days || {}).filter(([, v]) => v > 0).map(([k, v]) => ({ v, at: k }))),
    week: top2(Object.entries(weekTotals(data.days)).map(([k, v]) => ({ v, at: k }))),
    loot: top2(Object.entries(loot).map(([t, v]) => ({ v, at: Number(t) }))),
    pace: paces.length ? top2(paces) : null,
  };
}

/**
 * Which saved games set a record at the time they were played (for the marks in History).
 * game / pace / loot: the game beat every earlier game. day / week: the last saved game of a day
 * (week) whose total beat every earlier day (week). The same minimums as the celebrations apply.
 * Returns { [game id]: ["game", "day", …] }.
 */
export function recordMarks(data) {
  const games = [...(data.games || [])].sort((a, b) => a.t - b.t);
  const loot = lootPerGame(data.treasures);
  const out = {};
  const mark = (t, k) => { (out[t] ||= []).push(k); };
  let bestN = 0, bestLoot = 0, paces = [];
  for (const g of games) {
    if (g.n > bestN) { if (bestN >= RECORD_MIN.game) mark(g.t, "game"); bestN = g.n; }
    const l = loot[g.t] || 0;
    if (l > bestLoot) { if (bestLoot >= RECORD_MIN.loot) mark(g.t, "loot"); bestLoot = l; }
    const p = gamePace(g);
    if (p != null) {
      if (paces.length >= PACE_MIN_GAMES && p > Math.max(...paces)) mark(g.t, "pace");
      paces.push(p);
    }
  }
  // the last saved game of each day / week
  const lastOf = (keyOf) => { const m = {}; for (const g of games) m[keyOf(g)] = g.t; return m; };
  const dayOf = (g) => dayKey(new Date(g.t));
  const lastDay = lastOf(dayOf), lastWeek = lastOf((g) => weekKey(dayOf(g)));
  const progressive = (totals, min, last, kind) => {
    let best = 0;
    for (const k of Object.keys(totals).sort()) {
      const v = totals[k];
      if (v > best) { if (best >= min && last[k]) mark(last[k], kind); best = v; }
    }
  };
  progressive(data.days || {}, RECORD_MIN.day, lastDay, "day");
  progressive(weekTotals(data.days), RECORD_MIN.week, lastWeek, "week");
  for (const t of Object.keys(out)) out[t].sort((a, b) => RECORD_KINDS.indexOf(a) - RECORD_KINDS.indexOf(b));
  return out;
}

/**
 * How each record grew (1.7.5, Profile chart): every time it was beaten, oldest first, as { at, v }.
 * at is a game time (game, loot, pace) or a day / week start key (day, week).
 */
export function recordProgress(data) {
  const games = [...(data.games || [])].sort((a, b) => a.t - b.t);
  const loot = lootPerGame(data.treasures);
  const climb = (list) => { const out = []; let max = 0; for (const x of list) if (x.v > max) { max = x.v; out.push(x); } return out; };
  const sortKeys = (o) => Object.entries(o || {}).filter(([, v]) => v > 0).sort((a, b) => a[0].localeCompare(b[0])).map(([at, v]) => ({ at, v }));
  return {
    game: climb(games.map((g) => ({ at: g.t, v: g.n }))),
    day: climb(sortKeys(data.days)),
    week: climb(sortKeys(weekTotals(data.days))),
    loot: climb(games.filter((g) => loot[g.t]).map((g) => ({ at: g.t, v: loot[g.t] }))),
    pace: climb(games.map((g) => ({ at: g.t, v: gamePace(g) })).filter((x) => x.v != null)),
  };
}
