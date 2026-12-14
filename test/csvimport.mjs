// Import games from CSV (1.7): our own export and plain sheets, no duplicates, Undo takes it back.
import assert from "node:assert/strict";
import { parseGamesCsv, parseDate } from "../src/csvimport.js";
import { Store } from "../src/state.js";

assert.equal(parseDate("2026-12-14 18:30"), new Date(2026, 11, 14, 18, 30).getTime());
assert.equal(parseDate("14. 12. 2026"), new Date(2026, 11, 14, 12, 0).getTime());
assert.equal(parseDate("14.12.2026 9:05"), new Date(2026, 11, 14, 9, 5).getTime());
assert.equal(parseDate("12/14/2026"), new Date(2026, 11, 14, 12, 0).getTime());
assert.equal(parseDate("2026-02-30"), 0);
assert.equal(parseDate("yesterday"), 0);

// our own export: BOM, header, ";" and a quoted treasure list
const own = "﻿date;chests;length (min);treasures\r\n2026-12-13 20:00;12;14,5;\"Gizmo, Vehicle\"\r\n2026-12-13 20:30;8;;\r\n";
assert.deepEqual(parseGamesCsv(own), { games: [{ t: new Date(2026, 11, 13, 20, 0).getTime(), n: 12, d: 870000 }, { t: new Date(2026, 11, 13, 20, 30).getTime(), n: 8 }], bad: 0 });
// a plain sheet with "," and a broken line
const sheet = "1.12.2026,5\n2.12.2026,abc\n3.12.2026,7,20";
const r = parseGamesCsv(sheet);
assert.equal(r.games.length, 2); assert.equal(r.bad, 1); assert.equal(r.games[1].d, 1200000);
console.log("ok - CSV parsed (own export, Czech dates, US dates, broken lines)");

const s = new Store(); s._loaded = true; s._scheduleSave = () => {};
assert.equal(s.importGames(parseGamesCsv(own).games), 2);
assert.equal(s.total, 20); assert.equal(s.days["2026-12-13"], 20); assert.equal(s.games.length, 2);
assert.equal(s.importGames(parseGamesCsv(own).games), 0); // same file again: nothing new
assert.equal(s.total, 20);
assert.equal(s.importGames(r.games), 2);
assert.equal(s.total, 32); assert.equal(s.undoInfo().label, "import");
assert.ok(s.undo()); assert.equal(s.total, 20); assert.equal(s.games.length, 2);
console.log("ok - imported games add up, no duplicates, Undo takes the import back");
console.log("csv import tests passed");
