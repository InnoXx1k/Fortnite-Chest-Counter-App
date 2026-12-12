// Helpers for the SignPath code signing steps in .github/workflows/app.yml.
// Only used when signing is turned on (repository variable SIGNPATH_ENABLED = true).
//
//   node signing.mjs app-update <win-unpacked dir>
//     Writes resources/app-update.yml (the update feed of the installed app). electron-builder writes it only
//     when it packs the app for the installer, but in the signing flow the app is packed on its own first
//     (so its .exe can be signed before it goes into the installer).
//
//   node signing.mjs refresh <release dir>
//     Signing changes the installer, so its sha512, size and .blockmap in latest.yml no longer match.
//     This recomputes them; otherwise installed apps would refuse the update (checksum mismatch).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const yaml = require("js-yaml");
const pkg = JSON.parse(fs.readFileSync(new URL("./package.json", import.meta.url), "utf8"));

const [cmd, dir] = process.argv.slice(2);
if (!dir) fail("usage: node signing.mjs app-update|refresh <dir>");

if (cmd === "app-update") {
  const pub = pkg.build.publish[0];
  const file = path.join(dir, "resources", "app-update.yml");
  if (!fs.existsSync(path.dirname(file))) fail("no resources folder in " + dir);
  // same content as electron-builder writes for the generic provider
  const text = yaml.dump({ provider: pub.provider, url: pub.url, updaterCacheDirName: `${pkg.name}-updater` }, { lineWidth: -1 });
  fs.writeFileSync(file, text);
  console.log("wrote " + file + "\n" + text);
} else if (cmd === "refresh") {
  const { buildBlockMap } = require("app-builder-lib/out/targets/blockmap/blockmap.js");
  const ymlFile = path.join(dir, "latest.yml");
  const info = yaml.load(fs.readFileSync(ymlFile, "utf8"));
  for (const f of info.files) {
    const file = path.join(dir, f.url);
    if (!fs.existsSync(file)) fail("missing " + file);
    const map = file + ".blockmap";
    let sum;
    if (fs.existsSync(map)) {
      sum = await buildBlockMap(file, "gzip", map); // also rewrites the .blockmap for differential updates
    } else {
      const buf = fs.readFileSync(file);
      sum = { size: buf.length, sha512: crypto.createHash("sha512").update(buf).digest("base64") };
    }
    console.log(`${f.url}: ${f.size} -> ${sum.size} bytes`);
    f.sha512 = sum.sha512;
    f.size = sum.size;
  }
  const main = info.files.find((f) => f.url === info.path) || info.files[0];
  info.sha512 = main.sha512;
  fs.writeFileSync(ymlFile, yaml.dump(info, { lineWidth: -1 }));
  console.log(fs.readFileSync(ymlFile, "utf8"));
} else {
  fail("unknown command " + cmd);
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
