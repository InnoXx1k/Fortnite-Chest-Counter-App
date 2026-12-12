// Bundles the app's main process (with the shared plugin code from ../src) into dist/main.mjs
// and puts Koffi's Windows modules (global hotkeys) into build/koffi for electron-builder.
import { build } from "esbuild";
import { existsSync, mkdirSync, cpSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
mkdirSync(path.join(here, "dist"), { recursive: true });
await build({
  entryPoints: [path.join(here, "src", "main.js")],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: path.join(here, "dist", "main.mjs"),
  external: ["electron"],
  loader: { ".html": "text", ".txt": "text", ".mp3": "binary" },
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: "warning",
});

const koffi = path.join(root, "com.fonko.chestcounter.sdPlugin", "bin", "koffi");
if (!existsSync(path.join(koffi, "win32_x64", "koffi.node"))) execFileSync(process.execPath, ["tools/fetch-koffi.mjs"], { cwd: root, stdio: "inherit" });
cpSync(koffi, path.join(here, "build", "koffi"), { recursive: true });
console.log("app build ok");
