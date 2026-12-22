import type { DesktopConfig, ReminderItem, RoutineItem } from '../types.ts';
import { CHARACTERS, CHARACTER_MAP } from '../data/characters.ts';

export interface BundleFile {
  path: string;
  label: string;
  language: 'json' | 'js' | 'bash' | 'bat' | 'ini' | 'md' | 'html';
  content: string;
}

export function generateDesktopBundleFiles(
  config: DesktopConfig,
  routines: RoutineItem[],
  reminders: ReminderItem[],
): BundleFile[] {
  const safeName = config.botName.trim() || 'Kino';
  const slug = safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kino';
  const activeChar = CHARACTER_MAP[config.characterId] ?? CHARACTER_MAP.kino;

  const packageJson = JSON.stringify(
    {
      name: `${slug}-desktop-buddy`,
      version: '1.1.0',
      description: `${safeName} — customizable 3D desktop chat buddy app for Windows & Linux`,
      main: 'electron/main.js',
      scripts: {
        start: 'electron .',
        daemon: 'node bot-daemon.mjs',
        'build:win': 'electron-builder --win nsis portable',
        'build:linux': 'electron-builder --linux AppImage deb',
      },
      build: {
        appId: `com.desktop.${slug}`,
        productName: safeName,
        files: ['electron/**/*', 'renderer/**/*', 'bot-daemon.mjs', 'config.json', 'package.json'],
        win: { target: ['nsis', 'portable'] },
        linux: { target: ['AppImage', 'deb'], category: 'Utility' },
      },
      dependencies: {
        '@google/genai': '^2.4.0',
        dotenv: '^17.2.3',
        express: '^4.21.2',
        three: '^0.175.0',
      },
      devDependencies: {
        electron: '^35.0.0',
        'electron-builder': '^25.1.8',
      },
    },
    null,
    2,
  );

  const configJson = JSON.stringify(
    {
      botName: safeName,
      characterId: activeChar.id,
      targetOs: config.targetOs,
      finish: config.finish,
      customAccent: config.customAccent || '',
      personality: config.personality || 'Warm, witty, concise, and genuinely helpful desktop companion.',
      roamBehavior: config.roamBehavior,
      windowScale: config.windowScale,
      alwaysOnTop: config.alwaysOnTop,
      launchAtStartup: config.launchAtStartup,
      globalHotkey: config.globalHotkey,
      soundEnabled: config.soundEnabled,
      customCommands: config.customCommands || [],
      messaging: {
        emailPolicy: config.emailPolicy,
        whatsappPolicy: config.whatsappPolicy,
        defaultTone: config.defaultTone,
        whatsappWebhookPort: 3847,
      },
      routines,
      reminders,
    },
    null,
    2,
  );

  const electronMain = `const { app, BrowserWindow, globalShortcut, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const configPath = path.join(__dirname, '..', 'config.json');
let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const CHARACTERS = ${JSON.stringify(
    CHARACTERS.map((c) => ({
      id: c.id,
      name: c.name,
      style: c.style,
      group: c.group,
      primaryColor: c.primaryColor,
      secondaryColor: c.secondaryColor,
      accent: c.accent,
    })),
  )};

let buddyWin = null;
let settingsWin = null;
let tray = null;
let roamTimer = null;
let waypointTimer = null;
let isRoamActive = config.roamBehavior !== 'corner';
let roamBehavior = config.roamBehavior || 'patrol';

function saveConfigToDisk(nextConfig) {
  config = { ...config, ...nextConfig };
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
  if (buddyWin && !buddyWin.isDestroyed()) {
    buddyWin.setAlwaysOnTop(Boolean(config.alwaysOnTop));
    const size = Math.max(180, Math.min(360, Number(config.windowScale) || 240));
    buddyWin.setSize(size, size + 68);
    buddyWin.webContents.send('buddy:config-updated', config);
  }
  roamBehavior = config.roamBehavior || 'patrol';
  isRoamActive = roamBehavior !== 'corner';
  rebuildTrayMenu();
}

function sendBuddyCommand(cmd) {
  if (!buddyWin || buddyWin.isDestroyed()) return;
  if (cmd === 'roam_patrol') {
    roamBehavior = 'patrol';
    isRoamActive = true;
    buddyWin.webContents.send('buddy:command', { type: 'roam_patrol' });
  } else if (cmd === 'roam_follow') {
    roamBehavior = 'follow';
    isRoamActive = true;
    buddyWin.webContents.send('buddy:command', { type: 'roam_follow' });
  } else if (cmd === 'roam_corner') {
    roamBehavior = 'corner';
    isRoamActive = false;
    buddyWin.webContents.send('buddy:command', { type: 'roam_corner' });
  } else {
    buddyWin.webContents.send('buddy:command', { type: cmd });
  }
}

function createTrayIcon() {
  // Crisp 16x16 PNG data URL so tray icon renders cleanly on Windows & Linux
  const svg = \`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="8" fill="#1e293b"/><circle cx="11" cy="15" r="3.5" fill="#38bdf8"/><circle cx="21" cy="15" r="3.5" fill="#38bdf8"/><rect x="11" y="22" width="10" height="2.5" rx="1.2" fill="#e2e8f0"/></svg>\`;
  return nativeImage.createFromDataURL('data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'));
}

function openSettingsWindow() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 920,
    height: 680,
    minWidth: 720,
    minHeight: 540,
    title: \`\${config.botName || 'Kino'} — Customize\`,
    backgroundColor: '#f4f6f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  settingsWin.loadFile(path.join(__dirname, '..', 'renderer', 'settings.html'));
}

function createBuddyWindow() {
  const display = screen.getPrimaryDisplay().workArea;
  const size = Math.max(180, Math.min(360, Number(config.windowScale) || 240));

  buddyWin = new BrowserWindow({
    width: size,
    height: size + 68,
    x: display.x + display.width - size - 32,
    y: display.y + display.height - size - 96,
    frame: false,
    transparent: true,
    alwaysOnTop: Boolean(config.alwaysOnTop),
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  buddyWin.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  startRoamingLoop(display);
}

function startRoamingLoop(display) {
  let targetX = display.x + display.width - 300;
  let targetY = display.y + display.height - 340;

  const pickWaypoint = () => {
    if (!buddyWin || buddyWin.isDestroyed()) return;
    const [w, h] = buddyWin.getSize();
    const pad = 28;
    if (roamBehavior === 'patrol') {
      targetX = display.x + pad + Math.random() * Math.max(40, display.width - w - pad * 2);
      targetY = display.y + pad + Math.random() * Math.max(40, display.height - h - pad * 2);
    } else if (roamBehavior === 'corner') {
      targetX = display.x + display.width - w - pad;
      targetY = display.y + display.height - h - pad;
    }
  };

  waypointTimer = setInterval(pickWaypoint, 7000);

  roamTimer = setInterval(() => {
    if (!buddyWin || buddyWin.isDestroyed()) return;
    const [w, h] = buddyWin.getSize();
    if (roamBehavior === 'follow') {
      const pt = screen.getCursorScreenPoint();
      targetX = Math.max(display.x, Math.min(display.x + display.width - w, pt.x + 28));
      targetY = Math.max(display.y, Math.min(display.y + display.height - h, pt.y - Math.round(h * 0.45)));
    }
    if (!isRoamActive && roamBehavior !== 'corner') return;
    const [cx, cy] = buddyWin.getPosition();
    const speed = roamBehavior === 'follow' ? 0.085 : 0.032;
    const nx = cx + (targetX - cx) * speed;
    const ny = cy + (targetY - cy) * speed;
    if (Math.abs(nx - cx) > 0.5 || Math.abs(ny - cy) > 0.5) {
      buddyWin.setPosition(Math.round(nx), Math.round(ny));
    }
  }, 33);
}

function buildContextMenu() {
  const customItems = (config.customCommands || [])
    .filter((c) => c.enabled)
    .map((c) => ({ label: c.label, click: () => sendBuddyCommand(c.action) }));

  return Menu.buildFromTemplate([
    { label: 'Customize Buddy App...', click: openSettingsWindow },
    { type: 'separator' },
    {
      label: 'Actions & Moods',
      submenu: [
        { label: 'Wave & Greet', click: () => sendBuddyCommand('wave') },
        { label: 'Happy Bounce', click: () => sendBuddyCommand('happy') },
        { label: 'Celebrate Spin', click: () => sendBuddyCommand('celebrate') },
        { label: 'Thinking Pose', click: () => sendBuddyCommand('thinking') },
        { label: 'Alert Chime', click: () => sendBuddyCommand('alert') },
        { label: 'Rest / Nap Mode', click: () => sendBuddyCommand('sleepy') },
      ],
    },
    {
      label: 'Roaming Mode',
      submenu: [
        { label: 'Patrol Screen', click: () => sendBuddyCommand('roam_patrol') },
        { label: 'Follow Mouse Cursor', click: () => sendBuddyCommand('roam_follow') },
        { label: 'Park in Corner', click: () => sendBuddyCommand('roam_corner') },
      ],
    },
    {
      label: 'Switch Character',
      submenu: CHARACTERS.map((c) => ({
        label: \`\${c.name} (\${c.style})\`,
        type: 'radio',
        checked: config.characterId === c.id,
        click: () => saveConfigToDisk({ characterId: c.id, botName: c.name }),
      })),
    },
    ...(customItems.length ? [{ type: 'separator' }, { label: 'Custom Commands', submenu: customItems }] : []),
    { type: 'separator' },
    {
      label: \`Show / Hide \${config.botName || 'Kino'}\`,
      click: () => {
        if (!buddyWin) return;
        buddyWin.isVisible() ? buddyWin.hide() : buddyWin.show();
      },
    },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

function rebuildTrayMenu() {
  if (!tray) return;
  tray.setToolTip(config.botName || 'Kino');
  tray.setContextMenu(buildContextMenu());
}

ipcMain.handle('buddy:get-config', () => ({ config, characters: CHARACTERS }));
ipcMain.handle('buddy:save-config', (_e, nextConfig) => {
  saveConfigToDisk(nextConfig);
  return config;
});
ipcMain.on('buddy:open-settings', openSettingsWindow);
ipcMain.on('buddy:open-menu', () => {
  if (buddyWin) buildContextMenu().popup({ window: buddyWin });
});
ipcMain.on('buddy:command', (_e, cmd) => sendBuddyCommand(cmd));
ipcMain.on('buddy:move-by', (_e, delta) => {
  if (!buddyWin || buddyWin.isDestroyed()) return;
  const [x, y] = buddyWin.getPosition();
  buddyWin.setPosition(Math.round(x + delta.dx), Math.round(y + delta.dy));
});

app.whenReady().then(() => {
  if (config.launchAtStartup) {
    app.setLoginItemSettings({ openAtLogin: true });
  }
  createBuddyWindow();

  const hotkey = (config.globalHotkey || 'CommandOrControl+Shift+K').replace('Ctrl', 'CommandOrControl');
  try {
    globalShortcut.register(hotkey, () => {
      if (!buddyWin) return;
      buddyWin.isVisible() ? buddyWin.hide() : buddyWin.show();
    });
  } catch (err) {
    console.warn('Could not register hotkey:', err.message);
  }

  tray = new Tray(createTrayIcon());
  tray.on('double-click', openSettingsWindow);
  rebuildTrayMenu();
});

app.on('will-quit', () => {
  if (roamTimer) clearInterval(roamTimer);
  if (waypointTimer) clearInterval(waypointTimer);
  globalShortcut.unregisterAll();
});
`;

  const preloadJs = `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kinoDesktop', {
  getConfig: () => ipcRenderer.invoke('buddy:get-config'),
  saveConfig: (next) => ipcRenderer.invoke('buddy:save-config', next),
  openSettings: () => ipcRenderer.send('buddy:open-settings'),
  openMenu: () => ipcRenderer.send('buddy:open-menu'),
  sendCommand: (cmd) => ipcRenderer.send('buddy:command', cmd),
  moveBy: (dx, dy) => ipcRenderer.send('buddy:move-by', { dx, dy }),
  onConfigUpdated: (cb) => ipcRenderer.on('buddy:config-updated', (_e, cfg) => cb(cfg)),
  onCommand: (cb) => ipcRenderer.on('buddy:command', (_e, cmd) => cb(cmd)),
});
`;

  const rendererHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${safeName}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%;
      background: transparent; overflow: hidden;
      font-family: system-ui, -apple-system, sans-serif;
      user-select: none;
    }
    #stage { width: 100%; height: calc(100% - 50px); cursor: grab; }
    #stage:active { cursor: grabbing; }
    #bar {
      height: 44px; margin: 0 8px 6px; padding: 0 10px;
      border-radius: 12px; background: rgba(15, 23, 42, 0.9);
      color: #f8fafc; display: flex; align-items: center;
      justify-content: space-between; gap: 6px; font-size: 12px;
      box-shadow: 0 8px 20px rgba(15,23,42,0.28);
    }
    #name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .actions { display: flex; align-items: center; gap: 4px; }
    button {
      background: rgba(255,255,255,0.14); color: #fff; border: 0;
      border-radius: 7px; padding: 5px 8px; cursor: pointer; font-size: 11px;
    }
    button:hover { background: rgba(255,255,255,0.24); }
  </style>
