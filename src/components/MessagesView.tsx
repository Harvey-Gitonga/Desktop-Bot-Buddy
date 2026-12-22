import { useState } from 'react';
import { Mail, MessageSquare, Plus, Send, Sparkles, X } from 'lucide-react';
import type {
  AutoReplyPolicy,
  InboxMessage,
  MessageChannel,
  ReplyTone,
  RoutineItem,
  ServerHealth,
} from '../types.ts';
import { formatNowHHMM } from '../data/defaults.ts';

interface MessagesViewProps {
  botName: string;
  messages: InboxMessage[];
  routines: RoutineItem[];
  emailPolicy: AutoReplyPolicy;
  whatsappPolicy: AutoReplyPolicy;
  defaultTone: ReplyTone;
  health: ServerHealth | null;
  onChangeEmailPolicy: (policy: AutoReplyPolicy) => void;
  onChangeWhatsappPolicy: (policy: AutoReplyPolicy) => void;
  onChangeTone: (tone: ReplyTone) => void;
  onUpdateMessage: (id: string, patch: Partial<InboxMessage>) => void;
  onAddMessage: (msg: InboxMessage) => void;
  onBotReact: (mood: 'thinking' | 'happy' | 'alert' | 'talking') => void;
}

const TONES: ReplyTone[] = ['Friendly', 'Concise', 'Formal', 'Busy'];

