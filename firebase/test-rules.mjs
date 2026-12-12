// Checks firestore.rules against the local Firebase emulator (not part of npm test: needs Java + firebase-tools).
//   cd firebase && npx firebase-tools emulators:start --only firestore,auth --project demo-cc   (firebase.json below)
//   node firebase/test-rules.mjs
import assert from "node:assert/strict";
const { FriendsApi, FriendsHub } = await import(new URL("../app/src/friends.js", import.meta.url));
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
// token refresh with stored session
const A2 = new FriendsApi({ cfg, session: A.session });
await A2._auth(); assert.equal(A2.uid, A.uid);

// Hub end to end
const conf = {}; let store = { total: 7, days: { "2026-12-12": 7 }, games: [{ t: 1, n: 7 }], treasures: [], tokens: 0, xp: 0 };
const { friendStats } = await import(new URL("../app/src/friends.js", import.meta.url));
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
