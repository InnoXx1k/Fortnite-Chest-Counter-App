// End of play (1.7): the evening summary counts only games saved since Fortnite started.
import assert from "node:assert/strict";
import { eveningSummary } from "../app/src/endplay.js";

const S = new Date(2026, 11, 14, 19, 0).getTime(), min = 60000;
const games = [{ t: S - 60 * min, n: 9 }, { t: S + 20 * min, n: 12 }, { t: S + 45 * min, n: 7 }];
const treasures = [{ id: "gizmo", game: S + 20 * min }, { id: "gizmo", game: S + 45 * min }, { id: "jam", game: S - 60 * min }];
assert.deepEqual(eveningSummary(games, treasures, S, S + 90 * min), { games: 2, chests: 19, best: 12, minutes: 90, treasures: { gizmo: 2 } });
assert.equal(eveningSummary(games, treasures, S + 50 * min, S + 90 * min), null);
console.log("end of play tests passed");
