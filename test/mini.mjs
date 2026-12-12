import assert from "node:assert/strict";
import { cleanMiniShow, cleanMiniOpacity, chestsPerDay, tokenEta, bestHour, MINI_DEFAULT } from "../app/src/more.js";

assert.deepEqual(cleanMiniShow(undefined), MINI_DEFAULT);
assert.deepEqual(cleanMiniShow(["hour", "bad", "today", "today"]), ["today", "hour"]);
assert.deepEqual(cleanMiniShow([]), []);
assert.equal(cleanMiniOpacity("x"), 45);
assert.equal(cleanMiniOpacity(3), 10);
assert.equal(cleanMiniOpacity(300), 100);
assert.equal(chestsPerDay({}), 0);
assert.equal(chestsPerDay({ "2026-01-01": 10, "2026-01-02": 30 }), 20);

assert.deepEqual(tokenEta({ cats: [{ token: true, full: true }] }, {}), { active: true });
assert.deepEqual(tokenEta({ cats: [{ token: true, median: 100 }] }, { a: 30 }), { chests: 100, days: 4 });
assert.deepEqual(tokenEta({ cats: [{ token: true, median: 100 }] }, {}), { chests: 100, days: null });
assert.equal(tokenEta({ cats: [] }, {}), null);
const at = (h) => new Date(2026, 0, 1, h, 30).getTime();
assert.equal(bestHour([{ t: at(20), n: 9 }, { t: at(20), n: 9 }]), null);
assert.deepEqual(bestHour([{ t: at(20), n: 9 }, { t: at(20), n: 9 }, { t: at(20), n: 12 }, { t: at(21), n: 1 }, { t: at(21), n: 1 }, { t: at(21), n: 1 }]), { hour: 20, avg: 10 });
console.log("mini tests passed");
