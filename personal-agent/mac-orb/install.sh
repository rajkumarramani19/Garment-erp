#!/bin/bash
# Jia orb for Mac: a small turning orb on the desktop that opens Jia in Safari and starts at sign-in.
# Installs for this user only, without a password. To remove it: bash install.sh remove
set -euo pipefail

VERSION=45.8.3
DIR="$HOME/Library/Application Support/Jia Orb Program"
# Where Electron keeps the saved position.
DATA="$HOME/Library/Application Support/Jia Orb"
AGENT="$HOME/Library/LaunchAgents/com.jia.orb.plist"
SERVICE="gui/$(id -u)/com.jia.orb"

stop() { launchctl bootout "$SERVICE" 2>/dev/null || true; }

main() {
  if [ "$(uname -s)" != Darwin ]; then echo "This is only for a Mac."; exit 1; fi
  if [ "${1:-}" = remove ]; then
    stop
    rm -rf "$DIR" "$DATA" "$AGENT"
    echo "The Jia orb is removed."
    exit 0
  fi
  if [ "$(sw_vers -productVersion | cut -d. -f1)" -lt 12 ]; then echo "Jia needs macOS 12 or newer. Please update this Mac first."; exit 1; fi

  # The checksums are Electron's own, from SHASUMS256.txt of this release.
  case "$(uname -m)" in
    arm64) arch=arm64 sum=84f1ec67f762bcdefc201c230cbbf289259e9e095ff7327094f6a3c9776a9cb2 ;;
    x86_64) arch=x64 sum=f95e531c5e2c6ecc4f867b9b8f3e5d636115e4f4cd55b34acc74ff43e6119a5b ;;
    *) echo "This kind of Mac is not supported."; exit 1 ;;
  esac

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  echo "Downloading Jia's orb. This can take a few minutes."
  curl -fL --retry 3 --progress-bar -o "$tmp/e.zip" "https://github.com/electron/electron/releases/download/v$VERSION/electron-v$VERSION-darwin-$arch.zip"
  if [ "$(shasum -a 256 "$tmp/e.zip" | cut -d' ' -f1)" != "$sum" ]; then echo "The download was damaged. Nothing was installed. Please try again."; exit 1; fi
  ditto -xk "$tmp/e.zip" "$tmp/e"

  stop
  rm -rf "$DIR"
  mkdir -p "$DIR/app" "$HOME/Library/LaunchAgents"
  # Kept exactly as Electron signed it, so macOS trusts it.
  mv "$tmp/e/Electron.app" "$DIR/"
  write_app

  cat > "$AGENT" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.jia.orb</string>
  <key>ProgramArguments</key><array>
    <string>$DIR/Electron.app/Contents/MacOS/Electron</string>
    <string>$DIR/app</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
</dict></plist>
PLIST
  launchctl bootstrap "gui/$(id -u)" "$AGENT"
  echo "Done. Jia's orb is in the bottom right corner, and it will come every time you sign in."
}

write_app() {
  cat > "$DIR/app/package.json" <<'FILE'
{ "name": "jia-orb", "productName": "Jia Orb", "version": "1.0.0", "main": "main.js" }
FILE

  cat > "$DIR/app/main.js" <<'FILE'
const { app, BrowserWindow, Menu, ipcMain, screen } = require("electron");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const PAGE = "https://my-agent-jia.sunsai-creations.workers.dev/";
const SIZE = 128, EDGE = 12;
let win, grab = null;

const saved = () => path.join(app.getPath("userData"), "place.json");
const corner = () => {
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - SIZE - EDGE, y: a.y + a.height - SIZE - EDGE };
};
// Keeps the whole orb on a screen, also after a monitor is unplugged.
const fit = ({ x, y }) => {
  const a = screen.getDisplayNearestPoint({ x: Math.round(x + SIZE / 2), y: Math.round(y + SIZE / 2) }).workArea;
  return { x: Math.round(Math.min(Math.max(x, a.x), a.x + a.width - SIZE)), y: Math.round(Math.min(Math.max(y, a.y), a.y + a.height - SIZE)) };
};
const put = (p) => win.setBounds({ ...fit(p), width: SIZE, height: SIZE });
const remember = () => { const [x, y] = win.getPosition(); fs.writeFile(saved(), JSON.stringify({ x, y }), () => {}); };
const start = () => {
  try {
    const p = JSON.parse(fs.readFileSync(saved(), "utf8"));
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
  } catch {}
  return corner();
};
// Safari, because it can hear the owner speak.
const openJia = () => execFile("open", ["-a", "Safari", PAGE], (e) => e && console.error(e.message));

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  app.dock?.hide();
  win = new BrowserWindow({
    ...fit(start()), width: SIZE, height: SIZE, show: false, frame: false, transparent: true, hasShadow: false, resizable: false,
    maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, title: "Jia", acceptFirstMouse: true,
    ...(process.platform === "darwin" ? { type: "panel" } : {}),
    webPreferences: { preload: path.join(__dirname, "preload.js"), backgroundThrottling: true },
  });
  win.setAlwaysOnTop(true, "floating");
  win.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.once("ready-to-show", () => win.showInactive());
  win.loadFile("orb.html");
  screen.on("display-removed", () => put({ x: win.getPosition()[0], y: win.getPosition()[1] }));
  screen.on("display-metrics-changed", () => put({ x: win.getPosition()[0], y: win.getPosition()[1] }));

  ipcMain.on("open", openJia);
  ipcMain.on("grab", () => { const c = screen.getCursorScreenPoint(), [x, y] = win.getPosition(); grab = { dx: c.x - x, dy: c.y - y }; });
  ipcMain.on("move", () => { if (!grab) return; const c = screen.getCursorScreenPoint(); put({ x: c.x - grab.dx, y: c.y - grab.dy }); });
  ipcMain.on("drop", () => { if (grab) remember(); grab = null; });
  ipcMain.on("menu", () => Menu.buildFromTemplate([
    { label: "Open Jia", click: openJia },
    { label: "Move to the corner", click: () => { put(corner()); remember(); } },
    { type: "separator" },
    { label: "Hide until next sign-in", click: () => app.quit() },
  ]).popup({ window: win }));
});
app.on("window-all-closed", () => app.quit());
FILE

  cat > "$DIR/app/preload.js" <<'FILE'
