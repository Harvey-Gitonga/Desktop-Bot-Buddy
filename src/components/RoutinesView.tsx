import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { RoutineItem } from '../types.ts';

interface RoutinesViewProps {
  botName: string;
  routines: RoutineItem[];
  onAdd: (item: Omit<RoutineItem, 'id'>) => void;
  onDelete: (id: string) => void;
}

const CATEGORIES: Array<RoutineItem['category']> = ['Focus', 'Break', 'Meetings', 'Personal', 'Health'];
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function minutesFromHHMM(time: string): number {
  const [h, m] = time.split(':').map((n) => Number(n) || 0);
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function RoutinesView({ botName, routines, onAdd, onDelete }: RoutinesViewProps) {
  const [filter, setFilter] = useState<'All' | RoutineItem['category']>('All');
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [duration, setDuration] = useState(45);
  const [category, setCategory] = useState<RoutineItem['category']>('Focus');
  const [notes, setNotes] = useState('');

  const sorted = [...routines]
    .filter((r) => filter === 'All' || r.category === filter)
    .sort((a, b) => minutesFromHHMM(a.time) - minutesFromHHMM(b.time));

  const learnedCount = routines.filter((r) => r.source === 'learned').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      title: title.trim(),
      time,
      durationMinutes: Math.max(5, Math.min(480, Number(duration) || 30)),
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      category,
      source: 'manual',
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setNotes('');
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Daily Routines</h1>
          <p className="mt-1 text-sm text-slate-600 max-w-xl">
            {botName} uses these recurring patterns to pick good moments for break reminders and smarter away replies on Email and WhatsApp.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
          {routines.length} routines · {learnedCount} learned from chat
        </div>
      </div>

      {/* 06:00 - 22:00 Day Rhythm Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">Typical Day Rhythm</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">06:00 – 22:00</span>
        </div>
        <div className="relative h-12 rounded-xl bg-slate-100 overflow-hidden">
          {[6, 10, 14, 18, 22].map((hr) => {
            const pct = ((hr - 6) / 16) * 100;
            return (
              <div
                key={hr}
                style={{ left: `${pct}%` }}
                className="absolute top-0 bottom-0 border-l border-slate-200/90"
              />
            );
          })}
          {routines.map((r) => {
            const startMin = minutesFromHHMM(r.time);
            const leftPct = Math.max(0, Math.min(98, ((startMin - 360) / 960) * 100));
            const widthPct = Math.max(2.4, Math.min(100 - leftPct, (r.durationMinutes / 960) * 100));
            const barColor =
              r.category === 'Focus'
                ? 'bg-blue-600'
                : r.category === 'Health'
                  ? 'bg-emerald-600'
                  : r.category === 'Meetings'
                    ? 'bg-amber-500'
                    : 'bg-slate-700';
            return (
              <div
                key={r.id}
                title={`${r.time} · ${r.title} (${r.durationMinutes} min)`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className={`absolute top-2 bottom-2 rounded-md ${barColor} opacity-90 hover:opacity-100 transition-opacity`}
              />
            );
          })}
        </div>
        <div className="flex justify-between mt-2 text-[11px] text-slate-400 font-mono tabular-nums">
          <span>06:00</span>
          <span>10:00</span>
          <span>14:00</span>
          <span>18:00</span>
          <span>22:00</span>
        </div>
      </section>

      {/* Teach / Add Routine Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Add a daily habit</h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Afternoon coding sprint or tea break"
            className="sm:col-span-5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="sm:col-span-2 h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <input
            type="number"
            min={5}
            max={480}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            aria-label="Duration in minutes"
            className="sm:col-span-2 h-10 px-3 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as RoutineItem['category'])}
            className="sm:col-span-2 h-10 px-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!title.trim()}
            className="sm:col-span-1 h-10 flex items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors disabled:opacity-40"
            aria-label="Add routine"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note for auto-reply context (e.g. 'Reply that I will check after 11 AM')"
          className="mt-3 w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
        />
      </form>

      {/* Filter Bar & List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-xl w-fit">
          {(['All', ...CATEGORIES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {sorted.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No routines in this category yet. Add one above or mention your schedule in chat.
            </div>
          ) : (
            sorted.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50/70 transition-colors">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-16 shrink-0 pt-0.5 font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {item.time}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-slate-900">{item.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.days.length === ALL_DAYS.length ? 'Every day' : item.days.join(', ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.source === 'learned' ? 'Learned from chat' : 'Added manually'}</span>
                    </div>
                    {item.notes && <p className="mt-1.5 text-xs text-slate-600">{item.notes}</p>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  aria-label={`Remove ${item.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
