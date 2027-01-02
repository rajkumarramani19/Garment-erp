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

  # An update keeps the Electron that is already here, if it is this version and still whole.
  if [ "$(defaults read "$DIR/Electron.app/Contents/Info" CFBundleVersion 2>/dev/null)" = "$VERSION" ] && codesign --verify --deep "$DIR/Electron.app" 2>/dev/null; then
    echo "Updating Jia's orb."
    stop
  else
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    echo "Downloading Jia's orb. This can take a few minutes."
    curl -fL --retry 3 --progress-bar -o "$tmp/e.zip" "https://github.com/electron/electron/releases/download/v$VERSION/electron-v$VERSION-darwin-$arch.zip"
    if [ "$(shasum -a 256 "$tmp/e.zip" | cut -d' ' -f1)" != "$sum" ]; then echo "The download was damaged. Nothing was installed. Please try again."; exit 1; fi
    ditto -xk "$tmp/e.zip" "$tmp/e"
    stop
    rm -rf "$DIR"
    mkdir -p "$DIR"
    # Kept exactly as Electron signed it, so macOS trusts it.
    mv "$tmp/e/Electron.app" "$DIR/"
  fi
  mkdir -p "$DIR/app" "$HOME/Library/LaunchAgents"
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
  # After a stop, macOS can need a moment before it lets the orb start again.
  for i in 1 2 3 4 5 6; do
    if launchctl bootstrap "gui/$(id -u)" "$AGENT" 2>/dev/null; then break; fi
    if [ "$i" = 6 ]; then echo "The orb is installed but did not start. Please sign out of the Mac and sign in again."; exit 1; fi
    sleep 1
  done
  echo "Done. Jia's orb is in the bottom right corner, and it will come every time you sign in."
}

write_app() {
  cat > "$DIR/app/package.json" <<'FILE'
{ "name": "jia-orb", "productName": "Jia Orb", "version": "1.1.0", "main": "main.js" }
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
const TAU=Math.PI*2,b=document.querySelector('button'),c=document.querySelector('canvas'),g=c.getContext('2d');g.scale(2,2);
// The same glass orb as on Jia's first screen. Its petals open while the mouse is on it.
const PET=[['#2f7bff',0],['#27d8ff',1.6],['#1f5cff',3.1],['#2fe6b0',4.5]];let sp=.5,wd=.5,turn=0,was=0;
const glass=t=>{const R=43,dt=Math.min(.1,Math.max(0,t-was)),go=Math.min(1,dt*5),on=b.matches(':hover'),beat=on?.04*Math.sin(t*5):.03*Math.sin(t*1.4);was=t;sp+=((on?.95:.5)-sp)*go;wd+=((on?.62:.5)-wd)*go;turn+=dt*.35;
g.clearRect(0,0,128,128);g.save();g.translate(64,64);let q=g.createRadialGradient(0,0,R*.9,0,0,R*1.35);q.addColorStop(0,'rgba(40,150,255,.5)');q.addColorStop(1,'rgba(30,200,190,0)');g.fillStyle=q;g.beginPath();g.arc(0,0,R*1.35,0,TAU);g.fill();
for(const[r,a,l,w]of[[1.42,-.55,'70,150,255',1.5],[1.34,-.42,'70,235,200',.9]]){g.lineWidth=w;g.strokeStyle=`rgba(${l},.8)`;g.beginPath();g.ellipse(0,0,R*r,R*(.3+.05*Math.sin(t*.4+r*9)),a,0,TAU);g.stroke();const u=t*.5+r*20,X=Math.cos(u)*R*r,Y=Math.sin(u)*R*.3;g.fillStyle='#fff';g.beginPath();g.arc(X*Math.cos(a)-Y*Math.sin(a),X*Math.sin(a)+Y*Math.cos(a),w*.6+.7,0,TAU);g.fill()}
g.save();g.beginPath();g.arc(0,0,R,0,TAU);g.clip();g.fillStyle='#03173a';g.fillRect(-R,-R,2*R,2*R);g.globalCompositeOperation='lighter';
PET.forEach(([k,a],i)=>{const l=R*(sp+beat*(i%2?1:-1)+.05*Math.sin(t*1.1+i*2)),w=R*wd;g.save();g.rotate(a+turn+.15*Math.sin(t*.7+i));const h=g.createLinearGradient(0,0,l,0);h.addColorStop(0,'#ffffffee');h.addColorStop(.35,k+'cc');h.addColorStop(1,k+'11');g.fillStyle=h;g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.3,-w,l*1.05,-w*.8,l,0);g.bezierCurveTo(l*.8,w*.6,l*.35,w*.4,0,0);g.fill();g.restore()});g.restore();
q=g.createRadialGradient(0,0,R*.72,0,0,R);q.addColorStop(0,'rgba(70,200,255,0)');q.addColorStop(1,'rgba(70,200,255,.45)');g.fillStyle=q;g.beginPath();g.arc(0,0,R,0,TAU);g.fill();g.strokeStyle='#c4f3ff';g.lineWidth=1.2;g.stroke();
g.translate(-R*.38,-R*.55);g.rotate(-.6);g.scale(1,.4);q=g.createRadialGradient(0,0,0,0,0,R*.4);q.addColorStop(0,'rgba(255,255,255,.8)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.arc(0,0,R*.4,0,TAU);g.fill();g.restore()};
let last=0;const loop=m=>{requestAnimationFrame(loop);if(m-last<32)return;last=m;glass(m/1000)};
if(matchMedia('(prefers-reduced-motion:reduce)').matches)glass(1);else requestAnimationFrame(loop);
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
