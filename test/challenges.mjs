// Friends' challenges (1.7): weekly numbers shared, challenges, last week's winners, duels, party, badges.
import assert from "node:assert/strict";
import { friendStats, boardRow, weekStats, sessionChests, FriendsHub, toFields } from "../src/friends.js";
import { weekChallenges, lastWeek, duelResult, party, badgesWon, GROUP_GOAL } from "../src/challenges.js";

const at = (d, h = 20, m = 0) => new Date(2026, 11, d, h, m).getTime();
const now = new Date(2026, 11, 13, 21, 0); // Sunday evening; week = Mon 7. 12. – Sun 13. 12.
const store = {
  total: 300, game: 4, xp: 0, tokens: 0,
  days: { "2026-12-01": 40, "2026-12-05": 60, "2026-12-08": 70, "2026-12-12": 40, "2026-12-13": 30 },
  games: [
    { t: at(1), n: 40 }, { t: at(5), n: 60 }, // last week (Saturday 5. 12. = weekend)
    { t: at(8), n: 70 }, { t: at(12, 19), n: 25 }, { t: at(12, 20), n: 15 }, // 70 + 25 + 15 = 110: 100 reached on 12. 12. 20:00
    { t: at(13, 20, 10), n: 12, d: 15 * 60000 }, { t: at(13, 20, 40), n: 18, d: 20 * 60000 },
  ],
  treasures: [{ id: "gizmo", t: at(5) }, { id: "gizmo", t: at(9) }, { id: "gizmo", t: at(12) }, { id: "jam", t: at(13) }],
};
const w = weekStats(store, new Date(2026, 11, 7), now.getTime());
assert.equal(w.best, 70); assert.equal(w.weekend, 25); assert.equal(w.w100, at(12, 20));
assert.deepEqual(w.tr, { gizmo: 2, jam: 1 }); assert.equal(w.first.gizmo, at(9));
// the evening: running game 4 + games less than 30 min apart (20:40 and 20:10 + its 15 min)
assert.equal(sessionChests(store.games, 4, at(13, 21)), 34);
assert.equal(sessionChests(store.games, 0, at(13, 23)), 0);
const s = friendStats(store, "Alex", now);
assert.deepEqual(s.wkd, [0, 70, 0, 0, 0, 40, 30]);
assert.equal(s.we, 25); assert.equal(s.play, 4); assert.equal(s.sess, 34);
assert.deepEqual(s.pw, { wk: "2026-11-30", week: 100, w100: at(5), gz: at(5), we: 60, d: [0, 40, 0, 0, 0, 60, 0] });
console.log("ok - weekly numbers for the challenges");

// the group, as the leaderboard sees it on Sunday
const doc = (uid, name, o) => ({ uid, name, day: "2026-12-13", wk: "2026-12-07", updated: now.getTime() - 60000, total: 500, ...o });
const rows = [
  doc("a", "Alex", { week: 140, w100: at(12, 20), wf: [0, 0, 0, 0, 0, 0, at(9)], we: 25, wkd: [0, 70, 0, 0, 0, 40, 30], play: 4, sess: 34, pw: { wk: "2026-11-30", week: 100, w100: at(5), gz: at(5), we: 60, d: [0, 40, 0, 0, 0, 60, 0] } }),
  doc("b", "Pepa", { week: 120, w100: at(11), wf: [0, 0, 0, 0, 0, 0, at(10)], we: 31, wkd: [10, 10, 10, 10, 40, 20, 20], play: 0, sess: 0, updated: now.getTime() - 3 * 3600000 }),
  // didn't play this week: their last doc is from last week, which counts as last week's numbers
  { uid: "c", name: "Ema", day: "2026-12-06", wk: "2026-11-30", week: 150, w100: at(4), wf: [0, 0, 0, 0, 0, 0, at(2)], we: 20, wkd: [30, 30, 30, 30, 30, 0, 0], total: 900, updated: at(6) },
  { uid: "d", name: "Old", day: "2026-12-13", wk: "2026-12-07", week: 10, total: 10, updated: now.getTime() }, // still on 1.6: no new fields
].map((m) => boardRow(m, now));
assert.equal(rows[2].week, 0); assert.deepEqual(rows[2].last, { week: 150, w100: at(4), gz: at(2), we: 20, d: [30, 30, 30, 30, 30, 0, 0] });
assert.equal(rows[3].last, null); assert.equal(rows[3].live, -1);
const wc = weekChallenges(rows);
assert.deepEqual(wc.first100.uids, ["b"]); assert.deepEqual(wc.gizmo.uids, ["a"]); assert.deepEqual(wc.weekend.uids, ["b"]);
assert.deepEqual(wc.goal, { sum: 270, target: GROUP_GOAL });
const lw = lastWeek(rows);
assert.deepEqual(lw.winner, { uids: ["c"], v: 150 }); assert.deepEqual(lw.first100.uids, ["c"]); assert.deepEqual(lw.gizmo.uids, ["c"]); assert.deepEqual(lw.weekend.uids, ["a"]);
assert.deepEqual(party(rows), { uids: ["a"], chests: 34 });
console.log("ok - weekly challenges, last week's winners, playing now");

