/**
 * Games from a CSV file: our own export (date;chests;length (min);treasures) or any sheet with a date
 * column and a chests column, separated by ";" or ",". A header row is optional. Dates: 2026-12-14 [18:30],
 * 14. 12. 2026 [18:30], 14.12.2026, 12/14/2026. Lines that can't be read are counted, not guessed.
 * Returns { games: [{ t, n, d? }], bad }.
 */
export function parseGamesCsv(text) {
  const lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return { games: [], bad: 0 };
  const sep = lines[0].includes(";") ? ";" : ",";
  const games = [];
  let bad = 0;
  lines.forEach((line, i) => {
    const cells = splitLine(line, sep);
    const t = parseDate(cells[0]);
    const n = Number(String(cells[1] ?? "").trim());
    if (!t || !Number.isInteger(n) || n < 1) {
      if (i > 0) bad++; // the first line can be a header
      return;
    }
    const g = { t, n };
    const min = Number(String(cells[2] ?? "").trim().replace(",", "."));
    if (min > 0 && min < 1440) g.d = Math.round(min * 60000);
    games.push(g);
  });
  return { games, bad };
}

function splitLine(line, sep) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

/** Local time in ms, or 0. A date without a time counts as 12:00. */
export function parseDate(s) {
  const v = String(s || "").trim();
  let y, mo, d, h = 12, mi = 0, m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/))) [, y, mo, d, h = 12, mi = 0] = m;
  else if ((m = v.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/))) [, d, mo, y, h = 12, mi = 0] = m;
  else if ((m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/))) [, mo, d, y, h = 12, mi = 0] = m;
  else return 0;
  const dt = new Date(+y, +mo - 1, +d, +h, +mi);
  if (dt.getMonth() !== +mo - 1 || dt.getDate() !== +d || +h > 23 || +mi > 59) return 0;
  return dt.getTime();
}
