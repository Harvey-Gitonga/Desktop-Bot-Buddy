import { useState } from 'react';
import { Bell, Check, Clock, Plus, Trash2 } from 'lucide-react';
import type { ReminderItem } from '../types.ts';

interface RemindersViewProps {
  botName: string;
  reminders: ReminderItem[];
  onAdd: (item: Omit<ReminderItem, 'id'>) => void;
  onToggleComplete: (id: string) => void;
  onSnooze: (id: string) => void;
  onDelete: (id: string) => void;
  onTriggerAlert: (item: ReminderItem) => void;
}

export function RemindersView({
  botName,
  reminders,
  onAdd,
  onToggleComplete,
  onSnooze,
  onDelete,
  onTriggerAlert,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<'active' | 'completed'>('active');
  const [title, setTitle] = useState('');
  const [dueTime, setDueTime] = useState('16:00');
  const [repeat, setRepeat] = useState<ReminderItem['repeat']>('Once');
  const [notifState, setNotifState] = useState<string>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  const visible = [...reminders]
    .filter((r) => (filter === 'active' ? !r.completed : r.completed))
    .sort((a, b) => a.dueTime.localeCompare(b.dueTime));

  const activeCount = reminders.filter((r) => !r.completed).length;

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotifState(result);
    } catch {
      setNotifState('denied');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      title: title.trim(),
      dueTime,
      repeat,
      completed: false,
      source: 'manual',
    });
    setTitle('');
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Reminders</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-xl">
            When a reminder comes due, {botName} switches into alert mode, plays a soft chime, and pops onto your screen.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {notifState !== 'granted' && notifState !== 'unsupported' && (
            <button
              type="button"
              onClick={requestNotifications}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Enable OS Alerts
            </button>
          )}
          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            {activeCount} upcoming
          </span>
        </div>
      </div>

      {/* Quick add bar */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What should I remind you about?"
            className="sm:col-span-6 h-10 px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="sm:col-span-2 h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <select
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as ReminderItem['repeat'])}
            className="sm:col-span-3 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          >
            <option value="Once">Once</option>
            <option value="Daily">Daily</option>
            <option value="Weekdays">Weekdays</option>
          </select>
          <button
            type="submit"
            disabled={!title.trim()}
            className="sm:col-span-1 h-10 flex items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors disabled:opacity-40"
            aria-label="Add reminder"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Filter & list */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-xl">
            <button
              type="button"
              onClick={() => setFilter('active')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'active'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setFilter('completed')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === 'completed'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Completed
            </button>
          </div>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => {
                const first = reminders.find((r) => !r.completed);
                if (first) onTriggerAlert(first);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              Test Alert
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {visible.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {filter === 'active'
                ? 'All caught up. Add a reminder above or tell Kino in chat.'
                : 'No completed reminders yet.'}
            </div>
          ) : (
            visible.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/70 transition-colors">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleComplete(item.id)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                      item.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 bg-white hover:border-blue-600'
                    }`}
                    aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {item.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium truncate ${
                        item.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{item.dueTime}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.repeat}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.source === 'chat' ? 'Created in chat' : 'Manual'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!item.completed && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTriggerAlert(item)}
                        className="p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                        title="Preview alert animation"
                        aria-label={`Preview alert for ${item.title}`}
                      >
                        <Bell className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSnooze(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                        title="Snooze 10 min"
                        aria-label={`Snooze ${item.title}`}
                      >
                        <Clock className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
