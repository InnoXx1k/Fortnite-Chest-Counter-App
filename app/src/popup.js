// Pop-up windows in the app's own look (updates, what's new, bug report) instead of the plain Windows dialog.
import { BrowserWindow, ipcMain } from "electron";

const W = 480;
let queue = Promise.resolve();

/**
 * Shows one pop-up and resolves with the index of the button the user clicked.
 * Closing the window or Esc counts as the last button. Pop-ups never overlap: the next waits for this one.
 * @param {{ parent?: import("electron").BaseWindow, preload: string, file: string, icon: string,
 *   data: { theme: object, title: string, text?: string, items?: string[], detail?: string, buttons: string[] } }} o
 */
export function popup(o) {
  const run = queue.then(() => open(o));
  queue = run.catch(() => {});
  return run;
}

function open({ parent, preload, file, icon, data }) {
  return new Promise((resolve) => {
    const win = new BrowserWindow({
      parent: parent?.isVisible() ? parent : undefined, modal: !!parent?.isVisible(),
      width: W, height: 200, useContentSize: true, frame: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      title: "Fortnite Chest Counter", icon, backgroundColor: data.theme.bg, show: false,
      webPreferences: { preload, contextIsolation: true, sandbox: true },
    });
    const cancel = data.buttons.length - 1;
    let answer = cancel;
    const onPick = (e, i) => {
      if (e.sender !== win.webContents) return;
      answer = Number.isInteger(i) && i >= 0 && i < data.buttons.length ? i : cancel;
      win.close();
    };
    ipcMain.on("pick", onPick);
    win.on("closed", () => { ipcMain.off("pick", onPick); resolve(answer); });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.once("did-finish-load", async () => {
      const h = await win.webContents.executeJavaScript("document.getElementById('box').offsetHeight").catch(() => 260);
      win.setContentSize(W, Math.min(640, Math.ceil(h)));
      if (parent?.isVisible()) {
        const p = parent.getBounds(), b = win.getBounds();
        win.setPosition(Math.round(p.x + (p.width - b.width) / 2), Math.round(p.y + (p.height - b.height) / 3));
      } else win.center();
      win.show();
    });
    win.loadFile(file, { hash: encodeURIComponent(JSON.stringify(data)) });
  });
}
