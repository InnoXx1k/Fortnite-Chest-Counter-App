// Fortnite seasons (start day + name). Built into the app, and refreshed from seasons.json in the app's
// GitHub repository (1.7.5), so a new season shows up without an app update. The player's own seasons win.

export const SEASONS_URL = "https://raw.githubusercontent.com/InnoXx1k/Fortnite-Chest-Counter-App/main/seasons.json";

export const BUILTIN_SEASONS = [{"start": "2023-12-03", "name": "C5 S1 · Underground"}, {"start": "2024-03-08", "name": "C5 S2 · Myths & Mortals"}, {"start": "2024-05-24", "name": "C5 S3 · Wrecked"}, {"start": "2024-08-16", "name": "C5 S4 · Absolute Doom"}, {"start": "2024-11-02", "name": "C5 S5 · Remix"}, {"start": "2024-12-01", "name": "C6 S1 · Hunters"}, {"start": "2025-02-21", "name": "C6 S2 · Lawless"}, {"start": "2025-05-02", "name": "C6 Mini 1 · Galactic Battle"}, {"start": "2025-06-07", "name": "C6 S3 · Super"}, {"start": "2025-08-08", "name": "C6 S4 · Shock 'N Awesome"}, {"start": "2025-11-01", "name": "C6 Mini 2"}, {"start": "2025-11-29", "name": "C7 S1 · Pacific Break"}, {"start": "2026-03-19", "name": "C7 S2 · Showdown"}, {"start": "2026-06-06", "name": "C7 S3 · Runners"}, {"start": "2026-08-20", "name": "C7 S4 · Override"}, {"start": "2026-11-01", "name": "C7 Mini 1 · Treasure Hunters"}, {"start": "2026-12-05", "name": "Infinite S1"}];

let feed = [];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A season list from the feed: [{ start: "YYYY-MM-DD", name }], max 200, bad rows dropped. */
export function cleanSeasonFeed(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((x) => x && DAY.test(x.start) && typeof x.name === "string" && x.name.trim()).slice(0, 200).map((x) => ({ start: x.start, name: x.name.trim().slice(0, 40) }));
}

export function setSeasonFeed(list) {
  feed = cleanSeasonFeed(list);
}

/** Built-in seasons with the feed on top (same start day: the feed's name), sorted by start. */
export function allSeasons() {
  const m = new Map(BUILTIN_SEASONS.map((x) => [x.start, x.name]));
  for (const x of feed) m.set(x.start, x.name);
  return [...m].map(([start, name]) => ({ start, name })).sort((a, b) => a.start.localeCompare(b.start));
}

/** Start day of the season that day (YYYY-MM-DD) falls in, own seasons included; "" before the first. */
export function seasonStartOf(day, own = []) {
  let r = "";
  for (const x of [...allSeasons(), ...(own || [])]) if (x.start <= day && x.start > r) r = x.start;
  return r;
}

/** Downloads the feed. Resolves with the clean list, or null when offline / broken. */
export async function fetchSeasonFeed(fetchFn = globalThis.fetch) {
  try {
    const r = await fetchFn(SEASONS_URL, { headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const list = cleanSeasonFeed(await r.json());
    return list.length ? list : null;
  } catch {
    return null;
  }
}
