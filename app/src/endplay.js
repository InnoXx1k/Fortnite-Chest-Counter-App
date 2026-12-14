// End of play: Fortnite closed. What the evening summary shows (the games saved since Fortnite started).

/**
 * games / treasures: the store's lists; since: when Fortnite was first seen running (ms); now: ms.
 * Returns null when no game was saved since then, else { games, chests, best, minutes, treasures: { id: count } }.
 */
export function eveningSummary(games, treasures, since, now) {
  const mine = games.filter((g) => g.t >= since && g.t <= now);
  if (!mine.length) return null;
  const ids = new Set(mine.map((g) => g.t));
  const found = {};
  for (const x of treasures) if (ids.has(x.game)) found[x.id] = (found[x.id] || 0) + 1;
  return {
    games: mine.length,
    chests: mine.reduce((a, g) => a + g.n, 0),
    best: Math.max(...mine.map((g) => g.n)),
    minutes: Math.round((now - since) / 60000),
    treasures: found,
  };
}
