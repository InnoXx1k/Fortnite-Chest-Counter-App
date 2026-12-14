// Start-up check of data.json: a damaged file is kept aside and the newest good copy is used instead
// (the .bak written before every save, then the newest daily backup). Nothing is ever deleted.
import fs from "node:fs";
import path from "node:path";

/** Same test as a restore from backup: an object with a total and days. */
export function isData(d) {
  return !!d && typeof d === "object" && !Array.isArray(d) && Number.isFinite(Number(d.total)) && !!d.days && typeof d.days === "object";
}

/** "missing", "bad" or the data itself. A daily backup file holds it under .data. */
function read(file) {
  let txt;
  try { txt = fs.readFileSync(file, "utf8"); } catch (e) { if (e.code === "ENOENT") return "missing"; throw e; }
  try {
    const j = JSON.parse(txt);
    const d = j && j.app === "chestcounter" && j.data ? j.data : j;
    return isData(d) ? d : "bad";
  } catch {
    return "bad";
  }
}

/** The newest daily backup (chestcounter-zaloha-… / chestcounter-backup-…) in dir, or "". */
function newestBackup(dir) {
  let files = [];
  try { files = fs.readdirSync(dir); } catch { return ""; }
  const list = files.filter((f) => /^chestcounter-(zaloha|backup)-.*\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort((a, b) => b.slice(-15).localeCompare(a.slice(-15)));
  for (const f of list) if (isData(read(path.join(dir, f)))) return path.join(dir, f);
  return "";
}

/**
 * @returns {{ data: object, from: "file" | "new" | "bak" | "backup" | "none", broken?: string, backup?: string }}
 *   from: "file" = all fine, "new" = no data yet (first start), "bak" / "backup" = restored, "none" = nothing to restore.
 */
export function loadChecked(file, backupDir) {
  const main = read(file);
  if (main !== "bad" && main !== "missing") return { data: main, from: "file" };
  const bak = read(file + ".bak");
  if (main === "missing") return bak !== "bad" && bak !== "missing" ? { data: bak, from: "bak" } : { data: {}, from: "new" };
  // keep the damaged file for a later look, under a name the app never reads
  const broken = `${file}.broken-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  fs.renameSync(file, broken);
  if (bak !== "bad" && bak !== "missing") return { data: bak, from: "bak", broken };
  const b = newestBackup(backupDir);
  if (b) return { data: read(b), from: "backup", broken, backup: b };
  return { data: {}, from: "none", broken };
}
