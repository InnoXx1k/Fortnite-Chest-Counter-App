// "Report a bug": a text file with the version, the system and the end of the log. Never the Discord webhook,
// the friends sign-in or group codes: only plain settings are listed, and the log is cleaned of links and paths.
import fs from "node:fs";
import os from "node:os";

const LOG_LINES = 300;

/** Hides what could identify the user or let someone post as them. */
export function clean(text) {
  const home = os.homedir();
  return text
    .split(home).join("~")
    .replace(/https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\S+/gi, "[discord webhook]")
    .replace(/groups\/[^/\s"']+/g, "groups/[code]")
    .replace(/members\/[^/\s"']+/g, "members/[id]")
    .replace(/([?&]key=)[^&\s"']+/g, "$1[key]");
}

function tail(file, n) {
  let s = "";
  for (const f of [file + ".old", file]) { try { s += fs.readFileSync(f, "utf8"); } catch {} }
  return s.split("\n").filter(Boolean).slice(-n).join("\n");
}

/**
 * @param {{ version: string, electron: string, logFile: string, config: object, lang: string, port: number }} o
 */
export function bugReport({ version, electron, logFile, config, lang, port }) {
  const settings = {
    lang, port,
    theme: config.theme, accent: config.accent, compact: config.compact, sideCollapsed: config.sideCollapsed,
    mini: config.mini, miniShow: config.miniShow, notify: config.notify, backup: config.backup, updates: config.updates,
    openWithGame: config.openWithGame, keys: config.keys.map((k) => k.type === "counter" ? "counter" : k.treasure),
    tags: config.profiles.length, customSounds: Object.keys(config.sounds),
    discordSet: !!config.discord, friendsSignedIn: !!config.friends.session,
  };
  return [
    "Fortnite Chest Counter - bug report",
    `Created: ${new Date().toISOString()}`,
    `App: ${version} (Electron ${electron})`,
    `System: ${os.type()} ${os.release()} ${os.arch()}`,
    "",
    "Settings:",
    JSON.stringify(settings, null, 1),
    "",
    `Log (last ${LOG_LINES} lines):`,
    clean(tail(logFile, LOG_LINES)),
    "",
  ].join("\n");
}