</head>
<body>
  <div id="stage" title="Drag to move · Right-click for all commands"></div>
  <div id="bar">
    <span id="name">${safeName}</span>
    <div class="actions">
      <button id="menuBtn" title="Commands & Actions">Menu</button>
      <button id="settingsBtn" title="Open Customizer App">Customize</button>
    </div>
  </div>
  <script type="module">
    import * as THREE from '../node_modules/three/build/three.module.js';

    const CHAR_LIST = ${JSON.stringify(
      CHARACTERS.map((c) => ({
        id: c.id,
        name: c.name,
        primaryColor: c.primaryColor,
        secondaryColor: c.secondaryColor,
        accent: c.accent,
      })),
    )};

    let currentConfig = null;
    let currentMood = 'idle';
    let spinBoost = 0;

    const stage = document.getElementById('stage');
    const nameEl = document.getElementById('name');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, stage.clientWidth / stage.clientHeight, 0.1, 50);
    camera.position.set(0, 0.3, 4.9);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    stage.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.5));
    const key = new THREE.DirectionalLight(0xfff5e4, 2.2);
    key.position.set(3, 5, 4);
    scene.add(key);

    let botGroup = new THREE.Group();
    scene.add(botGroup);

    function buildMiniCharacter(charId, customAccent) {
      scene.remove(botGroup);
      botGroup = new THREE.Group();
      const spec = CHAR_LIST.find((c) => c.id === charId) || CHAR_LIST[0];
      const accentHex = customAccent || spec.accent;
      const bodyMat = new THREE.MeshStandardMaterial({ color: spec.primaryColor, roughness: 0.36, metalness: 0.12 });
      const trimMat = new THREE.MeshStandardMaterial({ color: spec.secondaryColor, roughness: 0.4, metalness: 0.28 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.3 });
      const glowMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.9 });

      const head = charId === 'sunny' || charId === 'aero' || charId === 'orbit' || charId === 'talu'
        ? new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 22), bodyMat)
        : new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.8), bodyMat);
      head.position.y = 0.55;
      botGroup.add(head);

      // Character-specific silhouettes
      if (charId === 'neko') {
        const earL = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), bodyMat);
        earL.position.set(-0.4, 1.12, 0); earL.rotation.z = 0.2;
        const earR = earL.clone(); earR.position.x = 0.4; earR.rotation.z = -0.2;
        botGroup.add(earL, earR);
      } else if (charId === 'sora') {
        const vL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.04), glowMat);
        vL.position.set(-0.3, 1.05, 0.4); vL.rotation.z = -0.35;
        const vR = vL.clone(); vR.position.x = 0.3; vR.rotation.z = 0.35;
        botGroup.add(vL, vR);
      } else if (charId === 'kuro') {
        const hat = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.42, 24), trimMat);
        hat.position.set(0, 1.18, 0);
        botGroup.add(hat);
      } else if (charId === 'clank7') {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), trimMat);
        stem.position.set(0, 1.16, 0);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 14), glowMat);
        ball.position.set(0, 1.38, 0);
        botGroup.add(stem, ball);
      } else if (charId === 'spark') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 8), bodyMat);
          sp.position.set(Math.cos(a) * 0.42, 0.9, Math.sin(a) * 0.42);
          sp.rotation.z = -Math.cos(a) * 0.6;
          botGroup.add(sp);
        }
      } else if (charId === 'talu') {
        const eL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 10), bodyMat);
        eL.position.set(-0.62, 0.65, 0); eL.rotation.z = 1.15;
        const eR = eL.clone(); eR.position.x = 0.62; eR.rotation.z = -1.15;
        botGroup.add(eL, eR);
      } else if (charId === 'orbit') {
        const pony = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), trimMat);
        pony.position.set(0, 0.85, -0.58);
        botGroup.add(pony);
      }

      // Visor / Eyes
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.4, 0.08), darkMat);
      visor.position.set(0, 0.56, 0.42);
      botGroup.add(visor);

      if (charId === 'orbit') {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        eye.position.set(0, 0.56, 0.48);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 14), darkMat);
        pupil.position.set(0, 0.56, 0.58);
        botGroup.add(eye, pupil);
      } else {
        const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), glowMat);
        eyeL.position.set(-0.22, 0.57, 0.48);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.22;
        botGroup.add(eyeL, eyeR);
      }

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.82, 24), trimMat);
      torso.position.y = -0.35;
      botGroup.add(torso);
      scene.add(botGroup);
    }

    function applyConfig(cfg) {
      currentConfig = cfg;
      nameEl.textContent = cfg.botName || 'Kino';
      buildMiniCharacter(cfg.characterId || 'kino', cfg.customAccent || '');
    }

    if (window.kinoDesktop) {
      window.kinoDesktop.getConfig().then(({ config }) => applyConfig(config));
      window.kinoDesktop.onConfigUpdated(applyConfig);
      window.kinoDesktop.onCommand((cmd) => {
        if (cmd.type === 'celebrate') spinBoost = Math.PI * 2;
        currentMood = cmd.type;
        setTimeout(() => { if (currentMood !== 'sleepy') currentMood = 'idle'; }, 3000);
      });
    } else {
      buildMiniCharacter('${activeChar.id}', '${config.customAccent || ''}');
    }

    let dragging = false, lx = 0, ly = 0;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      dragging = true; lx = e.screenX; ly = e.screenY;
    });
    stage.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      window.kinoDesktop?.openMenu();
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || !window.kinoDesktop) return;
      window.kinoDesktop.moveBy(e.screenX - lx, e.screenY - ly);
      lx = e.screenX; ly = e.screenY;
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    document.getElementById('menuBtn').addEventListener('click', () => window.kinoDesktop?.openMenu());
    document.getElementById('settingsBtn').addEventListener('click', () => window.kinoDesktop?.openSettings());

    window.addEventListener('resize', () => {
      camera.aspect = stage.clientWidth / Math.max(1, stage.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(stage.clientWidth, stage.clientHeight);
    });

    const clock = new THREE.Clock();
    function tick() {
      const t = clock.getElapsedTime();
      spinBoost *= 0.92;
      const amp = currentMood === 'sleepy' ? 0.03 : currentMood === 'alert' ? 0.16 : 0.08;
      const freq = currentMood === 'alert' ? 7 : 2.1;
      botGroup.position.y = Math.sin(t * freq) * amp;
      botGroup.rotation.y = Math.sin(t * 0.8) * 0.25 + spinBoost;
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    tick();
  </script>
</body>
</html>
`;

  const settingsHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Customize Desktop Buddy</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: system-ui, -apple-system, sans-serif;
      background: #f4f6f9; color: #111827; padding: 24px;
    }
    .wrap { max-width: 840px; margin: 0 auto; display: grid; gap: 18px; }
    .head { display: flex; justify-content: space-between; align-items: center; }
    h1 { margin: 0; font-size: 20px; }
    p.sub { margin: 4px 0 0; font-size: 13px; color: #475569; }
    .card {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px;
      padding: 18px; display: grid; gap: 12px;
    }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 5px; }
    input[type="text"], input[type="time"], select, textarea {
      width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 9px;
      font-size: 13px; background: #f8fafc;
    }
    .btns { display: flex; flex-wrap: wrap; gap: 8px; }
    button {
      padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 9px;
      background: #fff; color: #0f172a; font-size: 12px; font-weight: 500; cursor: pointer;
    }
    button:hover { background: #f1f5f9; }
    button.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
    button.primary:hover { background: #1d4ed8; }
    .saved { font-size: 12px; color: #16a34a; font-weight: 500; }
    .row { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <div>
        <h1>Buddy Studio App</h1>
        <p class="sub">Customize your 3D character, commands, personality, and roaming right on your desktop.</p>
      </div>
      <div class="btns">
        <span id="savedMsg" class="saved"></span>
        <button class="primary" id="saveBtn">Save Changes</button>
      </div>
    </div>

    <div class="card">
      <div class="grid2">
        <div>
          <label for="botName">Buddy Name</label>
          <input id="botName" type="text" />
        </div>
        <div>
          <label for="characterId">3D Character (All 10)</label>
          <select id="characterId"></select>
        </div>
      </div>
      <div class="grid2">
        <div>
          <label for="roamBehavior">Roaming Mode</label>
          <select id="roamBehavior">
            <option value="patrol">Patrol screen edges</option>
            <option value="follow">Follow mouse cursor</option>
            <option value="corner">Park in corner</option>
          </select>
        </div>
        <div>
          <label for="customAccent">Glow Accent Color (hex)</label>
          <input id="customAccent" type="text" placeholder="#38bdf8" />
        </div>
      </div>
      <div>
        <label for="personality">Personality &amp; Behavior</label>
        <textarea id="personality" rows="2"></textarea>
      </div>
      <div class="row">
        <span>Always float on top of windows</span>
        <input id="alwaysOnTop" type="checkbox" />
      </div>
      <div class="row">
        <span>Launch automatically at login</span>
        <input id="launchAtStartup" type="checkbox" />
      </div>
    </div>

    <div class="card">
      <label>Run Commands Live on Your Buddy</label>
      <div class="btns">
        <button data-cmd="wave">Wave</button>
        <button data-cmd="happy">Happy</button>
        <button data-cmd="celebrate">Celebrate Spin</button>
        <button data-cmd="thinking">Think</button>
        <button data-cmd="alert">Alert</button>
        <button data-cmd="sleepy">Rest Mode</button>
        <button data-cmd="roam_patrol">Patrol Screen</button>
        <button data-cmd="roam_follow">Follow Cursor</button>
        <button data-cmd="roam_corner">Park Corner</button>
      </div>
    </div>
  </div>

  <script>
    let cfg = null;
    async function boot() {
      const data = await window.kinoDesktop.getConfig();
      cfg = data.config;
      const sel = document.getElementById('characterId');
      sel.innerHTML = data.characters
        .map((c) => \`<option value="\${c.id}">\${c.name} — \${c.style}</option>\`)
        .join('');

      document.getElementById('botName').value = cfg.botName || 'Kino';
      document.getElementById('characterId').value = cfg.characterId || 'kino';
      document.getElementById('roamBehavior').value = cfg.roamBehavior || 'patrol';
      document.getElementById('customAccent').value = cfg.customAccent || '';
      document.getElementById('personality').value = cfg.personality || '';
      document.getElementById('alwaysOnTop').checked = Boolean(cfg.alwaysOnTop);
      document.getElementById('launchAtStartup').checked = Boolean(cfg.launchAtStartup);
    }

    document.getElementById('saveBtn').addEventListener('click', async () => {
      const next = {
        ...cfg,
        botName: document.getElementById('botName').value.trim() || 'Kino',
        characterId: document.getElementById('characterId').value,
        roamBehavior: document.getElementById('roamBehavior').value,
        customAccent: document.getElementById('customAccent').value.trim(),
        personality: document.getElementById('personality').value.trim(),
        alwaysOnTop: document.getElementById('alwaysOnTop').checked,
        launchAtStartup: document.getElementById('launchAtStartup').checked,
      };
      cfg = await window.kinoDesktop.saveConfig(next);
      const msg = document.getElementById('savedMsg');
      msg.textContent = 'Saved to config.json';
      setTimeout(() => (msg.textContent = ''), 2000);
    });

    document.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => window.kinoDesktop.sendCommand(btn.dataset.cmd));
    });

    boot();
  </script>
</body>
</html>
`;

  const daemonMjs = `import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const configUrl = new URL('./config.json', import.meta.url);
let config = JSON.parse(fs.readFileSync(configUrl, 'utf8'));
const PORT = Number(config.messaging?.whatsappWebhookPort || 3847);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json());

app.get('/api/config', (_req, res) => res.json(config));
app.post('/api/config', (req, res) => {
  config = { ...config, ...req.body };
  fs.writeFileSync(configUrl, JSON.stringify(config, null, 2), 'utf8');
  res.json(config);
});

// Meta WhatsApp Business Cloud API webhook verification
app.get('/webhook/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === (process.env.WHATSAPP_VERIFY_TOKEN || 'kino-verify-token')) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Incoming WhatsApp message handler with personality-aware Gemini drafting
app.post('/webhook/whatsapp', async (req, res) => {
  try {
    const entry = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!entry) return res.sendStatus(200);

    const text = entry.text?.body || '';
    const from = entry.from;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: config.personality || 'Friendly, concise assistant.',
      input: \`Draft a \${config.messaging?.defaultTone || 'Friendly'} WhatsApp reply to: "\${text}". User routines: \${JSON.stringify(config.routines)}. Keep it under 2 sentences.\`,
      store: false,
    });

    const draft = interaction.output_text || '';
    console.log(\`[WhatsApp from \${from}] Suggested reply:\`, draft);

    if (config.messaging?.whatsappPolicy === 'auto_busy' && process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
      await fetch(\`https://graph.facebook.com/v21.0/\${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages\`, {
        method: 'POST',
        headers: {
          Authorization: \`Bearer \${process.env.WHATSAPP_ACCESS_TOKEN}\`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: from,
          text: { body: draft },
        }),
      });
    }

    res.sendStatus(200);
  } catch (err) {
    console.error('WhatsApp webhook error:', err);
    res.sendStatus(500);
  }
});

// Reminder ticker
setInterval(() => {
  const now = new Date();
  const hhmm = \`\${String(now.getHours()).padStart(2, '0')}:\${String(now.getMinutes()).padStart(2, '0')}\`;
  for (const r of config.reminders || []) {
    if (!r.completed && r.dueTime === hhmm) {
      console.log(\`[\${config.botName} Reminder \${hhmm}] \${r.title}\`);
    }
  }
}, 30000);

app.listen(PORT, () => {
  console.log(\`\${config.botName} daemon listening on http://localhost:\${PORT}\`);
});
`;

  const startWindowsBat = `@echo off
title ${safeName} Desktop Buddy
echo Installing dependencies if needed...
if not exist node_modules call npm install
echo Starting ${safeName} background messaging daemon...
start "${safeName} Daemon" cmd /c "npm run daemon"
echo Launching ${safeName} 3D companion app...
call npm start
`;

  const startLinuxSh = `#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

node bot-daemon.mjs &
DAEMON_PID=$!
trap "kill $DAEMON_PID 2>/dev/null || true" EXIT

npm start -- --enable-transparent-visuals --disable-gpu-sandbox
`;

  const linuxDesktopEntry = `[Desktop Entry]
Type=Application
Name=${safeName}
Comment=Customizable 3D desktop chat buddy with reminders and message drafting
Exec=/bin/bash -c "cd $HOME/${slug}-desktop-buddy && ./start-linux.sh"
Terminal=false
Categories=Utility;
StartupNotify=false
X-GNOME-Autostart-enabled=${config.launchAtStartup ? 'true' : 'false'}
`;

  const envTemplate = `GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_VERIFY_TOKEN="kino-verify-token"
EMAIL_SMTP_HOST="smtp.gmail.com"
EMAIL_SMTP_PORT="465"
EMAIL_USER=""
EMAIL_APP_PASSWORD=""
`;

  const readmeMd = `# ${safeName} — Windows & Linux Desktop App

This bundle is a complete **app-like desktop companion** with:
- A floating transparent **3D character** (all 10 Anime, Cartoon, Sci-Fi, and Bot silhouettes included!)
- A built-in **Buddy Studio App window** (\`Customize\` button or double-click the system tray icon) to change characters, accent colors, personality, roaming behavior, and run every command anytime
- Full **Right-Click / System Tray menu** with all actions, moods, roaming modes, character switching, and your custom trigger commands
- Local **Messaging & Reminder daemon** (\`bot-daemon.mjs\`)

## Setup
1. Extract this archive.
2. Rename \`.env.example\` to **\`.env\`** and add your API keys.
3. **Windows:** Double-click \`start-windows.bat\` (or run \`npm run build:win\` to build an installer EXE).
4. **Linux:** Run \`chmod +x start-linux.sh && ./start-linux.sh\` (or copy \`${slug}.desktop\` to \`~/.config/autostart/\`).
`;

  return [
    { path: 'config.json', label: 'config.json', language: 'json', content: configJson },
    { path: 'electron/main.js', label: 'electron/main.js', language: 'js', content: electronMain },
    { path: 'electron/preload.js', label: 'electron/preload.js', language: 'js', content: preloadJs },
    { path: 'renderer/index.html', label: 'renderer/index.html', language: 'html', content: rendererHtml },
    { path: 'renderer/settings.html', label: 'renderer/settings.html', language: 'html', content: settingsHtml },
    { path: 'bot-daemon.mjs', label: 'bot-daemon.mjs', language: 'js', content: daemonMjs },
    { path: 'start-windows.bat', label: 'start-windows.bat', language: 'bat', content: startWindowsBat },
    { path: 'start-linux.sh', label: 'start-linux.sh', language: 'bash', content: startLinuxSh },
    { path: `${slug}.desktop`, label: `${slug}.desktop`, language: 'ini', content: linuxDesktopEntry },
    { path: '.env.example', label: '.env.example', language: 'ini', content: envTemplate },
    { path: 'package.json', label: 'package.json', language: 'json', content: packageJson },
    { path: 'README.md', label: 'README.md', language: 'md', content: readmeMd },
  ];
}
