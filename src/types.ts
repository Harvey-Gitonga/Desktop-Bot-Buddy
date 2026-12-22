export type NavTab = 'buddy' | 'customize' | 'schedule' | 'messages' | 'deploy';

export type RobotMood =
  | 'idle'
  | 'happy'
  | 'thinking'
  | 'talking'
  | 'wave'
  | 'alert'
  | 'sleepy'
  | 'celebrate';

export type BotCommandType =
  | 'none'
  | 'wave'
  | 'happy'
  | 'thinking'
  | 'celebrate'
  | 'sleepy'
  | 'alert'
  | 'roam_patrol'
  | 'roam_follow'
  | 'roam_corner'
  | 'dock'
  | 'switch_character';

export interface CustomCommand {
  id: string;
  trigger: string;
  label: string;
  action: BotCommandType;
  response: string;
  enabled: boolean;
}

export type RobotFinish = 'porcelain' | 'graphite' | 'titanium' | 'sage';

export type CharacterId =
  | 'kino'
  | 'sora'
  | 'neko'
  | 'kuro'
  | 'clank7'
  | 'orbit'
  | 'sunny'
  | 'spark'
  | 'talu'
  | 'aero';

export type CharacterGroup = 'Anime' | 'Cartoons' | 'Sci-Fi' | 'Bots';

export type RoamBehavior = 'patrol' | 'follow' | 'corner';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  mood?: RobotMood;
  learnedRoutine?: string;
  createdReminder?: string;
  executedCommand?: string;
}

export interface RoutineItem {
  id: string;
  title: string;
  time: string; // HH:MM 24h
  durationMinutes: number;
  days: string[];
  category: 'Focus' | 'Break' | 'Meetings' | 'Personal' | 'Health';
  source: 'learned' | 'manual';
  notes?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  dueTime: string; // HH:MM 24h
  repeat: 'Once' | 'Daily' | 'Weekdays';
  completed: boolean;
  snoozedUntil?: number;
  source: 'chat' | 'manual';
  notes?: string;
}

export type MessageChannel = 'email' | 'whatsapp';

export type ReplyTone = 'Friendly' | 'Concise' | 'Formal' | 'Busy';

export type AutoReplyPolicy = 'manual' | 'draft' | 'auto_busy';

export interface InboxMessage {
  id: string;
  channel: MessageChannel;
  sender: string;
  handle: string; // email address or phone number
  subject?: string;
  preview: string;
  body: string;
  receivedAt: string;
  unread: boolean;
  urgency: 'low' | 'normal' | 'urgent';
  status: 'needs_reply' | 'drafted' | 'replied_live' | 'queued_local';
  draftReply?: string;
  sentReply?: string;
  sentAt?: string;
  autoSendReason?: string;
}

export interface DesktopConfig {
  botName: string;
  characterId: CharacterId;
  targetOs: 'windows' | 'linux';
  finish: RobotFinish;
  customAccent: string; // empty string uses character default accent
  personality: string;
  roamBehavior: RoamBehavior;
  windowScale: number; // 180 - 340 px
  alwaysOnTop: boolean;
  launchAtStartup: boolean;
  globalHotkey: string;
  emailPolicy: AutoReplyPolicy;
  whatsappPolicy: AutoReplyPolicy;
  defaultTone: ReplyTone;
  soundEnabled: boolean;
  customCommands: CustomCommand[];
}

export interface ServerHealth {
  geminiConfigured: boolean;
  whatsappConfigured: boolean;
  emailBridgeConfigured: boolean;
  timestamp: string;
}
