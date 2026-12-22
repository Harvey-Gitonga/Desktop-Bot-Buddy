import type { ChatMessage, DesktopConfig, InboxMessage, ReminderItem, RoutineItem } from '../types.ts';

export const DEFAULT_CONFIG: DesktopConfig = {
  botName: 'Kino',
  characterId: 'kino',
  targetOs: 'windows',
  finish: 'porcelain',
  customAccent: '',
  personality: 'Warm, witty, concise, and genuinely helpful desktop companion.',
  roamBehavior: 'patrol',
  windowScale: 240,
  alwaysOnTop: true,
  launchAtStartup: true,
  globalHotkey: 'Ctrl+Shift+K',
  emailPolicy: 'draft',
  whatsappPolicy: 'draft',
  defaultTone: 'Friendly',
  soundEnabled: true,
  customCommands: [
    {
      id: 'cmd-1',
      trigger: 'say hi',
      label: 'Wave & Greet',
      action: 'wave',
      response: 'Hey there! Ready whenever you are.',
      enabled: true,
    },
    {
      id: 'cmd-2',
      trigger: 'follow me',
      label: 'Follow Cursor',
      action: 'roam_follow',
      response: 'Locked on your cursor! I will glide along with you.',
      enabled: true,
    },
    {
      id: 'cmd-3',
      trigger: 'patrol',
      label: 'Patrol Screen',
      action: 'roam_patrol',
      response: 'Switching to screen patrol mode.',
      enabled: true,
    },
    {
      id: 'cmd-4',
      trigger: 'break time',
      label: 'Stretch Celebration',
      action: 'celebrate',
      response: 'Break time! Stand up, roll your shoulders, and grab some water.',
      enabled: true,
    },
    {
      id: 'cmd-5',
      trigger: 'nap mode',
      label: 'Rest Quietly',
      action: 'sleepy',
      response: 'Parking quietly in rest mode. Tap me when you need me.',
      enabled: true,
    },
  ],
};

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-1',
    role: 'assistant',
    text: "Hey! I'm Kino, your 3D desktop buddy. Tell me about your daily routine so I can learn your rhythm, ask me to set reminders, or click Roam Screen to let me glide around while you work.",
    timestamp: '08:00',
    mood: 'wave',
  },
];

export const INITIAL_ROUTINES: RoutineItem[] = [
  {
    id: 'rt-1',
    title: 'Morning coffee & inbox triage',
    time: '08:30',
    durationMinutes: 30,
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    category: 'Personal',
    source: 'learned',
    notes: 'Good window to auto-draft replies for overnight emails.',
  },
  {
    id: 'rt-2',
    title: 'Deep engineering focus block',
    time: '09:30',
    durationMinutes: 120,
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    category: 'Focus',
    source: 'learned',
    notes: 'Hold non-urgent WhatsApp pings and suggest polite busy replies.',
  },
  {
    id: 'rt-3',
    title: 'Standup & team check-in',
    time: '11:30',
    durationMinutes: 20,
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    category: 'Meetings',
    source: 'manual',
  },
  {
    id: 'rt-4',
    title: 'Short walk & posture reset',
    time: '15:00',
    durationMinutes: 15,
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    category: 'Health',
    source: 'learned',
    notes: 'Gentle screen roam reminder to step away from the desk.',
  },
];

export const INITIAL_REMINDERS: ReminderItem[] = [
  {
    id: 'rm-1',
    title: 'Review pull requests before lunch',
    dueTime: '12:15',
    repeat: 'Weekdays',
    completed: false,
    source: 'manual',
  },
  {
    id: 'rm-2',
    title: 'Drink a glass of water & stretch shoulders',
    dueTime: '14:30',
    repeat: 'Daily',
    completed: false,
    source: 'chat',
  },
  {
    id: 'rm-3',
    title: 'Send weekly status email summary',
    dueTime: '17:00',
    repeat: 'Weekdays',
    completed: false,
    source: 'manual',
  },
];

export const INITIAL_INBOX: InboxMessage[] = [
  {
    id: 'msg-1',
    channel: 'email',
    sender: 'Nadia Okafor',
    handle: 'nadia@northstarlabs.io',
    subject: 'Quick sync on the Linux build installer?',
    preview: 'Hey — are you free for 15 minutes tomorrow morning to check the AppImage script?',
    body: 'Hey,\n\nWe wrapped up testing the Ubuntu 24.04 package and everything runs smoothly. Are you free for 15 minutes tomorrow morning around 10:00 AM to check the AppImage autostart script before we share it with the team?\n\nBest,\nNadia',
    receivedAt: '09:42',
    unread: true,
    urgency: 'normal',
    status: 'needs_reply',
  },
  {
    id: 'msg-2',
    channel: 'whatsapp',
    sender: 'David Kim',
    handle: '+1 415 555 0198',
    preview: 'Are we still grabbing coffee after 5 today?',
    body: 'Hey! Are we still grabbing coffee after 5 today? Let me know if you want to push it to 5:30.',
    receivedAt: '10:08',
    unread: true,
    urgency: 'low',
    status: 'needs_reply',
  },
  {
    id: 'msg-3',
    channel: 'email',
    sender: 'Tomasz Nowak',
    handle: 'tomasz@cloudgrid.dev',
    subject: 'Webhook verification token updated',
    preview: 'Just rotated the staging WhatsApp webhook endpoint secret for testing.',
    body: 'Hi,\n\nJust rotated the staging WhatsApp webhook endpoint secret. Please let me know once your local listener confirms the new verification challenge so I can mark the checklist item complete.\n\nThanks,\nTomasz',
    receivedAt: '11:19',
    unread: false,
    urgency: 'urgent',
    status: 'needs_reply',
  },
];

export function formatNowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
