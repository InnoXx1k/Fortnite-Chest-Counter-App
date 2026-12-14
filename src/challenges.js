// Friends' challenges (1.7). Everything is counted from the numbers the members already share (friends.js
// boardRow), so nobody has to report a result: weekly challenges, last week's winners, evening duels, party.
import { dayKey, weekDays } from "./time.js";

/** A day in last week. */
const lastMonday = (now) => new Date(new Date(weekDays(now)[0] + "T12:00:00").getTime() - 3 * 86400000);

export const GROUP_GOAL = 1000; // chests the whole group collects together in a week
export const FIRST_TO = 100;

const winners = (rows, val, better) => {
  let best = null, out = [];
  for (const r of rows) {
    const v = val(r);
    if (!(v > 0)) continue;
    if (best === null || better(v, best)) { best = v; out = [r.uid]; } else if (v === best) out.push(r.uid);
  }
  return { uids: out, v: best || 0 };
};
const most = (rows, val) => winners(rows, val, (a, b) => a > b);
const first = (rows, val) => winners(rows, val, (a, b) => a < b);

/** This week's challenges: first to 100 chests, the first Gizmo, best weekend game, the group goal. */
export function weekChallenges(rows) {
  return {
    first100: { ...first(rows, (r) => r.w100), lead: most(rows, (r) => r.week) },
    gizmo: first(rows, (r) => r.wf?.gizmo),
    weekend: most(rows, (r) => r.we),
    goal: { sum: rows.reduce((a, r) => a + (r.week || 0), 0), target: GROUP_GOAL },
  };
}

/** Last week's results from each member's row.last (null = no numbers from last week). */
export function lastWeek(rows) {
  const r = rows.filter((x) => x.last);
  return {
    winner: most(r, (x) => x.last.week),
    first100: first(r, (x) => x.last.w100),
    gizmo: first(r, (x) => x.last.gz),
    weekend: most(r, (x) => x.last.we),
  };
}

/**
 * A duel: two members, one day; whoever opens more chests that day wins. Counted from the members' chests per
 * day of this week (wkd) or of last week (last.d); older duels can't be counted any more. Returns { an, bn, over, winner (uid, "" for a draw), old (no longer countable) }.
 */
export function duelResult(d, rows, now = new Date()) {
  const A = rows.find((r) => r.uid === d.a), B = rows.find((r) => r.uid === d.b);
  let idx = weekDays(now).indexOf(d.day), key = "wkd";
  if (idx < 0) { idx = weekDays(lastMonday(now)).indexOf(d.day); key = "last"; }
  if (idx < 0) return { an: 0, bn: 0, over: true, winner: "", old: true };
  const day = (r) => (key === "wkd" ? r?.wkd?.[idx] : r?.last?.d?.[idx]) || 0;
  const an = day(A), bn = day(B);
  const over = d.day < dayKey(now);
  return { an, bn, over, winner: !over || an === bn ? "" : an > bn ? d.a : d.b, old: false };
}

/** Who plays right now and their evening's chests together (row.live = evening chests, -1 = not playing). */
export function party(rows) {
  const on = rows.filter((r) => r.live >= 0);
  return { uids: on.map((r) => r.uid), chests: on.reduce((a, r) => a + r.live, 0) };
}

/**
 * Badges `uid` has won in this group: last week's challenges (once their week is over) and finished duels.
 * Each comes with a key, so the same win is counted once: [{ id, key }].
 */
export function badgesWon(rows, duels, uid, code, now = new Date()) {
  const out = [], lw = lastWeek(rows), wk = weekDays(lastMonday(now))[0];
  for (const id of ["winner", "first100", "gizmo", "weekend"]) if (lw[id].uids.includes(uid)) out.push({ id, key: `${code}:${id}:${wk}` });
  for (const d of duels) {
    const r = duelResult(d, rows, now);
    if (r.over && r.winner === uid) out.push({ id: "duel", key: `${code}:duel:${d.id}` });
  }
  return out;
}
