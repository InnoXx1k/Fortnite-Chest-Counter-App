// 1.7.5: Twitch moderator commands with a real Store, plus the small comfort helpers (qol.js).
import assert from "node:assert/strict";
import { Store } from "../src/state.js";
import { Twitch, dropId, chatRole } from "../src/twitch.js";
import { TREASURES } from "../src/rewards.js";
import { inQuiet, cleanQuiet, accidentalGames, hotkeyIssues } from "../src/qol.js";

const s = new Store(); s._loaded = true; s._scheduleSave = () => {};
s.twitch = { login: "alex", token: "x", features: { bets: true } };
const sent = [];
const mods = [];
const tw = new Twitch(s, { treasures: TREASURES, lang: () => "cs", onMod: (e) => mods.push(e) });
tw.state = "connected";
tw.ws = { send: (l) => sent.push(l) };
const say = (user, text, tags = "") => tw._chat({ tags: Object.fromEntries(tags.split(";").filter(Boolean).map((x) => x.split("="))), prefix: `${user}!x@x`, text });
const last = () => sent.at(-1).replace("PRIVMSG #alex :", "");

// who may
assert.equal(chatRole({}, "alex", "alex"), "broadcaster");
assert.equal(chatRole({ mod: "1" }, "pepa", "alex"), "mod");
assert.equal(chatRole({ badges: "vip/1" }, "ema", "alex"), "vip");
say("divak", "!chest +1"); assert.equal(s.game, 0, "a viewer can't");
say("ema", "!chest +1", "badges=vip/1"); assert.equal(s.game, 0, "VIPs off by default");
say("pepa", "!chest +3", "mod=1;display-name=Pepa"); assert.equal(s.game, 3);
assert.equal(last(), "✔ Mod Pepa: +3 (dnes 3)");
say("pepa", "!chest +9", "mod=1"); assert.equal(s.game, 3); assert.match(last(), /max 5/);
tw.setMods({ vip: true, list: "Kuba, @Lada" });
assert.deepEqual(s.twitch.mods, { mods: true, vip: true, list: ["kuba", "lada"] });
say("ema", "!chest -1", "badges=vip/1"); assert.equal(s.game, 2); assert.match(last(), /^✔ VIP ema: -1/);
say("lada", "!chest +1"); assert.equal(s.game, 3, "named list");
console.log("ok - who may: streamer, mods, VIPs when on, named list; cap of 5");

// drops, spot, note, save
assert.equal(dropId("Gizmo"), "gizmo"); assert.equal(dropId("krumpáč"), "pickaxe"); assert.equal(dropId("loa"), "loading"); assert.equal(dropId("xyz"), "");
say("pepa", "!drop gizmo", "mod=1"); assert.equal(s.treasures.filter((x) => x.game === -1).length, 1); assert.match(last(), /Gizmo/);
say("pepa", "!drop banan", "mod=1"); assert.match(last(), /^✖/);
say("pepa", "!undrop", "mod=1"); assert.equal(s.treasures.length, 0);
say("pepa", "!spot Tilted Towers", "mod=1"); assert.equal(s.gameSpot, "Tilted Towers");
say("pepa", "!note dobrá hra", "mod=1"); assert.equal(s.gameNote, "dobrá hra");
say("pepa", "!save", "mod=1"); assert.equal(s.game, 0); assert.equal(s.games.length, 1); assert.equal(s.games[0].spot, "Tilted Towers");
console.log("ok - !drop / !undrop / !spot / !note / !save");

// the log and Undo (newest first)
const log = tw.view().modLog;
assert.equal(log[0].text, "hra uložena (3)"); assert.equal(log[0].canUndo, true);
assert.equal(tw.modUndo(log[0].id), true); assert.equal(s.games.length, 0); assert.equal(s.game, 3); assert.equal(s.gameSpot, "Tilted Towers");
assert.equal(tw.modUndo(log[0].id), false, "only once");
const spotE = tw.view().modLog.find((e) => e.text.startsWith("místo dropu")); tw.modUndo(spotE.id); assert.equal(s.gameSpot, "");
const undropE = tw.view().modLog.find((e) => e.text.startsWith("zpět")); tw.modUndo(undropE.id); assert.equal(s.treasures.length, 1, "undo of !undrop puts it back");
const plusE = tw.view().modLog.find((e) => e.text === "+3 chestky"); const g = s.game; tw.modUndo(plusE.id); assert.equal(s.game, g - 3);
assert.ok(mods.length >= 8, "every action reaches the app (notification center)");
console.log("ok - mod log with Undo for each action");

// !tip open / close / reset, !modlock
assert.equal(tw._chat({ tags: { mod: "1" }, prefix: "pepa!x", text: "!tip 5" }), undefined);
say("pepa", "!tip reset", "mod=1"); assert.equal(tw.view().round.open, true);
say("jana", "!tip 4"); assert.equal(tw.view().round.tips, 1, "viewers still tip with !tip N");
say("pepa", "!tip close", "mod=1"); assert.equal(tw.view().round.open, false);
say("pepa", "!tip open", "mod=1"); assert.equal(tw.view().round.open, true);
say("pepa", "!modlock", "mod=1"); assert.equal(tw.modLock, false, "only the streamer locks");
say("alex", "!modlock"); assert.equal(tw.modLock, true); assert.match(last(), /vypnuté/);
const gl = s.game; say("pepa", "!chest +1", "mod=1"); assert.equal(s.game, gl, "locked");
say("alex", "!chest +1"); assert.equal(s.game, gl + 1, "the streamer still can");
say("alex", "!modlock"); assert.equal(tw.modLock, false);
console.log("ok - !tip open/close/reset and !modlock");

