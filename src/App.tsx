import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, MessageSquare, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type {
  BotCommandType,
  CharacterId,
  ChatMessage,
  DesktopConfig,
  InboxMessage,
  NavTab,
  ReminderItem,
  RobotFinish,
  RobotMood,
  RoamBehavior,
  RoutineItem,
  ServerHealth,
} from './types.ts';
import {
  DEFAULT_CONFIG,
  formatNowHHMM,
  INITIAL_INBOX,
  INITIAL_MESSAGES,
  INITIAL_REMINDERS,
  INITIAL_ROUTINES,
} from './data/defaults.ts';
import { CHARACTER_MAP, type CharacterSpec } from './data/characters.ts';
import { FINISH_PALETTES } from './three/buildRobot.ts';
import { playChime } from './utils/sound.ts';
import { RobotStage } from './components/RobotStage.tsx';
import { CharacterGallery } from './components/CharacterGallery.tsx';
import { ChatPanel } from './components/ChatPanel.tsx';
import { CustomizeView } from './components/CustomizeView.tsx';
import { RoutinesView } from './components/RoutinesView.tsx';
import { RemindersView } from './components/RemindersView.tsx';
import { MessagesView } from './components/MessagesView.tsx';
import { DeployView } from './components/DeployView.tsx';

const STORAGE_KEY = 'kino_desktop_buddy_v1';

interface PersistedState {
  config: DesktopConfig;
  messages: ChatMessage[];
  routines: RoutineItem[];
  reminders: ReminderItem[];
  inbox: InboxMessage[];
}

function loadState(): PersistedState {
  if (typeof window === 'undefined') {
    return {
      config: DEFAULT_CONFIG,
      messages: INITIAL_MESSAGES,
      routines: INITIAL_ROUTINES,
      reminders: INITIAL_REMINDERS,
      inbox: INITIAL_INBOX,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const mergedConfig: DesktopConfig = {
      ...DEFAULT_CONFIG,
      ...(parsed.config || {}),
      customCommands: Array.isArray(parsed.config?.customCommands)
        ? parsed.config!.customCommands
        : DEFAULT_CONFIG.customCommands,
    };
    return {
      config: mergedConfig,
      messages: Array.isArray(parsed.messages) && parsed.messages.length ? parsed.messages : INITIAL_MESSAGES,
      routines: Array.isArray(parsed.routines) ? parsed.routines : INITIAL_ROUTINES,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : INITIAL_REMINDERS,
      inbox: Array.isArray(parsed.inbox) ? parsed.inbox : INITIAL_INBOX,
    };
  } catch {
    return {
      config: DEFAULT_CONFIG,
      messages: INITIAL_MESSAGES,
      routines: INITIAL_ROUTINES,
      reminders: INITIAL_REMINDERS,
      inbox: INITIAL_INBOX,
    };
  }
}

const MOOD_BUTTONS: Array<{ mood: RobotMood; label: string }> = [
  { mood: 'wave', label: 'Wave' },
  { mood: 'happy', label: 'Happy' },
  { mood: 'thinking', label: 'Think' },
  { mood: 'celebrate', label: 'Celebrate' },
  { mood: 'sleepy', label: 'Rest' },
];

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'buddy', label: 'Buddy' },
  { id: 'customize', label: 'Customize' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'messages', label: 'Messages' },
  { id: 'deploy', label: 'Deploy' },
];

