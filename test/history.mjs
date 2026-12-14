// History in 1.7: record marks, several games at once (merge, delete, tag, season) and Undo.
import assert from "node:assert/strict";
import { Store, UNDO_MS } from "../src/state.js";
import { recordMarks } from "../src/records.js";

const mk = () => { const s = new Store(); s._loaded = true; s._scheduleSave = () => {}; return s; };
const T0 = new Date(2026, 11, 7, 20, 0).getTime(); // a Monday evening
const day = 86400000;
const withGames = (list) => {
  const s = mk();
  const days = {};
  s.games = list.map(([t, n, d]) => { const k = new Date(t); const key = `${k.getFullYear()}-${String(k.getMonth() + 1).padStart(2, "0")}-${String(k.getDate()).padStart(2, "0")}`; days[key] = (days[key] || 0) + n; return d ? { t, n, d } : { t, n }; });
  s.days = days;
  s.total = list.reduce((a, g) => a + g[1], 0);
  return s;
};

// record marks: only games that beat every earlier one, with the same minimums as the celebrations
{
  const s = withGames([[T0, 3], [T0 + 60000, 6], [T0 + 120000, 5], [T0 + 180000, 9], [T0 + day, 2]]);
  const m = recordMarks(s);
  assert.equal(m[T0], undefined); // the very first game is no record
  assert.equal(m[T0 + 60000], undefined); // beat 3, but the old record was under 5
  assert.deepEqual(m[T0 + 180000], ["game"]); // 9 > 6 (and 6 >= 5)
  assert.equal(m[T0 + day], undefined);
  // the first day is no record; a later bigger day marks its last game
  const s2 = withGames([[T0, 8], [T0 + day, 5], [T0 + day + 60000, 6]]);
  assert.deepEqual(recordMarks(s2)[T0 + day + 60000], ["day"]);
  // most treasures in a game
  s2.treasures = [{ t: T0, id: "gizmo", chest: 1, game: T0 }, { t: T0, id: "gizmo", chest: 2, game: T0 }, ...[1, 2, 3].map((i) => ({ t: T0 + day + 60000, id: "gizmo", chest: 10 + i, game: T0 + day + 60000 }))];
  assert.deepEqual(recordMarks(s2)[T0 + day + 60000], ["day", "loot"]);
  // they reach the stats page with the games
  assert.deepEqual(s2.snapshot().games.at(-1).recs, ["day", "loot"]);
  console.log("ok record marks");
}

// merge: chests, lengths, notes and treasures add up; chests move to the newest game's day
{
  const s = withGames([[T0, 4, 300000], [T0 + day, 6, 600000], [T0 + 2 * day, 1]]);
  s.games[0].note = "first"; s.games[1].note = "second"; s.games[1].tag = "duo";
  s.treasures = [{ t: T0, id: "gizmo", chest: 2, game: T0 }];
  assert.equal(s.mergeGames([T0]), false); // needs two
  assert.ok(s.mergeGames([T0, T0 + day, 999]));
  assert.equal(s.games.length, 2);
  const g = s.games.find((x) => x.t === T0 + day);
  assert.deepEqual([g.n, g.d, g.note, g.tag], [10, 900000, "first · second", "duo"]);
  assert.equal(s.total, 11);
  assert.equal(Object.values(s.days).reduce((a, b) => a + b, 0), 11);
  assert.equal(s.days["2026-12-07"], undefined);
  assert.equal(s.days["2026-12-08"], 10);
  assert.equal(s.treasures[0].game, T0 + day);
  // a game without a length makes the merged length unknown
  assert.ok(s.mergeGames([T0 + day, T0 + 2 * day]));
  assert.equal(s.games[0].d, undefined);
  assert.equal(s.games[0].n, 11);
  console.log("ok merge games");
}

// delete several, bulk tag and season
{
  const s = withGames([[T0, 4], [T0 + 60000, 6], [T0 + 120000, 1]]);
  s.treasures = [{ t: T0, id: "gizmo", chest: 2, game: T0 + 60000 }];
  assert.ok(s.setGamesTag([T0, T0 + 60000], "duo"));
  assert.deepEqual(s.games.map((g) => g.tag), ["duo", "duo", undefined]);
  assert.ok(s.setGamesTag([T0], ""));
  assert.equal(s.games[0].tag, undefined);
  assert.ok(s.setGamesSeason([T0, T0 + 120000], "2026-11-29"));
  assert.equal(s.setGamesSeason([T0], "bad"), false);
  assert.deepEqual(s.games.map((g) => g.season), ["2026-11-29", undefined, "2026-11-29"]);
  assert.ok(s.deleteGames([T0, T0 + 60000]));
  assert.deepEqual([s.games.length, s.total, s.treasures.length], [1, 1, 0]);
  assert.equal(s.deleteGames([12345]), false);
  console.log("ok several games at once");
}

// undo: save, delete, merge; only while nothing else changed and for UNDO_MS
{
  const s = mk();
  s.add(1); s.add(1); s.add(1);
  s.setGameNote(-1, "duo");
  s.logTreasure("gizmo");
  const start = s.gameStart;
  assert.ok(s.endGame());
  assert.equal(s.undoInfo().label, "end");
  assert.ok(s.undo());
  assert.deepEqual([s.game, s.gameStart, s.gameNote, s.games.length, s.total, s.treasures[0].game], [3, start, "duo", 0, 3, -1]);
  assert.equal(s.undo(), false); // once
  s.endGame();
  const t = s.games[0].t;
  assert.ok(s.deleteGame(t));
  assert.equal(s.total, 0);
  assert.ok(s.undo());
  assert.equal(s.total, 3);
  assert.equal(s.games[0].t, t);
  // any other change ends it
  s.deleteGame(t);
  s.add(1);
  assert.equal(s.undoInfo(), null);
  assert.equal(s.undo(), false);
  // too late
  s.endGame();
  assert.equal(s.undo(Date.now() + UNDO_MS + 1), false);
  console.log("ok undo");
}
console.log("history tests passed");
