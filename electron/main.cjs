// TerraLens desktop (Electron). Spawns the built Next.js server as a Node
// child process, waits for readiness, then opens it in a native window.
// Packaged installers: NSIS (Windows), DMG (macOS), AppImage (Linux).
const { app, BrowserWindow, Menu, shell } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const http = require("http");

const PORT = 32123;
const URL_BASE = `http://localhost:${PORT}`;
const SMOKE = process.env.TERRALENS_SMOKE === "1";
let serverProc = null;
let mainWindow = null;

function startServer() {
  const appDir = app.isPackaged ? path.dirname(process.execPath) : path.join(__dirname, "..");
  const nextBin = path.join(appDir, "node_modules", "next", "dist", "bin", "next");
  serverProc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    cwd: appDir,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", PORT: String(PORT) },
    stdio: "ignore",
  });
}

function waitForServer(retries = 90) {
  return new Promise((resolve, reject) => {
    const ping = (n) => {
      http
        .get(`${URL_BASE}/api/health`, (res) => resolve(res.statusCode))
        .on("error", () => {
          if (n <= 0) return reject(new Error("embedded server did not start"));
          setTimeout(() => ping(n - 1), 500);
        });
    };
    ping(retries);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 940,
    minHeight: 600,
    title: "TerraLens",
    backgroundColor: "#05070d",
    icon: path.join(__dirname, "..", "resources", "icon.png"),
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "TerraLens",
        submenu: [
          { role: "about" },
          { type: "separator" },
          { role: "reload" },
          { role: "toggleDevTools" },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      {
        label: "Help",
        submenu: [
          { label: "Methodology", click: () => shell.openExternal(`${URL_BASE}/methodology`) },
          { label: "About TerraLens", click: () => mainWindow.loadURL(`${URL_BASE}/about`) },
        ],
      },
    ])
  );
  mainWindow.loadURL(URL_BASE);
  mainWindow.on("closed", () => (mainWindow = null));
}

app.whenReady().then(async () => {
  startServer();
  await waitForServer();
  createWindow();

  if (SMOKE) {
    setTimeout(async () => {
      try {
        const result = await mainWindow.webContents.executeJavaScript(
          `fetch('/api/queries', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({question:'smoke test query', place:'Abilene, Texas'})}).then(r=>r.status+' '+r.statusText).catch(e=>'ERR '+e.message)`,
          true
        );
        const shot = await mainWindow.webContents.capturePage();
        fs.writeFileSync(process.env.TERRALENS_SMOKE_OUT || "/tmp/electron-smoke.png", shot.toPNG());
        fs.writeFileSync("/tmp/electron-smoke.txt", String(result));
      } catch (e) {
        fs.writeFileSync("/tmp/electron-smoke.txt", "SMOKE_ERR " + String(e));
      }
      app.quit();
    }, 9000);
  }
});

app.on("before-quit", () => serverProc && serverProc.kill());
app.on("window-all-closed", () => app.quit());
