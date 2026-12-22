import { useState } from 'react';
import { Download, Play, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import type {
  BotCommandType,
  CustomCommand,
  DesktopConfig,
  ReplyTone,
  RobotFinish,
  RoamBehavior,
} from '../types.ts';
import { CHARACTER_MAP, type CharacterSpec } from '../data/characters.ts';
import { FINISH_PALETTES } from '../three/buildRobot.ts';

interface CustomizeViewProps {
  config: DesktopConfig;
  onChangeConfig: (patch: Partial<DesktopConfig>) => void;
  onOpenGallery: () => void;
  onRunCommand: (action: BotCommandType, label: string) => void;
  onResetDefaults: () => void;
  onSelectCharacter: (spec: CharacterSpec) => void;
}

const PERSONALITY_PRESETS = [
  {
    label: 'Friendly Buddy',
    text: 'Warm, witty, concise, and genuinely helpful desktop companion.',
  },
  {
    label: 'Anime Energetic',
    text: 'Upbeat, expressive anime sidekick who cheers you on during focus sprints.',
  },
  {
    label: 'Focus Coach',
    text: 'Calm, structured productivity partner who protects deep work and reminds you to rest.',
  },
  {
    label: 'Dry Sci-Fi',
    text: 'Clever retro sci-fi robot with light deadpan humor and crisp, useful answers.',
  },
];

const ACCENT_SWATCHES = [
  { label: 'Default', hex: '' },
  { label: 'Sky', hex: '#38bdf8' },
  { label: 'Cobalt', hex: '#3b82f6' },
  { label: 'Violet', hex: '#a855f7' },
  { label: 'Rose', hex: '#f472b6' },
  { label: 'Emerald', hex: '#34d399' },
  { label: 'Amber', hex: '#fbbf24' },
  { label: 'Coral', hex: '#fb7185' },
];

const COMMAND_ACTIONS: Array<{ value: BotCommandType; label: string }> = [
  { value: 'wave', label: 'Wave' },
  { value: 'happy', label: 'Happy bounce' },
  { value: 'celebrate', label: 'Celebrate spin' },
  { value: 'thinking', label: 'Thinking pose' },
  { value: 'sleepy', label: 'Rest / nap mode' },
  { value: 'alert', label: 'Alert chime' },
  { value: 'roam_patrol', label: 'Patrol screen' },
  { value: 'roam_follow', label: 'Follow cursor' },
  { value: 'roam_corner', label: 'Park in corner' },
  { value: 'dock', label: 'Dock in studio' },
];

export function CustomizeView({
  config,
  onChangeConfig,
  onOpenGallery,
  onRunCommand,
  onResetDefaults,
}: CustomizeViewProps) {
  const activeChar = CHARACTER_MAP[config.characterId] ?? CHARACTER_MAP.kino;
  const [newTrigger, setNewTrigger] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newAction, setNewAction] = useState<BotCommandType>('celebrate');
  const [newResponse, setNewResponse] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const handleAddCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrigger.trim() || !newLabel.trim()) return;
    const cmd: CustomCommand = {
      id: `cmd-${Date.now()}`,
      trigger: newTrigger.trim().toLowerCase(),
      label: newLabel.trim(),
      action: newAction,
      response: newResponse.trim() || `Running ${newLabel.trim()}.`,
      enabled: true,
    };
    onChangeConfig({ customCommands: [...config.customCommands, cmd] });
    setNewTrigger('');
    setNewLabel('');
    setNewResponse('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(config.botName || 'kino').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-profile.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<DesktopConfig>;
        onChangeConfig(parsed);
        setImportStatus(`Loaded profile from ${file.name}`);
      } catch {
        setImportStatus('Could not read profile JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Customize Your Buddy</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Shape {config.botName}&apos;s look, personality, custom voice/chat commands, and desktop behavior. Changes apply immediately and carry straight into your Windows &amp; Linux download.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Profile
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            Import
            <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-600 hover:border-red-200 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {importStatus && (
        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700">
          {importStatus}
        </div>
      )}

      {/* Identity & Appearance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Identity &amp; Look</h2>
            <button
              type="button"
              onClick={onOpenGallery}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Browse all 10 characters
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cust-name" className="text-xs font-medium text-slate-700">
                Buddy Name
              </label>
              <input
                id="cust-name"
                type="text"
                value={config.botName}
                onChange={(e) => onChangeConfig({ botName: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700">Selected Model</div>
              <div className="h-10 px-3 flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800">
                <span className="truncate">{activeChar.name}</span>
                <span className="text-[11px] text-slate-500 ml-2 shrink-0">{activeChar.group}</span>
              </div>
            </div>
          </div>

          {activeChar.supportsFinishTint && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700">Body Finish</div>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(FINISH_PALETTES) as RobotFinish[]).map((key) => {
                  const p = FINISH_PALETTES[key];
                  const active = config.finish === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChangeConfig({ finish: key })}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-xs transition-colors ${
                        active ? 'border-blue-600 bg-blue-50/40 text-slate-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-slate-300"
                        style={{ backgroundColor: p.swatch }}
                      />
                      <span className="whitespace-nowrap">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Eye &amp; Glow Accent Color</div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((sw) => {
                const selected = config.customAccent === sw.hex;
                return (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => onChangeConfig({ customAccent: sw.hex })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/50 text-slate-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-slate-300"
                      style={{ backgroundColor: sw.hex || activeChar.accent }}
                    />
                    {sw.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Personality & Behavior */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900">Personality &amp; Behavior</h2>

          <div className="space-y-2">
            <label htmlFor="cust-personality" className="text-xs font-medium text-slate-700">
              How {config.botName} talks to you
            </label>
            <textarea
              id="cust-personality"
              rows={3}
              value={config.personality}
              onChange={(e) => onChangeConfig({ personality: e.target.value })}
              className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
            />
            <div className="flex flex-wrap gap-1.5">
              {PERSONALITY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onChangeConfig({ personality: preset.text })}
                  className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1.5">
              <label htmlFor="cust-roam" className="text-xs font-medium text-slate-700">
                Default Roaming
              </label>
              <select
                id="cust-roam"
                value={config.roamBehavior}
                onChange={(e) => onChangeConfig({ roamBehavior: e.target.value as RoamBehavior })}
                className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="patrol">Patrol desktop edges</option>
                <option value="follow">Follow mouse cursor</option>
                <option value="corner">Stay docked in corner</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="cust-tone" className="text-xs font-medium text-slate-700">
                Message Reply Tone
              </label>
              <select
                id="cust-tone"
                value={config.defaultTone}
                onChange={(e) => onChangeConfig({ defaultTone: e.target.value as ReplyTone })}
                className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="Friendly">Friendly</option>
                <option value="Concise">Concise</option>
                <option value="Formal">Formal</option>
                <option value="Busy">Busy / Focus</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm text-slate-700">
            <label htmlFor="cust-sound" className="cursor-pointer">
              Play soft chime sounds on alerts &amp; commands
            </label>
            <input
              id="cust-sound"
              type="checkbox"
              checked={config.soundEnabled}
              onChange={(e) => onChangeConfig({ soundEnabled: e.target.checked })}
              className="w-4 h-4 accent-blue-600 rounded"
            />
          </div>
        </div>
      </section>

      {/* Custom Commands & Quick Actions */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Custom Commands &amp; Trigger Phrases</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Type any trigger phrase in chat (or run it from the desktop app tray menu) and {config.botName} performs the action immediately.
          </p>
        </div>

        <form onSubmit={handleAddCommand} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newTrigger}
            onChange={(e) => setNewTrigger(e.target.value)}
            placeholder='Trigger phrase (e.g. "dance")'
            className="sm:col-span-3 h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Command label"
            className="sm:col-span-2 h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <select
            value={newAction}
            onChange={(e) => setNewAction(e.target.value as BotCommandType)}
            className="sm:col-span-3 h-10 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
          >
            {COMMAND_ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newResponse}
            onChange={(e) => setNewResponse(e.target.value)}
            placeholder="Optional reply line"
            className="sm:col-span-3 h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!newTrigger.trim() || !newLabel.trim()}
            className="sm:col-span-1 h-10 flex items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
            aria-label="Add custom command"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
          {config.customCommands.map((cmd) => (
            <div key={cmd.id} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50/70 transition-colors">
              <div className="min-w-0 flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={cmd.enabled}
                  onChange={() =>
                    onChangeConfig({
                      customCommands: config.customCommands.map((c) =>
                        c.id === cmd.id ? { ...c, enabled: !c.enabled } : c,
                      ),
                    })
                  }
                  className="w-4 h-4 accent-blue-600 rounded shrink-0"
                  aria-label={`Enable ${cmd.label}`}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {cmd.label}
                    <span className="ml-2 text-xs font-mono text-slate-500">&ldquo;{cmd.trigger}&rdquo;</span>
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    Action: {COMMAND_ACTIONS.find((a) => a.value === cmd.action)?.label ?? cmd.action}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {cmd.response}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onRunCommand(cmd.action, cmd.label)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Play className="w-3 h-3" />
                  Test
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      customCommands: config.customCommands.filter((c) => c.id !== cmd.id),
                    })
                  }
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  aria-label={`Delete ${cmd.label}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
