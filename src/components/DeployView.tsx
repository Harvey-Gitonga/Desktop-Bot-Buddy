import { useMemo, useState } from 'react';
import { Check, Copy, Download, Monitor, Terminal } from 'lucide-react';
import type { CharacterId, DesktopConfig, ReminderItem, RobotFinish, RoamBehavior, RoutineItem } from '../types.ts';
import { CHARACTERS } from '../data/characters.ts';
import { generateDesktopBundleFiles } from '../lib/desktopBundle.ts';
import { FINISH_PALETTES } from '../three/buildRobot.ts';

interface DeployViewProps {
  config: DesktopConfig;
  routines: RoutineItem[];
  reminders: ReminderItem[];
  onChangeConfig: (patch: Partial<DesktopConfig>) => void;
}

export function DeployView({ config, routines, reminders, onChangeConfig }: DeployViewProps) {
  const files = useMemo(
    () => generateDesktopBundleFiles(config, routines, reminders),
    [config, routines, reminders],
  );
  const [selectedPath, setSelectedPath] = useState<string>(
    config.targetOs === 'windows' ? 'start-windows.bat' : 'start-linux.sh',
  );
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch('/api/desktop-bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, routines, reminders }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Download failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (config.botName || 'kino').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'kino';
      a.href = url;
      a.download = `${slug}-desktop-buddy.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to generate archive.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Deploy to Windows & Linux</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Export a runnable Electron + Three.js desktop package preloaded with your routines, reminders, finish, and messaging daemon.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Building archive...' : 'Download Package (.zip)'}
        </button>
      </div>

      {downloadError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {downloadError}
        </div>
      )}

      {/* Platform Switcher & Companion Preferences */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-800">Target Platform</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ targetOs: 'windows' });
                  setSelectedPath('start-windows.bat');
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  config.targetOs === 'windows'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Windows 10 / 11
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeConfig({ targetOs: 'linux' });
                  setSelectedPath('start-linux.sh');
                }}
                className={`flex items-center justify-center gap-2 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  config.targetOs === 'linux'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                Linux (X11 / Wayland)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bot-name-input" className="text-xs font-medium text-slate-700">
                Buddy Name
              </label>
              <input
                id="bot-name-input"
                type="text"
                value={config.botName}
                onChange={(e) => onChangeConfig({ botName: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="hotkey-input" className="text-xs font-medium text-slate-700">
                Toggle Hotkey
              </label>
              <input
                id="hotkey-input"
                type="text"
                value={config.globalHotkey}
                onChange={(e) => onChangeConfig({ globalHotkey: e.target.value })}
                className="w-full h-9 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="char-select" className="text-xs font-medium text-slate-700">
              3D Character
            </label>
            <select
              id="char-select"
              value={config.characterId}
              onChange={(e) => {
                const picked = CHARACTERS.find((c) => c.id === (e.target.value as CharacterId));
                if (picked) {
                  onChangeConfig({
                    characterId: picked.id,
                    botName: picked.name,
                    finish: picked.defaultFinish,
                  });
                }
              }}
              className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
            >
              {CHARACTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.style} ({c.group})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="finish-select" className="text-xs font-medium text-slate-700">
                Body Finish
              </label>
              <select
                id="finish-select"
                value={config.finish}
                onChange={(e) => onChangeConfig({ finish: e.target.value as RobotFinish })}
                className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                {(Object.keys(FINISH_PALETTES) as RobotFinish[]).map((key) => (
                  <option key={key} value={key}>
                    {FINISH_PALETTES[key].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="roam-select" className="text-xs font-medium text-slate-700">
                Roaming Mode
              </label>
              <select
                id="roam-select"
                value={config.roamBehavior}
                onChange={(e) => onChangeConfig({ roamBehavior: e.target.value as RoamBehavior })}
                className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="patrol">Patrol desktop edges</option>
                <option value="follow">Follow mouse cursor</option>
                <option value="corner">Stay docked in corner</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-700">
              <label htmlFor="scale-slider">Overlay Size</label>
              <span className="font-mono tabular-nums text-slate-500">{config.windowScale}px</span>
            </div>
            <input
              id="scale-slider"
              type="range"
              min={180}
              max={340}
              step={10}
              value={config.windowScale}
              onChange={(e) => onChangeConfig({ windowScale: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-center justify-between text-sm text-slate-700 cursor-pointer">
              <span>Float always on top of windows</span>
              <input
                type="checkbox"
                checked={config.alwaysOnTop}
                onChange={(e) => onChangeConfig({ alwaysOnTop: e.target.checked })}
                className="w-4 h-4 accent-blue-600 rounded"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-slate-700 cursor-pointer">
              <span>Launch automatically at login</span>
              <input
                type="checkbox"
                checked={config.launchAtStartup}
                onChange={(e) => onChangeConfig({ launchAtStartup: e.target.checked })}
                className="w-4 h-4 accent-blue-600 rounded"
              />
            </label>
          </div>

          {/* Quick launch steps */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">
              {config.targetOs === 'windows' ? 'Windows Quick Start' : 'Linux Quick Start'}
            </h3>
            {config.targetOs === 'windows' ? (
              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
                <li>Extract the downloaded zip archive.</li>
                <li>Rename <code className="font-mono">.env.example</code> to <code className="font-mono">.env</code> and fill keys.</li>
                <li>Double-click <code className="font-mono">start-windows.bat</code> to launch.</li>
                <li>Run <code className="font-mono">npm run build:win</code> for an installer EXE.</li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside">
                <li>Extract the downloaded archive into your home directory.</li>
                <li>Run <code className="font-mono">chmod +x start-linux.sh &amp;&amp; ./start-linux.sh</code>.</li>
                <li>Copy the <code className="font-mono">.desktop</code> file to <code className="font-mono">~/.config/autostart/</code>.</li>
                <li>Run <code className="font-mono">npm run build:linux</code> for an AppImage or .deb.</li>
              </ol>
            )}
          </div>
        </div>

        {/* File Inspector */}
        <div className="lg:col-span-7 bg-[#0f172a] text-slate-100 rounded-2xl overflow-hidden flex flex-col border border-slate-800">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeFile.path === f.path
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="flex-1 p-5 text-xs font-mono leading-relaxed text-slate-200 overflow-auto max-h-[520px]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