export default function App() {
  const initial = loadState();
  const [activeTab, setActiveTab] = useState<NavTab>('buddy');
  const [scheduleSubTab, setScheduleSubTab] = useState<'routines' | 'reminders'>('routines');
  const [isRoaming, setIsRoaming] = useState(false);
  const [mood, setMood] = useState<RobotMood>('idle');
  const [dockOpen, setDockOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(true);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const [config, setConfig] = useState<DesktopConfig>(initial.config);
  const activeCharacter = CHARACTER_MAP[config.characterId] ?? CHARACTER_MAP.kino;
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [routines, setRoutines] = useState<RoutineItem[]>(initial.routines);
  const [reminders, setReminders] = useState<ReminderItem[]>(initial.reminders);
  const [inbox, setInbox] = useState<InboxMessage[]>(initial.inbox);

  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [activeAlert, setActiveAlert] = useState<ReminderItem | null>(null);
  const [health, setHealth] = useState<ServerHealth | null>(null);

  const moodResetRef = useRef<number | null>(null);
  const firedMinuteRef = useRef<Set<string>>(new Set());

  const flashMood = useCallback((nextMood: RobotMood, durationMs = 3400) => {
    setMood(nextMood);
    if (moodResetRef.current) window.clearTimeout(moodResetRef.current);
    if (nextMood !== 'idle' && nextMood !== 'sleepy') {
      moodResetRef.current = window.setTimeout(() => {
        setMood('idle');
      }, durationMs);
    }
  }, []);

  // Save state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = { config, messages, routines, reminders, inbox };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [config, messages, routines, reminders, inbox]);

  // Fetch server health once on load
  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {});
  }, []);

  // Poll for live inbound WhatsApp webhook messages
  useEffect(() => {
    const id = window.setInterval(async () => {
      try {
        const res = await fetch('/api/messages/inbound');
        if (!res.ok) return;
        const data = (await res.json()) as { messages?: InboxMessage[] };
        if (data.messages && data.messages.length > 0) {
          setInbox((prev) => [...data.messages!, ...prev]);
          flashMood('alert', 4000);
          playChime('message', config.soundEnabled);
        }
      } catch {
        // Ignore transient offline polls
      }
    }, 8000);
    return () => window.clearInterval(id);
  }, [config.soundEnabled, flashMood]);

  const triggerReminderAlert = useCallback(
    (item: ReminderItem) => {
      setActiveAlert(item);
      flashMood('alert', 5500);
      playChime('reminder', config.soundEnabled);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(`${config.botName} Reminder`, {
            body: `${item.dueTime} — ${item.title}`,
          });
        } catch {
          // Ignore notification restrictions
        }
      }
    },
    [config.botName, config.soundEnabled, flashMood],
  );

  // Check local clock against active reminders every 20 seconds
  useEffect(() => {
    const check = () => {
      const hhmm = formatNowHHMM();
      const nowMs = Date.now();
      for (const r of reminders) {
        if (r.completed) continue;
        if (r.snoozedUntil && r.snoozedUntil > nowMs) continue;
        const key = `${r.id}:${hhmm}`;
        if (r.dueTime === hhmm && !firedMinuteRef.current.has(key)) {
          firedMinuteRef.current.add(key);
          triggerReminderAlert(r);
          break;
        }
      }
    };
    const timer = window.setInterval(check, 20000);
    return () => window.clearInterval(timer);
  }, [reminders, triggerReminderAlert]);

  const updateConfig = useCallback((patch: Partial<DesktopConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleRoam = () => {
    setIsRoaming((prev) => {
      const next = !prev;
      flashMood(next ? 'celebrate' : 'wave', 2200);
      playChime(next ? 'greet' : 'tap', config.soundEnabled);
      return next;
    });
  };

  const handleBuddyTap = useCallback(() => {
    playChime('tap', config.soundEnabled);
    flashMood('wave', 2400);
  }, [config.soundEnabled, flashMood]);

  const handleSelectCharacter = useCallback(
    (spec: CharacterSpec) => {
      updateConfig({
        characterId: spec.id,
        botName: spec.name,
        finish: spec.defaultFinish,
      });
      flashMood(spec.defaultMood === 'idle' ? 'wave' : spec.defaultMood, 2600);
      playChime('greet', config.soundEnabled);
    },
    [config.soundEnabled, flashMood, updateConfig],
  );

  const executeBotCommand = useCallback(
    (action: BotCommandType, targetCharacterId?: string) => {
      if (action === 'none') return;
      if (action === 'roam_patrol') {
        updateConfig({ roamBehavior: 'patrol' });
        setIsRoaming(true);
        flashMood('celebrate', 2000);
        playChime('greet', config.soundEnabled);
      } else if (action === 'roam_follow') {
        updateConfig({ roamBehavior: 'follow' });
        setIsRoaming(true);
        flashMood('happy', 2200);
        playChime('greet', config.soundEnabled);
      } else if (action === 'roam_corner') {
        updateConfig({ roamBehavior: 'corner' });
        setIsRoaming(true);
        flashMood('idle', 1800);
        playChime('tap', config.soundEnabled);
      } else if (action === 'dock') {
        setIsRoaming(false);
        flashMood('wave', 2200);
        playChime('tap', config.soundEnabled);
      } else if (action === 'switch_character' && targetCharacterId && CHARACTER_MAP[targetCharacterId as CharacterId]) {
        handleSelectCharacter(CHARACTER_MAP[targetCharacterId as CharacterId]);
      } else {
        flashMood(action as RobotMood, action === 'sleepy' ? 0 : 3400);
        playChime(action === 'alert' ? 'reminder' : 'tap', config.soundEnabled);
      }
    },
    [config.soundEnabled, flashMood, handleSelectCharacter, updateConfig],
  );

  const handleSendChat = async (text: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatNowHHMM(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatSending(true);
    setChatError(null);
    flashMood('thinking', 8000);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: messages.slice(-8),
          routines,
          reminders,
          botName: config.botName,
          personality: config.personality,
          customCommands: config.customCommands,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach companion service.');
      }

      let learnedSummary: string | undefined;
      let reminderSummary: string | undefined;

      if (data.extractedRoutine?.hasRoutine && data.extractedRoutine.title) {
        const newRoutine: RoutineItem = {
          id: `rt-${Date.now()}`,
          title: String(data.extractedRoutine.title),
          time: /^\d{2}:\d{2}$/.test(data.extractedRoutine.time) ? data.extractedRoutine.time : '09:00',
          durationMinutes: Number(data.extractedRoutine.durationMinutes) || 30,
          days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          category: data.extractedRoutine.category || 'Personal',
          source: 'learned',
          notes: data.extractedRoutine.notes || undefined,
        };
        setRoutines((prev) => [...prev, newRoutine]);
        learnedSummary = `${newRoutine.time} — ${newRoutine.title}`;
      }

      if (data.extractedReminder?.hasReminder && data.extractedReminder.title) {
        const newReminder: ReminderItem = {
          id: `rm-${Date.now()}`,
          title: String(data.extractedReminder.title),
          dueTime: /^\d{2}:\d{2}$/.test(data.extractedReminder.dueTime)
            ? data.extractedReminder.dueTime
            : formatNowHHMM(),
          repeat: data.extractedReminder.repeat || 'Once',
          completed: false,
          source: 'chat',
        };
        setReminders((prev) => [...prev, newReminder]);
        reminderSummary = `${newReminder.dueTime} — ${newReminder.title}`;
      }

      let executedSummary: string | undefined;
      if (data.botCommand?.type && data.botCommand.type !== 'none') {
        executeBotCommand(data.botCommand.type as BotCommandType, data.botCommand.targetCharacterId);
        executedSummary = data.botCommand.label || data.botCommand.type.replace(/_/g, ' ');
      }

      const replyMood: RobotMood = data.mood || 'talking';
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || "Got it! I'm right here if you need anything else.",
        timestamp: formatNowHHMM(),
        mood: replyMood,
        learnedRoutine: learnedSummary,
        createdReminder: reminderSummary,
        executedCommand: executedSummary,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      if (!executedSummary) {
        flashMood(replyMood, 3600);
      }
      playChime(reminderSummary ? 'complete' : 'greet', config.soundEnabled);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Something went wrong while chatting.');
      flashMood('alert', 3000);
    } finally {
      setChatSending(false);
    }
  };

  // Switch back to Buddy tab automatically if docking? No—stay on user's tab, just dock!
  const showStudioCanvas = activeTab === 'buddy' && !isRoaming;
  const stageVisible = isRoaming || showStudioCanvas;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#111827] relative overflow-x-hidden">
      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-16 px-6 flex items-center justify-between gap-8 bg-white/95 border-b border-slate-200/90">
        {/* Zone 1: Single text brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('buddy')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-600 transition-colors"
        >
          {config.botName || 'Kino'}
        </button>

        {/* Zone 2: 5 clean single-line text nav links */}
        <nav className="flex items-center gap-5 md:gap-7 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-blue-600 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={handleToggleRoam}
          className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
            isRoaming
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isRoaming ? 'Dock Buddy' : 'Roam Screen'}
        </button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative">
        {activeTab === 'buddy' && (
          <div className="flex-1 flex flex-col lg:flex-row gap-5 p-4 md:p-6 min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] lg:overflow-hidden">
            {/* 3D Robot Studio Stage */}
            <section
              className="relative flex-1 min-h-[420px] rounded-3xl border border-slate-200/80 overflow-hidden flex flex-col"
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, #ffffff 0%, #eef2f7 60%, #e4eaf2 100%)',
              }}
            >
              {/* Subtle top-left minimal caption */}
              <div className="relative z-20 px-6 pt-5 flex items-center justify-between pointer-events-none">
                <div>
                  <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
                    {isRoaming
                      ? `${config.botName} is roaming your screen`
                      : `${config.botName} · ${activeCharacter.style}`}
                  </h1>
                  <p className="text-xs text-slate-500">
                    {isRoaming
                      ? 'Click Dock Buddy in the header to return to the studio'
                      : 'Drag to orbit · Click to wave · Roam Screen lets it glide anywhere'}
                  </p>
                </div>

                {!chatOpen && (
                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 shadow-sm whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Open Chat
                  </button>
                )}
              </div>

              {/* Reserved placeholder when robot is roaming full-screen */}
              {isRoaming && (
                <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
                  <p className="text-sm font-medium text-slate-700">Roaming Mode Active</p>
                  <p className="mt-1 text-xs text-slate-500 max-w-xs">
                    Switch tabs to Routines, Messages, Reminders, or Deploy while {config.botName} floats across your screen.
                  </p>
                  <button
                    type="button"
                    onClick={handleToggleRoam}
                    className="mt-4 px-4 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                  >
                    Return to Studio
                  </button>
                </div>
              )}

              {/* Bottom Collapsible Control Dock (solid surface, zero backdrop-blur over WebGL) */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94%]">
                <button
                  type="button"
                  onClick={() => setDockOpen((v) => !v)}
                  className="mb-1.5 inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white/95 border border-slate-200 rounded-lg shadow-sm transition-colors whitespace-nowrap"
                >
                  {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                  {dockOpen ? 'Hide Controls' : 'Show Controls'}
                </button>

                {dockOpen && (
                  <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
                    {/* Character Picker Button */}
                    <button
                      type="button"
                      onClick={() => setGalleryOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Characters (10)
                    </button>

                    <div className="hidden sm:block h-5 w-px bg-slate-200" />

                    {/* Expression / Animation Triggers */}
                    <div className="flex items-center gap-1">
                      {MOOD_BUTTONS.map((btn) => (
                        <button
                          key={btn.mood}
                          type="button"
                          onClick={() => {
                            flashMood(btn.mood, btn.mood === 'sleepy' ? 0 : 3400);
                            playChime('tap', config.soundEnabled);
                          }}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            mood === btn.mood
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>

                    {activeCharacter.supportsFinishTint && (
                      <>
                        <div className="hidden sm:block h-5 w-px bg-slate-200" />

                        {/* Hardware Finish Swatches */}
                        <div className="flex items-center gap-1.5" role="group" aria-label="Character finish">
                          {(Object.keys(FINISH_PALETTES) as RobotFinish[]).map((key) => {
                            const p = FINISH_PALETTES[key];
                            const selected = config.finish === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                title={p.label}
                                onClick={() => updateConfig({ finish: key })}
                                className={`w-6 h-6 rounded-full border-2 transition-transform ${
                                  selected ? 'border-blue-600 scale-110' : 'border-slate-300 hover:scale-105'
                                }`}
                                style={{ backgroundColor: p.swatch }}
                                aria-label={`Set finish to ${p.label}`}
                              />
                            );
                          })}
                        </div>
                      </>
                    )}

                    <div className="hidden sm:block h-5 w-px bg-slate-200" />

                    {/* Sound Toggle */}
                    <button
                      type="button"
                      onClick={() => updateConfig({ soundEnabled: !config.soundEnabled })}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      title={config.soundEnabled ? 'Mute chimes' : 'Enable chimes'}
                      aria-label={config.soundEnabled ? 'Mute chimes' : 'Enable chimes'}
                    >
                      {config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Right Companion Chat Drawer */}
            {chatOpen && (
              <div className="w-full lg:w-[390px] shrink-0 h-[520px] lg:h-full">
                <ChatPanel
                  botName={config.botName}
                  messages={messages}
                  isSending={chatSending}
                  error={chatError}
                  onSend={handleSendChat}
                  onDismissError={() => setChatError(null)}
                  onClose={() => setChatOpen(false)}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'customize' && (
          <div className="flex-1 overflow-y-auto pb-16">
            <CustomizeView
              config={config}
              onChangeConfig={updateConfig}
              onOpenGallery={() => setGalleryOpen(true)}
              onSelectCharacter={handleSelectCharacter}
              onRunCommand={(action) => executeBotCommand(action)}
              onResetDefaults={() => {
                setConfig(DEFAULT_CONFIG);
                flashMood('wave', 2200);
              }}
            />
          </div>
        )}

        {activeTab === 'schedule' && (
          <div className="flex-1 overflow-y-auto pb-16">
            <div className="max-w-5xl mx-auto px-6 pt-6">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setScheduleSubTab('routines')}
                  className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    scheduleSubTab === 'routines'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Daily Routines
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleSubTab('reminders')}
                  className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    scheduleSubTab === 'reminders'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Reminders ({reminders.filter((r) => !r.completed).length})
                </button>
              </div>
            </div>
            {scheduleSubTab === 'routines' ? (
              <RoutinesView
                botName={config.botName}
                routines={routines}
                onAdd={(item) => {
                  setRoutines((prev) => [...prev, { ...item, id: `rt-${Date.now()}` }]);
                  flashMood('happy', 2400);
                }}
                onDelete={(id) => setRoutines((prev) => prev.filter((r) => r.id !== id))}
              />
            ) : (
              <RemindersView
                botName={config.botName}
                reminders={reminders}
                onAdd={(item) => {
                  setReminders((prev) => [...prev, { ...item, id: `rm-${Date.now()}` }]);
                  flashMood('happy', 2200);
                }}
                onToggleComplete={(id) => {
                  setReminders((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r)),
                  );
                  playChime('complete', config.soundEnabled);
                }}
                onSnooze={(id) => {
                  const snoozeTarget = new Date(Date.now() + 10 * 60 * 1000);
                  const nextTime = `${String(snoozeTarget.getHours()).padStart(2, '0')}:${String(snoozeTarget.getMinutes()).padStart(2, '0')}`;
                  setReminders((prev) =>
                    prev.map((r) =>
                      r.id === id ? { ...r, dueTime: nextTime, snoozedUntil: snoozeTarget.getTime() } : r,
                    ),
                  );
                  setActiveAlert(null);
                }}
                onDelete={(id) => setReminders((prev) => prev.filter((r) => r.id !== id))}
                onTriggerAlert={triggerReminderAlert}
              />
            )}
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="flex-1 overflow-y-auto pb-16">
            <MessagesView
              botName={config.botName}
              messages={inbox}
              routines={routines}
              emailPolicy={config.emailPolicy}
              whatsappPolicy={config.whatsappPolicy}
              defaultTone={config.defaultTone}
              health={health}
              onChangeEmailPolicy={(p) => updateConfig({ emailPolicy: p })}
              onChangeWhatsappPolicy={(p) => updateConfig({ whatsappPolicy: p })}
              onChangeTone={(t) => updateConfig({ defaultTone: t })}
              onUpdateMessage={(id, patch) =>
                setInbox((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))
              }
              onAddMessage={(msg) => setInbox((prev) => [msg, ...prev])}
              onBotReact={(m) => flashMood(m, 2800)}
            />
          </div>
        )}

        {activeTab === 'deploy' && (
          <div className="flex-1 overflow-y-auto pb-16">
            <DeployView
              config={config}
              routines={routines}
              reminders={reminders}
              onChangeConfig={updateConfig}
            />
          </div>
        )}
      </main>

      {/* Single Persistent WebGL 3D Robot Canvas (switches seamlessly between Studio and Full-Screen Roam) */}
      {stageVisible && (
        <div
          className={
            isRoaming
              ? 'fixed inset-0 z-40 pointer-events-none'
              : chatOpen
                ? 'pointer-events-auto absolute top-[88px] left-4 right-4 h-[410px] lg:top-[108px] lg:left-6 lg:right-[434px] lg:bottom-28 lg:h-auto z-10'
                : 'pointer-events-auto absolute top-[88px] left-4 right-4 bottom-28 lg:top-[108px] lg:left-6 lg:right-6 z-10'
          }
        >
          <RobotStage
            characterId={config.characterId}
            mode={isRoaming ? 'roam' : 'studio'}
            mood={mood}
            finish={config.finish}
            customAccent={config.customAccent}
            roamBehavior={config.roamBehavior}
            onBuddyTap={handleBuddyTap}
            className="w-full h-full"
          />
        </div>
      )}

      {/* Character Picker Modal */}
      {galleryOpen && (
        <CharacterGallery
          selectedId={config.characterId}
          onSelect={handleSelectCharacter}
          onClose={() => setGalleryOpen(false)}
        />
      )}

      {/* Compact Roam Behavior Bar (only when Roam Screen is active) */}
      {isRoaming && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-1 p-1.5 rounded-2xl bg-slate-900 text-white shadow-lg">
          {(['patrol', 'follow', 'corner'] as RoamBehavior[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateConfig({ roamBehavior: mode })}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl capitalize transition-colors whitespace-nowrap ${
                config.roamBehavior === mode ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
          <button
            type="button"
            onClick={handleToggleRoam}
            className="ml-1 px-3 py-1.5 text-xs font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            Dock
          </button>
        </div>
      )}

      {/* Active Reminder Alert Toast */}
      {activeAlert && (
        <div className="fixed top-20 right-5 z-50 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-2xl shadow-lg p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
              <Bell className="w-4 h-4 shrink-0" />
              <span>Reminder · {activeAlert.dueTime}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Dismiss reminder alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="mt-2 text-sm font-medium text-slate-900">{activeAlert.title}</p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReminders((prev) =>
                  prev.map((r) => (r.id === activeAlert.id ? { ...r, completed: true } : r)),
                );
                setActiveAlert(null);
                flashMood('celebrate', 2400);
                playChime('complete', config.soundEnabled);
              }}
              className="flex-1 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => {
                const snoozeTarget = new Date(Date.now() + 10 * 60 * 1000);
                const nextTime = `${String(snoozeTarget.getHours()).padStart(2, '0')}:${String(snoozeTarget.getMinutes()).padStart(2, '0')}`;
                setReminders((prev) =>
                  prev.map((r) =>
                    r.id === activeAlert.id
                      ? { ...r, dueTime: nextTime, snoozedUntil: snoozeTarget.getTime() }
                      : r,
                  ),
                );
                setActiveAlert(null);
              }}
              className="flex-1 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Snooze 10m
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
