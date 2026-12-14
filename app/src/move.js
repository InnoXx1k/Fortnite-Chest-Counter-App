// Move to a new PC (1.7.5): one file with all data, the settings and your own sounds.
// Secrets never go in: the Discord webhook, the Twitch sign-in and the friends' leaderboard sign-in.

export const MOVE_KIND = "chestcounter-move";
export const MOVE_EXT = "ccmove";

// app.json keys that move with you (window positions stay: the new screen is different)
const KEYS = ["keys", "compact", "mini", "notify", "backup", "updates", "profiles", "profile", "theme", "accent", "sideCollapsed", "miniShow", "miniOpacity", "miniClick",
  "saver", "quiet", "openWithGame", "endOfPlay", "streamMode", "welcomeDone", "designV2", "tagsMerged"];

/** The file's content. sounds: { id: { ext, b64 } } of your own sound files. */
export function buildMove(data, config, sounds, version, now = new Date()) {
  const { token, refresh, login, ...twitch } = data.twitch || {};
  const settings = Object.fromEntries(KEYS.filter((k) => config[k] !== undefined).map((k) => [k, config[k]]));
  return { app: MOVE_KIND, version, exported: now.toISOString(), data: { ...data, twitch }, settings, sounds: sounds || {} };
}

/** Checks a moved file. Returns { data, settings, sounds } or throws. */
export function readMove(text) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error("not json"); }
  if (!o || o.app !== MOVE_KIND || !o.data || typeof o.data !== "object" || !Number.isFinite(Number(o.data.total))) throw new Error("not a move file");
  const settings = Object.fromEntries(Object.entries(o.settings || {}).filter(([k]) => KEYS.includes(k)));
  const sounds = o.sounds && typeof o.sounds === "object" ? o.sounds : {};
  return { data: o.data, settings, sounds };
}
