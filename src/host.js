/**
 * What the shared code needs from the program it runs in: a log and a place to keep the data.
 * The Stream Deck plugin points these at the Stream Deck SDK (global settings, plugin log),
 * the desktop app at a JSON file in its own folder. Nothing else in src/ knows which one it is.
 */
export const host = {
  log: {
    error: (...a) => console.error(...a),
    warn: (...a) => console.warn(...a),
  },
  /** Returns the saved data object ({} when there is none). */
  load: async () => ({}),
  /** Saves the whole data object. */
  save: async () => {},
};

export function setHost(h) {
  if (h.log) Object.assign(host.log, h.log);
  if (h.load) host.load = h.load;
  if (h.save) host.save = h.save;
}