export function MessagesView({
  botName,
  messages,
  routines,
  emailPolicy,
  whatsappPolicy,
  defaultTone,
  health,
  onChangeEmailPolicy,
  onChangeWhatsappPolicy,
  onChangeTone,
  onUpdateMessage,
  onAddMessage,
  onBotReact,
}: MessagesViewProps) {
  const [channelFilter, setChannelFilter] = useState<'all' | MessageChannel>('all');
  const [selectedId, setSelectedId] = useState<string>(messages[0]?.id ?? '');
  const [isDrafting, setIsDrafting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Test incoming message fields
  const [newChannel, setNewChannel] = useState<MessageChannel>('whatsapp');
  const [newSender, setNewSender] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newBody, setNewBody] = useState('');

  const filtered = messages.filter((m) => channelFilter === 'all' || m.channel === channelFilter);
  const active = filtered.find((m) => m.id === selectedId) ?? filtered[0] ?? null;

  const generateDraft = async (msg: InboxMessage) => {
    setIsDrafting(true);
    setFeedback(null);
    onBotReact('thinking');
    try {
      const res = await fetch('/api/messages/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: msg.channel,
          sender: msg.sender,
          subject: msg.subject,
          body: msg.body,
          tone: defaultTone,
          routines,
          botName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not draft a reply.');
      }
      onUpdateMessage(msg.id, {
        draftReply: data.reply || '',
        urgency: data.urgency || msg.urgency,
        autoSendReason: data.autoSendReason || '',
        status: 'drafted',
        unread: false,
      });
      onBotReact('happy');
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to reach drafting service.',
      });
      onBotReact('alert');
    } finally {
      setIsDrafting(false);
    }
  };

  const sendReply = async (msg: InboxMessage) => {
    const text = (msg.draftReply || '').trim();
    if (!text) return;
    setIsSending(true);
    setFeedback(null);
    onBotReact('talking');
    try {
      const res = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: msg.channel,
          handle: msg.handle,
          subject: msg.subject,
          replyText: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Send failed.');
      }
      onUpdateMessage(msg.id, {
        status: data.status === 'replied_live' ? 'replied_live' : 'queued_local',
        sentReply: text,
        sentAt: formatNowHHMM(),
        unread: false,
      });
      setFeedback({
        kind: 'info',
        text:
          data.status === 'replied_live'
            ? `Sent live via ${msg.channel === 'whatsapp' ? 'WhatsApp Cloud API' : 'Email bridge'}.`
            : data.note || 'Queued in local outbox.',
      });
      onBotReact('happy');
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to dispatch reply.',
      });
      onBotReact('alert');
    } finally {
      setIsSending(false);
    }
  };

  const addIncomingTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBody.trim()) return;
    const item: InboxMessage = {
      id: `msg-${Date.now()}`,
      channel: newChannel,
      sender: newSender.trim() || (newChannel === 'whatsapp' ? 'Sam Patel' : 'Alex Rivera'),
      handle: newHandle.trim() || (newChannel === 'whatsapp' ? '+1 415 555 0144' : 'alex@example.com'),
      subject: newChannel === 'email' ? newSubject.trim() || 'Quick follow-up' : undefined,
      preview: newBody.trim().slice(0, 88),
      body: newBody.trim(),
      receivedAt: formatNowHHMM(),
      unread: true,
      urgency: 'normal',
      status: 'needs_reply',
    };
    onAddMessage(item);
    setSelectedId(item.id);
    setShowAddForm(false);
    setNewSender('');
    setNewHandle('');
    setNewSubject('');
    setNewBody('');
    onBotReact('alert');
  };

  const statusLabel = (s: InboxMessage['status']) => {
    if (s === 'replied_live') return 'Sent live';
    if (s === 'queued_local') return 'Queued locally';
    if (s === 'drafted') return 'Draft ready';
    return 'Needs reply';
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Email & WhatsApp</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Draft and review replies using your learned schedule context. Sample threads are loaded so you can test replies before linking live credentials.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showAddForm ? 'Close' : 'Add Test Message'}
        </button>
      </div>

      {/* Policies & Connection Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-slate-900 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-slate-600" />
              Email Policy
            </span>
            <span>{health?.emailBridgeConfigured ? 'Bridge connected' : 'Local outbox'}</span>
          </div>
          <select
            value={emailPolicy}
            onChange={(e) => onChangeEmailPolicy(e.target.value as AutoReplyPolicy)}
            className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="manual">Manual review only</option>
            <option value="draft">Auto-draft suggested reply</option>
            <option value="auto_busy">Auto-reply during focus blocks</option>
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-medium text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              WhatsApp Policy
            </span>
            <span>{health?.whatsappConfigured ? 'Cloud API live' : 'Local outbox'}</span>
          </div>
          <select
            value={whatsappPolicy}
            onChange={(e) => onChangeWhatsappPolicy(e.target.value as AutoReplyPolicy)}
            className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          >
            <option value="manual">Manual review only</option>
            <option value="draft">Auto-draft suggested reply</option>
            <option value="auto_busy">Auto-reply during focus blocks</option>
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-medium text-slate-900">Reply Tone</div>
          <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-100 rounded-lg">
            {TONES.map((tone) => (
              <button
                key={tone}
                type="button"
                onClick={() => onChangeTone(tone)}
                className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  defaultTone === tone
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tone}
              </button>
            ))}
          </div>
        </div>
      </section>

      {showAddForm && (
        <form onSubmit={addIncomingTest} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Add a sample incoming message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value as MessageChannel)}
              className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
            </select>
            <input
              type="text"
              value={newSender}
              onChange={(e) => setNewSender(e.target.value)}
              placeholder="Sender name"
              className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              placeholder={newChannel === 'email' ? 'sender@domain.com' : '+1 415 555 0144'}
              className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            />
            {newChannel === 'email' && (
              <input
                type="text"
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Email subject"
                className="h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              />
            )}
          </div>
          <textarea
            rows={2}
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="Paste an incoming message to test Kino's drafted reply..."
            className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!newBody.trim()}
              className="px-4 py-2 text-xs font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Add to Inbox
            </button>
          </div>
        </form>
      )}

      {/* Split Inbox & Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-100 flex items-center gap-1 bg-slate-50/70">
            {(['all', 'email', 'whatsapp'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setChannelFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap shrink-0 ${
                  channelFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'email' ? 'Email' : 'WhatsApp'}
              </button>
            ))}
          </div>
          <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No messages in this channel.</div>
            ) : (
              filtered.map((m) => {
                const isActive = active?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(m.id);
                      setFeedback(null);
                      if (m.unread) onUpdateMessage(m.id, { unread: false });
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${
                      isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 truncate">{m.sender}</span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {m.receivedAt}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      {m.channel === 'email' ? 'Email' : 'WhatsApp'}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {statusLabel(m.status)}
                      {m.urgency === 'urgent' ? ' · Urgent' : ''}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {m.subject ? `${m.subject} — ${m.preview}` : m.preview}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
          {!active ? (
            <div className="py-16 text-center text-sm text-slate-500">Select a message to draft a reply.</div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-slate-900 truncate">
                      {active.subject || active.sender}
                    </h2>
                    <div className="mt-1 text-xs text-slate-500">
                      <span>{active.sender}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-mono">{active.handle}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{active.channel === 'email' ? 'Email' : 'WhatsApp'}</span>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                    {statusLabel(active.status)}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {active.body}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="draft-textarea" className="text-xs font-semibold text-slate-800">
                      Suggested Reply ({defaultTone})
                    </label>
                    <button
                      type="button"
                      onClick={() => generateDraft(active)}
                      disabled={isDrafting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      {isDrafting ? 'Drafting...' : active.draftReply ? 'Regenerate Draft' : 'Draft Reply'}
                    </button>
                  </div>

                  <textarea
                    id="draft-textarea"
                    rows={5}
                    value={active.draftReply ?? active.sentReply ?? ''}
                    onChange={(e) => onUpdateMessage(active.id, { draftReply: e.target.value })}
                    placeholder="Click Draft Reply to generate a schedule-aware response, or type your own..."
                    className="w-full p-3.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
                  />

                  {active.autoSendReason && (
                    <p className="text-xs text-slate-500">{active.autoSendReason}</p>
                  )}
                </div>

                {feedback && (
                  <div
                    className={`p-3 rounded-xl text-xs border ${
                      feedback.kind === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500 font-mono">
                  Webhook: /api/messages/webhook/whatsapp
                </span>
                <button
                  type="button"
                  onClick={() => sendReply(active)}
                  disabled={isSending || !(active.draftReply || '').trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSending
                    ? 'Sending...'
                    : active.channel === 'whatsapp'
                      ? 'Send WhatsApp Reply'
                      : 'Send Email Reply'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