const { contextBridge, ipcRenderer } = require("electron");
const send = (name) => () => ipcRenderer.send(name);
contextBridge.exposeInMainWorld("orb", { open: send("open"), grab: send("grab"), move: send("move"), drop: send("drop"), menu: send("menu") });
FILE

  cat > "$DIR/app/orb.html" <<'FILE'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Jia</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}button{display:block;width:128px;height:128px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;outline:none}canvas{width:128px;height:128px;display:block;transition:scale .25s}button:hover canvas{scale:1.06}</style></head>
<body><button aria-label="Open Jia" title="Open Jia"><canvas width="256" height="256"></canvas></button>
<script>{
const TAU=Math.PI*2,R=Math.random,b=document.querySelector('button'),c=document.querySelector('canvas'),g=c.getContext('2d');g.scale(2,2);
const F=Array.from({length:420},(_,i)=>{const u=i/420,z=u<.5?0:u<.7?1:u<.86?2:3;return{z,r:z===0?1.18+(R()+R()+R()-1.5)*.17:z===1?.66+(R()-.5)*.14:z===2?R()**1.6*.36:.3+R()*.95,a:R()*TAU,l:.04+R()*R()*.3,v:(z===2?.9:z===1?-.35:.16)*(.6+R()*.8),w:.5+R()*1.1,q:R(),c:R()}});
const draw=t=>{const U=42,x=64,sq=Math.cos(Math.sin(t*.5)*.75);g.clearRect(0,0,128,128);g.globalCompositeOperation='source-over';
let q=g.createRadialGradient(x,x,0,x,x,62);q.addColorStop(0,'rgba(20,6,2,.85)');q.addColorStop(.7,'rgba(20,6,2,.55)');q.addColorStop(1,'rgba(20,6,2,0)');g.fillStyle=q;g.fillRect(0,0,128,128);g.globalCompositeOperation='lighter';
q=g.createRadialGradient(x,x,0,x,x,60);q.addColorStop(0,'rgba(255,200,100,.75)');q.addColorStop(.25,'rgba(255,120,20,.35)');q.addColorStop(1,'rgba(255,80,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
for(const f of F){const al=Math.max(.15,.55+.45*Math.sin(t*(2+f.q*5)+f.q*40)),a=f.a+t*f.v,r=f.r*U;g.strokeStyle=f.z===2||f.c>.86?`rgba(255,232,150,${al})`:f.c>.4?`rgba(255,160,40,${al})`:`rgba(235,85,10,${al})`;g.lineWidth=f.w;g.beginPath();g.ellipse(x,x,r*sq+.1,r*(f.z===2?.55+f.q*.45:1),f.z===2?f.q*3+t*.5:0,a,a+(f.z===2?.5+f.l*6:f.l));g.stroke()}
q=g.createRadialGradient(x,x,0,x,x,15);q.addColorStop(0,'#fff');q.addColorStop(.3,'#ffc670');q.addColorStop(1,'rgba(255,140,30,0)');g.fillStyle=q;g.fillRect(40,40,48,48)};
let last=0;const loop=m=>{requestAnimationFrame(loop);if(m-last<32)return;last=m;draw(m/1000)};
if(matchMedia('(prefers-reduced-motion:reduce)').matches)draw(1);else requestAnimationFrame(loop);
// A short press opens Jia, a pull moves the orb.
let at=null,moved=false;
b.onpointerdown=e=>{if(e.button)return;at=[e.screenX,e.screenY];moved=false;b.setPointerCapture(e.pointerId);orb.grab()};
b.onpointermove=e=>{if(!at)return;if(!moved&&Math.hypot(e.screenX-at[0],e.screenY-at[1])<5)return;moved=true;orb.move()};
b.onpointerup=b.onpointercancel=()=>{if(at)orb.drop();at=null};
b.onclick=()=>{if(!moved)orb.open()};
b.oncontextmenu=e=>{e.preventDefault();orb.menu()};
}</script></body></html>
FILE
}

main "$@"
