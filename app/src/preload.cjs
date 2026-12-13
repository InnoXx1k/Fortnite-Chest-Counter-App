// Bridge between the app's pages (side panel, settings, mini window, pop-ups) and the app. The panel can only send these few messages.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("cc", {
  ready: () => ipcRenderer.send("ready"),
  down: (id) => ipcRenderer.send("down", String(id)),
  up: (id) => ipcRenderer.send("up", String(id)),
  remove: (id) => ipcRenderer.send("remove", String(id)),
  setKeys: (list) => ipcRenderer.send("setKeys", list),
  command: (p) => ipcRenderer.send("command", p),
  app: (cmd, v) => ipcRenderer.send("app", String(cmd), v),
  miniSize: (w, h) => ipcRenderer.send("miniSize", Number(w), Number(h)),
  pick: (i) => ipcRenderer.send("pick", Number(i)),
  on: (ch, fn) => {
    if (!["keys", "image", "flash", "state", "mini", "miniFlash", "discordSaved", "discordTested"].includes(ch)) return;
    ipcRenderer.on(ch, (_e, ...a) => fn(...a));
  },
});