// duels: Monday (over, Alex 70 vs Pepa 10), today (still on), last Saturday (from last week's days), too old
const duels = [{ id: "D1", a: "a", b: "b", day: "2026-12-08" }, { id: "D2", a: "b", b: "a", day: "2026-12-13" }, { id: "D3", a: "c", b: "a", day: "2026-12-05" }, { id: "D4", a: "a", b: "b", day: "2026-11-20" }];
assert.deepEqual(duelResult(duels[0], rows, now), { an: 70, bn: 10, over: true, winner: "a", old: false });
assert.deepEqual(duelResult(duels[1], rows, now), { an: 20, bn: 30, over: false, winner: "", old: false });
assert.deepEqual(duelResult(duels[2], rows, now), { an: 0, bn: 60, over: true, winner: "a", old: false });
assert.equal(duelResult(duels[3], rows, now).old, true);
assert.deepEqual(badgesWon(rows, duels, "a", "G", now).map((x) => x.key), ["G:weekend:2026-11-30", "G:duel:D1", "G:duel:D3"]);
console.log("ok - duels and badges");

// hub: badges counted once, sent with our numbers; last week's winner announced once
const fetchFor = (members, ch) => async (url, o) => {
  if (url.includes("accounts:signUp")) return new Response(JSON.stringify({ idToken: "t", refreshToken: "r", localId: "a", expiresIn: "3600" }));
  if (url.includes("/members?")) return new Response(JSON.stringify({ documents: members.map((m) => ({ name: "x/members/" + m.uid, fields: toFields(m) })) }));
  if (url.includes("/challenges?")) return new Response(JSON.stringify({ documents: ch.map((d) => ({ name: "x/challenges/" + d.id, fields: toFields({ type: "duel", a: d.a, b: d.b, day: d.day }) })) }));
  if (url.endsWith("/groups/ABCD2345")) return new Response(JSON.stringify({ fields: toFields({ name: "Squad", owner: "a" }) }));
  if (url.endsWith(":commit")) { sent.push(JSON.parse(o.body)); return new Response("{}"); }
  return new Response("{}");
};
const sent = [], news = [];
const members = [
  { uid: "a", name: "Alex", day: "2026-12-13", wk: "2026-12-07", week: 140, total: 500, wkd: [0, 70, 0, 0, 0, 40, 30], pw: { wk: "2026-11-30", week: 100, w100: 0, gz: 0, we: 60, d: [0, 40, 0, 0, 0, 60, 0] } },
  { uid: "b", name: "Pepa", day: "2026-12-13", wk: "2026-12-07", week: 120, total: 400, wkd: [10, 10, 10, 10, 40, 20, 20], pw: { wk: "2026-11-30", week: 90, w100: 0, gz: 0, we: 10, d: [0, 0, 0, 0, 0, 0, 0] } },
];
const conf = { name: "Alex", groups: [{ code: "ABCD2345", name: "Squad" }], active: "ABCD2345" };
const hub = new FriendsHub({ cfg: { apiKey: "k", projectId: "p" }, conf, stats: (n) => friendStats(store, n, now), fetch: fetchFor(members, [duels[0]]), notify: (x) => news.push(x), now: () => now, pushMs: 5 });
await hub.refresh(); await hub.refresh();
assert.deepEqual(conf.badges.n, { winner: 1, weekend: 1, duel: 1 });
assert.equal(news.length, 1); assert.deepEqual(news[0], { kind: "winner", group: "Squad", names: ["Alex"], n: 100, me: true });
assert.equal(hub.state().board.challenges.duels[0].winner, "a");
await hub.push();
const fields = sent.at(-1).writes[0].update.fields;
assert.deepEqual(fields.bdg.arrayValue.values.map((v) => Number(v.integerValue)), [1, 0, 0, 1, 1]); // winner, first100, gizmo, weekend, duel
hub.stop();
console.log("ok - hub counts badges once and announces the winner once");
console.log("challenges tests passed");
