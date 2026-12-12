import assert from "node:assert/strict";
import { Store, cleanTag } from "../src/state.js";
import { mergeProfiles } from "../app/src/more.js";

assert.equal(cleanTag("duo"), "duo");
assert.equal(cleanTag("Duo!"), "");
assert.equal(cleanTag(""), "");

// a saved game gets the chosen tag, and it can be changed
const s = new Store();
s.gameTag = "duo";
s.add(3);
s.endGame();
assert.equal(s.games[0].tag, "duo");
assert.ok(s.setGameTag(s.games[0].t, "squad"));
assert.equal(s.games[0].tag, "squad");
assert.ok(s.setGameTag(s.games[0].t, ""));
assert.equal(s.games[0].tag, undefined);
assert.equal(s.setGameTag(123, "duo"), false);
// tags survive save + load
s.setGameTag(s.games[0].t, "trio");
const s2 = new Store(); s2._apply(JSON.parse(JSON.stringify(s.data())), true);
assert.equal(s2.games[0].tag, "trio");

// merging profiles into one set of stats
const day = "2026-12-10";
const main = { total: 12, game: 2, days: { [day]: 12 }, games: [{ t: 1000, n: 10 }], treasures: [{ t: 1001, id: "gizmo", chest: 7, game: 1000 }], hotkeys: {}, seasons: [{ name: "X", start: "2026-12-01" }] };
const duo = { total: 9, game: 4, gameNote: "with Pepa", days: { [day]: 5, "2026-12-11": 4 }, games: [{ t: 500, n: 5, note: "first" }], treasures: [{ t: 501, id: "jam", chest: 3, game: 500 }, { t: 600, id: "gizmo", chest: 7, game: -1 }] };
const empty = { total: 0, days: {}, games: [] };
const m = mergeProfiles(main, [{ id: "duo", data: duo }, { id: "squad", data: empty }], 5000);
assert.equal(m.total, 21);
assert.equal(m.game, 2); // the main profile's running game stays running
assert.deepEqual(m.days, { [day]: 17, "2026-12-11": 4 });
assert.equal(m.games.length, 3);
assert.deepEqual(m.games.map((g) => [g.t, g.n, g.tag]), [[500, 5, "duo"], [1000, 10, "main"], [4000, 4, "duo"]]);
assert.equal(m.games[0].note, "first");
assert.equal(m.games[2].note, "with Pepa");
assert.equal(m.seasons.length, 1);
// chest numbers on the merged timeline: duo game 1-5, main game 6-15, duo's running game 16-19
const byT = Object.fromEntries(m.treasures.map((x) => [x.t, x]));
assert.equal(byT[501].chest, 3);
assert.equal(byT[1001].chest, 12);
assert.equal(byT[600].chest, 17);
assert.equal(byT[600].game, 4000);
// the merged data loads cleanly
const s3 = new Store(); s3._apply(m, true);
assert.equal(s3.total, 21);
assert.equal(s3.games.length, 3);
assert.equal(s3.treasures.length, 3);
console.log("tags tests passed");
// the active profile's running game keeps running when the main profile has none
const m2 = mergeProfiles({ ...main, game: 0, total: 10 }, [{ id: "duo", data: duo }], 5000, "duo");
assert.equal(m2.game, 4);
assert.equal(m2.gameNote, "with Pepa");
assert.equal(m2.games.length, 2);
assert.equal(m2.total, 19);
const r2 = m2.treasures.find((x) => x.t === 600);
assert.equal(r2.game, -1);
assert.equal(r2.chest, 17);
console.log("running game kept");
