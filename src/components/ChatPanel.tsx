import { useEffect, useRef, useState } from 'react';
import { ArrowUp, CalendarCheck, Repeat, X, Zap } from 'lucide-react';
import type { ChatMessage } from '../types.ts';

interface ChatPanelProps {
  botName: string;
  messages: ChatMessage[];
  isSending: boolean;
  error: string | null;
  onSend: (text: string) => void;
  onDismissError: () => void;
  onClose?: () => void;
}

const STARTER_PROMPTS = [
  'Follow my cursor',
  'Switch to Sora',
  'I usually start coding at 9:00 AM',
  'Remind me to stretch at 16:30',
];

export function ChatPanel({
  botName,
  messages,
  isSending,
  error,
  onSend,
  onDismissError,
  onClose,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const submit = (text?: string) => {
    const val = (text ?? draft).trim();
    if (!val || isSending) return;
    setDraft('');
    onSend(val);
  };

  return (
    <aside className="flex flex-col h-full bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 truncate">Chat with {botName}</h2>
          <p className="text-xs text-slate-500">Runs commands, learns habits & sets reminders</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Hide chat panel"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[88%] px-3.5 py-2.5 text-sm leading-relaxed rounded-2xl ${
                  isUser
                    ? 'bg-slate-900 text-white rounded-br-sm'
                    : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>

              {(msg.executedCommand || msg.learnedRoutine || msg.createdReminder) && (
                <div className="mt-1.5 flex flex-col gap-1 text-xs text-slate-600">
                  {msg.executedCommand && (
                    <div className="flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Command run: {msg.executedCommand}</span>
                    </div>
                  )}
                  {msg.learnedRoutine && (
                    <div className="flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Learned habit: {msg.learnedRoutine}</span>
                    </div>
                  )}
                  {msg.createdReminder && (
                    <div className="flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Reminder set: {msg.createdReminder}</span>
                    </div>
                  )}
                </div>
              )}

              <span className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">{msg.timestamp}</span>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start">
            <div className="px-3.5 py-2.5 bg-slate-100 rounded-2xl rounded-bl-sm text-sm text-slate-500">
              Thinking...
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={onDismissError}
              className="text-red-500 hover:text-red-800 shrink-0 font-medium"
            >
              Dismiss
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="px-4 pt-2 pb-3 border-t border-slate-200/80 bg-slate-50/70">
        {messages.length <= 2 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {STARTER_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => submit(p)}
                disabled={isSending}
                className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Talk to ${botName} or set a reminder...`}
            className="flex-1 h-10 px-3.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Send message"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}
