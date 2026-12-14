// Small pure helpers for 1.7.5 comfort features: quiet hours, games saved by mistake, hotkey checks.

const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Quiet hours from settings: { on, from: "HH:MM", to: "HH:MM" }. */
export function cleanQuiet(q) {
  const o = q && typeof q === "object" ? q : {};
  return { on: !!o.on, from: HM.test(o.from) ? o.from : "22:00", to: HM.test(o.to) ? o.to : "08:00" };
}

/** True while sounds should stay silent. A range like 22:00–08:00 goes over midnight. */
export function inQuiet(q, d = new Date()) {
  const c = cleanQuiet(q);
  if (!c.on || c.from === c.to) return false;
  const m = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const now = d.getHours() * 60 + d.getMinutes(), a = m(c.from), b = m(c.to);
  return a < b ? now >= a && now < b : now >= a || now < b;
}

/**
 * Games that look saved by mistake: at most 2 chests and under a minute long (a game is never 0 chests,
 * saving needs at least 1). Returns their t (save time) values, newest first.
 */
export function accidentalGames(games) {
  return (games || []).filter((g) => g.n <= 2 && g.d > 0 && g.d < 60000).map((g) => g.t).sort((a, b) => b - a);
}

// keys Fortnite uses by default; a counter hotkey on one of them without Ctrl/Alt fires while playing
const GAME_KEYS = new Set(["W", "A", "S", "D", "E", "Q", "R", "F", "G", "C", "X", "Z", "B", "V", "M", "T", "I", "L", "Y", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "SPACE", "SHIFT", "CTRL", "CONTROL", "TAB", "ESC", "ESCAPE", "ENTER", "CAPSLOCK", "CAPS LOCK", "MOUSE1", "MOUSE2"]);

/** Problems with the counter hotkeys: "same" (plus = minus) and the keys that clash with Fortnite. */
export function hotkeyIssues(hk) {
  const out = [];
  const sig = (k) => (k ? [k.vk, !!k.ctrl, !!k.alt, !!k.shift].join(":") : "");
  if (hk?.plus && hk?.minus && sig(hk.plus) === sig(hk.minus)) out.push({ kind: "same" });
  for (const which of ["plus", "minus"]) {
    const k = hk?.[which];
    if (!k || k.ctrl || k.alt) continue;
    const label = String(k.label || "").split("+").pop().trim().toUpperCase();
    if (GAME_KEYS.has(label)) out.push({ kind: "game", which, key: label });
  }
  return out;
}
