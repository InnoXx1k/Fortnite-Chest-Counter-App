import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadChecked } from "../app/src/datacheck.js";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-check-"));
const file = path.join(tmp, "data.json"), bdir = path.join(tmp, "backups");
const good = (n) => JSON.stringify({ total: n, days: {} });
const reset = () => { for (const f of fs.readdirSync(tmp)) fs.rmSync(path.join(tmp, f), { recursive: true }); };

// first start
assert.deepEqual(loadChecked(file, bdir), { data: {}, from: "new" });
// fine
fs.writeFileSync(file, good(5));
assert.equal(loadChecked(file, bdir).from, "file");
assert.equal(loadChecked(file, bdir).data.total, 5);
// damaged, .bak fine: .bak is used, the damaged file is kept aside
fs.writeFileSync(file, '{"total": 5, "da');
fs.writeFileSync(file + ".bak", good(4));
let r = loadChecked(file, bdir);
assert.equal(r.from, "bak"); assert.equal(r.data.total, 4);
assert.ok(fs.existsSync(r.broken) && !fs.existsSync(file));
// damaged and .bak damaged: the newest good daily backup
reset();
fs.writeFileSync(file, "null");
fs.writeFileSync(file + ".bak", "{}");
fs.mkdirSync(bdir);
const wrap = (n) => JSON.stringify({ app: "chestcounter", version: 1, data: { total: n, days: {} } });
fs.writeFileSync(path.join(bdir, "chestcounter-backup-2026-12-01.json"), wrap(1));
fs.writeFileSync(path.join(bdir, "chestcounter-zaloha-2026-12-03.json"), wrap(3));
fs.writeFileSync(path.join(bdir, "chestcounter-zaloha-2026-12-05.json"), "broken");
fs.writeFileSync(path.join(bdir, "other.json"), wrap(9));
r = loadChecked(file, bdir);
assert.equal(r.from, "backup"); assert.equal(r.data.total, 3); assert.match(r.backup, /2026-12-03/);
// nothing to restore
reset();
fs.writeFileSync(file, "\u0000\u0000");
r = loadChecked(file, bdir);
assert.equal(r.from, "none"); assert.deepEqual(r.data, {});
// data.json gone but .bak there (as before 1.7: use it)
reset();
fs.writeFileSync(file + ".bak", good(7));
assert.equal(loadChecked(file, bdir).data.total, 7);
fs.rmSync(tmp, { recursive: true });
console.log("datacheck tests passed");
