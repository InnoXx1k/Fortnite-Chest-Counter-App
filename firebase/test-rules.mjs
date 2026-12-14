// Checks firestore.rules against the local Firebase emulator (not part of npm test: needs Java + firebase-tools).
//   cd firebase && npx firebase-tools emulators:start --only firestore,auth --project demo-cc   (firebase.json below)
//   node firebase/test-rules.mjs
import assert from "node:assert/strict";
const { FriendsApi, FriendsHub, toFields } = await import(new URL("../src/friends.js", import.meta.url));
const cfg = { apiKey: "fake", projectId: "demo-cc", emulator: "127.0.0.1:8085", authEmulator: "127.0.0.1:9099" };
const st = (name, o = {}) => ({ v: 1, name, total: 100, day: "2026-12-12", today: 5, wk: "2026-12-07", week: 20, games: 10, best: 15, bestDay: 30, tokens: 1, treasures: 4, level: 3, ...o });
const A = new FriendsApi({ cfg }), B = new FriendsApi({ cfg }), C = new FriendsApi({ cfg });
const g = await A.createGroup("Kámoši", st("Alex"));
console.log("created", g.code);
const fail = async (p, kind) => { try { await p; } catch (e) { assert.equal(e.kind, kind, e.message); return; } assert.fail("should fail " + kind); };
// outsider can't read members
await C._auth();
await fail(C.members(g.code), "denied");
// list groups forbidden
await fail(C._req("GET", "/groups"), "denied");
// wrong code
await fail(B.joinGroup("ABCDEFGH", st("Pepa")), "notFound");
await B.joinGroup(g.code, st("Pepa"));
const m = await B.members(g.code);
assert.equal(m.length, 2); assert.ok(m[0].updated > 0);
// can't write someone else's doc
await fail(B._commit([{ update: { name: B._name(`groups/${g.code}/members/${A.uid}`), fields: {} } }]), "denied");
// sanity limits
await fail(C.joinGroup(g.code, st("X", { best: 999 })), "denied");
await fail(C.joinGroup(g.code, st("X", { today: 50, week: 20 })), "denied");
await fail(C.joinGroup(g.code, st("X", { extra: 1 })), "denied");
await fail(C.joinGroup(g.code, st("")), "denied");
// throttle: immediate update refused
await fail(B.pushStats(g.code, st("Pepa", { total: 101 })), "denied");
// non-owner can't kick or rename
await fail(B.removeMember(g.code, A.uid), "denied");
await fail(B.renameGroup(g.code, "lol"), "denied");
await A.renameGroup(g.code, "Squad");
assert.equal((await B.getGroup(g.code)).name, "Squad");
// owner kicks B; B's push with exists precondition -> notFound
await A.removeMember(g.code, B.uid);
await fail(B.pushStats(g.code, st("Pepa")), "denied");
await fail(B.members(g.code), "denied");
// leave
await A.removeMember(g.code);
await fail(A.members(g.code), "denied");
// 1.7: weekly numbers, badges and duels
const wk = { tr: [0, 0, 0, 0, 0, 0, 3], wkd: [1, 2, 3, 4, 5, 0, 5], wb: 12, we: 9, w100: 1797000000000, wtr: [0, 0, 0, 0, 0, 0, 1], wf: [0, 0, 0, 0, 0, 0, 1797000000000],
  pw: { wk: "2026-11-30", week: 50, w100: 0, gz: 0, we: 3, d: [0, 0, 0, 0, 0, 0, 0] }, play: 3, sess: 15, bdg: [0, 0, 0, 0, 2], ini: "AL", av: 3, ss: "2026-12-05", sc: 40 };
const g2 = await A.createGroup("Výzvy", st("Alex", wk));
await B.joinGroup(g2.code, st("Pepa")); // a 1.6 member without the new numbers still works
await fail(C.joinGroup(g2.code, st("X", { ...wk, wkd: [1, 2, 3] })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, tr: { gizmo: 1 } })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, wb: 999 })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, w100: -1 })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, bdg: [1, 2] })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, pw: { wk: "2026-11-30" } })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, sess: 5000 })), "denied");
// 1.7.5: avatar and season chests
await fail(C.joinGroup(g2.code, st("X", { ...wk, ini: "ABC" })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, av: 8 })), "denied");
await fail(C.joinGroup(g2.code, st("X", { ...wk, ss: "loni" })), "denied");
const mm = await A.members(g2.code);
assert.deepEqual(mm.find((x) => x.uid === A.uid).wkd, wk.wkd);
assert.equal(mm.find((x) => x.uid === A.uid).ini, "AL"); assert.equal(mm.find((x) => x.uid === A.uid).sc, 40);
const duel = await A.createDuel(g2.code, B.uid, "2026-12-13");
assert.equal((await B.challenges(g2.code)).length, 1);
await C._auth();
await fail(C.challenges(g2.code), "denied"); // outsiders can't read duels
await fail(A.createDuel(g2.code, A.uid, "2026-12-13"), "denied"); // not against yourself
await fail(A.createDuel(g2.code, C.uid, "2026-12-13"), "denied"); // only against a member
await fail(B._commit([{ update: { name: B._name(`groups/${g2.code}/challenges/ABCDEFGHJKLMNPQR`), fields: toFields({ type: "duel", a: A.uid, b: B.uid, day: "2026-12-13" }) }, updateTransforms: [{ fieldPath: "created", setToServerValue: "REQUEST_TIME" }] }]), "denied"); // not in someone else's name
await B.removeChallenge(g2.code, duel); // the challenged player calls it off
assert.equal((await A.challenges(g2.code)).length, 0);
await A.removeMember(g2.code, B.uid); await A.removeMember(g2.code);

// token refresh with stored session
const A2 = new FriendsApi({ cfg, session: A.session });
await A2._auth(); assert.equal(A2.uid, A.uid);

// Hub end to end
const conf = {}; let store = { total: 7, days: { "2026-12-12": 7 }, games: [{ t: 1, n: 7 }], treasures: [], tokens: 0, xp: 0 };
const { friendStats } = await import(new URL("../src/friends.js", import.meta.url));
const hub = new FriendsHub({ cfg, conf, stats: (n) => friendStats(store, n), pushMs: 16000 });
hub.setName("Alex"); hub.stop(); hub.stopped = false;
assert.equal(await hub.create("Test"), true, hub.error);
await hub.refresh();
assert.equal(hub.state().board.rows.length, 1); assert.equal(hub.state().board.rows[0].total, 7);
const hub2 = new FriendsHub({ cfg, conf: { name: "Pepa" }, stats: (n) => friendStats(store, n) });
assert.equal(await hub2.join(hub.conf.active.toLowerCase().replace(/(....)/, "$1-")), true, hub2.error);
await hub.refresh(); assert.equal(hub.state().board.rows.length, 2);
assert.equal(await hub.kick(hub.conf.active, hub2.api.uid), true, hub.error);
await hub2.refresh(); assert.equal(hub2.state().notice, "removed"); assert.equal(hub2.on, false);
assert.equal(await hub.leaveAll(), true); assert.equal(hub.on, false);
hub.stop(); hub2.stop();
console.log("emulator tests passed");