// qol helpers
assert.deepEqual(cleanQuiet({ on: 1, from: "25:00" }), { on: true, from: "22:00", to: "08:00" });
const at = (h, m = 0) => new Date(2026, 11, 14, h, m);
assert.equal(inQuiet({ on: true, from: "22:00", to: "08:00" }, at(23)), true);
assert.equal(inQuiet({ on: true, from: "22:00", to: "08:00" }, at(7, 59)), true);
assert.equal(inQuiet({ on: true, from: "22:00", to: "08:00" }, at(8)), false);
assert.equal(inQuiet({ on: true, from: "13:00", to: "15:00" }, at(14)), true);
assert.equal(inQuiet({ on: false, from: "00:00", to: "23:59" }, at(14)), false);
assert.deepEqual(accidentalGames([{ t: 1, n: 1, d: 20000 }, { t: 2, n: 2, d: 90000 }, { t: 3, n: 30, d: 30000 }, { t: 4, n: 2, d: 5000 }, { t: 5, n: 1 }]), [4, 1]);
const k = (vk, label, mod = {}) => ({ vk, label, ...mod });
assert.deepEqual(hotkeyIssues({ plus: k(70, "F"), minus: k(70, "F") }).map((x) => x.kind), ["same", "game", "game"]);
assert.deepEqual(hotkeyIssues({ plus: k(107, "Num +"), minus: k(109, "Num -") }), []);
assert.deepEqual(hotkeyIssues({ plus: k(70, "Ctrl + F", { ctrl: true }), minus: k(71, "Shift + G", { shift: true }) }).map((x) => x.which), ["minus"]);
console.log("ok - quiet hours, games saved by mistake, hotkey checks");

// challenges on the overlay and in the Discord summary
const { challengeSummary, challengeLines } = await import("../src/challenges.js");
const board = { rows: [{ uid: "a", name: "Alex", week: 80 }, { uid: "b", name: "Pepa", week: 92 }], challenges: {
  week: { first100: { uids: [], v: 0, lead: { uids: ["b"], v: 92 } }, goal: { sum: 172, target: 1000 } },
  last: { winner: { uids: ["b"], v: 260 } },
  duels: [{ a: "a", b: "b", an: 30, bn: 12, over: false, winner: "" }, { a: "b", b: "a", an: 50, bn: 40, over: true, winner: "b" }] } };
const sum = challengeSummary(board, "a");
assert.deepEqual(sum.duel, { me: 30, them: 12, opp: "Pepa" });
assert.equal(sum.week, 80); assert.equal(sum.first100.lead, 92);
assert.deepEqual(challengeLines(sum, true), ["👑 Vítěz minulého týdne: Pepa (260 chestek)", "🏁 Závod na 100: vede Pepa (92/100)", "🎯 Společný cíl: 172 / 1000", "⚔ Duel Pepa vs Alex: 50 : 40, vyhrál(a) Pepa"]);
assert.equal(challengeSummary({ rows: [] }, "a"), null);
console.log("ok - challenge summary for the overlay and Discord");

// move to a new PC: no secrets in the file, settings whitelisted
const { buildMove, readMove } = await import("../app/src/move.js");
const mv = buildMove({ total: 5, days: {}, games: [], twitch: { token: "T", refresh: "R", login: "alex", clientId: "c", mods: { mods: true } } },
  { theme: "mica", discord: "https://discord.com/api/webhooks/x", friends: { session: { uid: 1 } }, bounds: { x: 1 }, quiet: { on: true, from: "22:00", to: "08:00" } }, {}, "1.7.5");
const txt = JSON.stringify(mv);
assert.ok(!txt.includes("webhooks") && !txt.includes('"T"') && !txt.includes('"R"') && !txt.includes("session") && !txt.includes("bounds"), txt);
const back = readMove(txt); assert.equal(back.settings.theme, "mica"); assert.equal(back.data.twitch.clientId, "c");
assert.throws(() => readMove('{"app":"x"}')); assert.throws(() => readMove(JSON.stringify({ ...mv, settings: { discord: "x" }, data: null })));
assert.equal(readMove(JSON.stringify({ ...mv, settings: { discord: "x", theme: "dark" } })).settings.discord, undefined);
console.log("ok - move file has data and settings but no secrets");

// seasons from GitHub, profile look, record progress
const { setSeasonFeed, allSeasons, seasonStartOf, cleanSeasonFeed } = await import("../src/seasons.js");
assert.equal(seasonStartOf("2026-12-14"), "2026-12-05");
setSeasonFeed([{ start: "2027-03-01", name: "Infinite S2" }, { start: "bad", name: "x" }]);
assert.equal(allSeasons().at(-1).name, "Infinite S2"); assert.equal(seasonStartOf("2027-03-02"), "2027-03-01");
assert.equal(seasonStartOf("2027-03-02", [{ start: "2027-03-02", name: "Mine" }]), "2027-03-02");
assert.deepEqual(cleanSeasonFeed("nope"), []); setSeasonFeed([]);
const { cleanMe } = await import("../src/state.js");
assert.deepEqual(cleanMe({ ini: "a-l!x", col: 9, show: ["game", "x", "day", "week", "pace"] }), { ini: "AL", col: 0, show: ["game", "day", "week"] });
const { recordProgress } = await import("../src/records.js");
const rp = recordProgress({ games: [{ t: 1, n: 5 }, { t: 2, n: 3 }, { t: 3, n: 9 }], days: { "2026-12-01": 8, "2026-12-02": 9 }, treasures: [] });
assert.deepEqual(rp.game, [{ at: 1, v: 5 }, { at: 3, v: 9 }]); assert.equal(rp.day.length, 2);
console.log("ok - season feed, avatar / showcase cleaning, record progress");
console.log("mods tests passed");
