import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { CHARACTER_GROUPS, CHARACTERS, type CharacterSpec } from '../data/characters.ts';
import type { CharacterGroup, CharacterId } from '../types.ts';

interface CharacterGalleryProps {
  selectedId: CharacterId;
  onSelect: (spec: CharacterSpec) => void;
  onClose: () => void;
}

function CharacterPortrait({ id }: { id: CharacterId }) {
  if (id === 'sora') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M22 34 L60 44 L98 34 L60 52 Z" fill="#fbbf24" />
        <rect x="30" y="34" width="60" height="42" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2.5" />
        <rect x="37" y="42" width="46" height="26" rx="9" fill="#0b1326" />
        <circle cx="49" cy="54" r="7" fill="#38bdf8" />
        <circle cx="71" cy="54" r="7" fill="#38bdf8" />
        <circle cx="47" cy="51" r="2.2" fill="#fff" />
        <circle cx="69" cy="51" r="2.2" fill="#fff" />
        <path d="M60 28 L66 39 L60 44 L54 39 Z" fill="#ef4444" />
        <rect x="44" y="78" width="32" height="16" rx="6" fill="#2563eb" />
      </svg>
    );
  }
  if (id === 'neko') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M30 38 L40 14 L54 36 Z" fill="#fff5f8" stroke="#f9a8d4" strokeWidth="2" />
        <path d="M90 38 L80 14 L66 36 Z" fill="#fff5f8" stroke="#f9a8d4" strokeWidth="2" />
        <path d="M36 35 L42 22 L49 35 Z" fill="#f9a8d4" />
        <path d="M84 35 L78 22 L71 35 Z" fill="#f9a8d4" />
        <rect x="28" y="34" width="64" height="42" rx="15" fill="#fff5f8" stroke="#f9a8d4" strokeWidth="2.5" />
        <rect x="35" y="42" width="50" height="26" rx="10" fill="#1c1226" />
        <ellipse cx="48" cy="54" rx="6" ry="7" fill="#f472b6" />
        <ellipse cx="72" cy="54" rx="6" ry="7" fill="#f472b6" />
        <circle cx="46" cy="51" r="2.2" fill="#fff" />
        <circle cx="70" cy="51" r="2.2" fill="#fff" />
        <path d="M55 62 Q58 66 60 62 Q62 66 65 62" fill="none" stroke="#f472b6" strokeWidth="2" />
        <circle cx="60" cy="81" r="6" fill="#fbbf24" />
      </svg>
    );
  }
  if (id === 'kuro') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M12 42 L60 14 L108 42 Z" fill="#1f2937" stroke="#0f172a" strokeWidth="2" />
        <rect x="36" y="42" width="48" height="32" rx="10" fill="#272f3d" stroke="#475569" strokeWidth="2" />
        <rect x="42" y="49" width="36" height="18" rx="6" fill="#090f1d" />
        <path d="M45 55 L56 59 L54 62 L46 58 Z" fill="#f87171" />
        <path d="M75 55 L64 59 L66 62 L74 58 Z" fill="#f87171" />
        <rect x="36" y="76" width="48" height="14" rx="7" fill="#991b1b" />
      </svg>
    );
  }
  if (id === 'clank7') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <line x1="60" y1="8" x2="60" y2="24" stroke="#64748b" strokeWidth="3" />
        <circle cx="60" cy="8" r="4.5" fill="#facc15" />
        <path d="M36 42 A24 22 0 0 1 84 42 L84 74 L36 74 Z" fill="#94a3b8" stroke="#475569" strokeWidth="2.5" />
        <rect x="31" y="42" width="58" height="20" rx="8" fill="#1e293b" />
        <rect x="36" y="46" width="21" height="12" rx="4" fill="#fef9c3" />
        <rect x="63" y="46" width="21" height="12" rx="4" fill="#fef9c3" />
        <rect x="44" y="49" width="5" height="5" fill="#090f1d" />
        <rect x="71" y="49" width="5" height="5" fill="#090f1d" />
        <rect x="43" y="65" width="34" height="7" rx="3" fill="#fef9c3" stroke="#475569" strokeWidth="1.5" />
        <rect x="38" y="78" width="44" height="16" rx="4" fill="#8899aa" stroke="#475569" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'orbit') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M62 22 C88 18 98 44 92 70" fill="none" stroke="#7c3aed" strokeWidth="14" strokeLinecap="round" />
        <circle cx="58" cy="48" r="26" fill="#f8e6d8" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M32 45 A26 24 0 0 1 84 45" fill="#7c3aed" />
        <ellipse cx="58" cy="50" rx="16" ry="11" fill="#fff" stroke="#111827" strokeWidth="2.5" />
        <circle cx="58" cy="50" r="5" fill="#0f172a" />
        <circle cx="56" cy="48" r="1.8" fill="#fff" />
        <path d="M50 67 Q58 71 66 67" fill="none" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="40" y="76" width="36" height="18" rx="7" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'sunny') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M48 20 Q56 8 64 20" fill="none" stroke="#1f2937" strokeWidth="2.5" />
        <path d="M56 22 Q64 10 72 22" fill="none" stroke="#1f2937" strokeWidth="2.5" />
        <rect x="36" y="18" width="48" height="60" rx="22" fill="#fdd835" stroke="#ca8a04" strokeWidth="2" />
        <circle cx="50" cy="45" r="11" fill="#fff" stroke="#111827" strokeWidth="2.5" />
        <circle cx="70" cy="45" r="11" fill="#fff" stroke="#111827" strokeWidth="2.5" />
        <circle cx="50" cy="45" r="2.8" fill="#111827" />
        <circle cx="70" cy="45" r="2.8" fill="#111827" />
        <ellipse cx="60" cy="64" rx="18" ry="11" fill="#d2b48c" stroke="#111827" strokeWidth="2" />
        <path d="M50 65 Q60 72 70 65" fill="none" stroke="#111827" strokeWidth="2.5" />
        <rect x="36" y="78" width="48" height="16" rx="6" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      </svg>
    );
  }
  if (id === 'spark') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <polygon points="60,8 69,24 85,18 82,34 98,38 84,48 89,64 60,54 31,64 36,48 22,38 38,34 35,18 51,24" fill="#fdd835" stroke="#ca8a04" strokeWidth="1.5" />
        <circle cx="60" cy="52" r="24" fill="#fdd835" />
        <circle cx="50" cy="49" r="10" fill="#fff" stroke="#111827" strokeWidth="2.5" />
        <circle cx="70" cy="49" r="10" fill="#fff" stroke="#111827" strokeWidth="2.5" />
        <circle cx="50" cy="49" r="2.5" fill="#111827" />
        <circle cx="70" cy="49" r="2.5" fill="#111827" />
        <path d="M51 64 Q60 70 69 64" fill="none" stroke="#111827" strokeWidth="2.5" />
        <rect x="40" y="78" width="40" height="16" rx="6" fill="#f97316" />
        <circle cx="48" cy="77" r="3" fill="#fff" />
        <circle cx="56" cy="79" r="3" fill="#fff" />
        <circle cx="64" cy="79" r="3" fill="#fff" />
        <circle cx="72" cy="77" r="3" fill="#fff" />
      </svg>
    );
  }
  if (id === 'talu') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <path d="M36 44 L14 34 L34 56 Z" fill="#257091" />
        <path d="M84 44 L106 34 L86 56 Z" fill="#257091" />
        <ellipse cx="60" cy="48" rx="25" ry="28" fill="#2b7ea1" />
        <ellipse cx="49" cy="47" rx="8" ry="6" fill="#eab308" stroke="#0f172a" strokeWidth="1.5" />
        <ellipse cx="71" cy="47" rx="8" ry="6" fill="#eab308" stroke="#0f172a" strokeWidth="1.5" />
        <circle cx="49" cy="47" r="3" fill="#0f172a" />
        <circle cx="71" cy="47" r="3" fill="#0f172a" />
        <circle cx="42" cy="59" r="1.8" fill="#a5f3fc" />
        <circle cx="47" cy="63" r="1.8" fill="#a5f3fc" />
        <circle cx="78" cy="59" r="1.8" fill="#a5f3fc" />
        <circle cx="73" cy="63" r="1.8" fill="#a5f3fc" />
        <circle cx="60" cy="29" r="2" fill="#a5f3fc" />
        <rect x="44" y="76" width="32" height="18" rx="7" fill="#257091" />
      </svg>
    );
  }
  if (id === 'aero') {
    return (
      <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
        <line x1="28" y1="88" x2="94" y2="18" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
        <circle cx="60" cy="48" r="25" fill="#f3d2b3" stroke="#d4a373" strokeWidth="2" />
        <path d="M55 23 L65 23 L65 38 L70 38 L60 47 L50 38 L55 38 Z" fill="#0ea5e9" />
        <circle cx="49" cy="53" r="5" fill="#334155" />
        <circle cx="71" cy="53" r="5" fill="#334155" />
        <circle cx="47.5" cy="51" r="1.8" fill="#fff" />
        <circle cx="69.5" cy="51" r="1.8" fill="#fff" />
        <path d="M52 64 Q60 69 68 64" fill="none" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="38" y="74" width="44" height="20" rx="8" fill="#facc15" />
        <path d="M40 76 L80 92" stroke="#ea580c" strokeWidth="9" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 100" className="w-full h-full" aria-hidden="true">
      <line x1="42" y1="22" x2="46" y2="34" stroke="#64748b" strokeWidth="3" />
      <line x1="78" y1="22" x2="74" y2="34" stroke="#64748b" strokeWidth="3" />
      <circle cx="42" cy="20" r="4" fill="#38bdf8" />
      <circle cx="78" cy="20" r="4" fill="#38bdf8" />
      <rect x="28" y="34" width="64" height="42" rx="16" fill="#f1f4f8" stroke="#cbd5e1" strokeWidth="2.5" />
      <rect x="35" y="42" width="50" height="26" rx="10" fill="#090f1d" />
      <rect x="44" y="49" width="11" height="12" rx="4" fill="#38bdf8" />
      <rect x="65" y="49" width="11" height="12" rx="4" fill="#38bdf8" />
      <rect x="44" y="78" width="32" height="16" rx="6" fill="#cbd5e1" />
    </svg>
  );
}

export function CharacterGallery({ selectedId, onSelect, onClose }: CharacterGalleryProps) {
  const [group, setGroup] = useState<'All' | CharacterGroup>('All');
  const visible = CHARACTERS.filter((c) => group === 'All' || c.group === group);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a 3D character"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Choose Your Character</h2>
            <p className="text-xs text-slate-500">
              10 animated 3D companions inspired by anime, classic cartoons, retro sci-fi, and elemental worlds
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="Close character picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {CHARACTER_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  group === g
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 pt-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((spec) => {
            const active = spec.id === selectedId;
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => {
                  onSelect(spec);
                  onClose();
                }}
                className={`text-left rounded-2xl border p-3.5 transition-all flex flex-col gap-3 ${
                  active
                    ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/15'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                <div
                  className="h-28 rounded-xl flex items-center justify-center p-2 relative overflow-hidden"
                  style={{ backgroundColor: spec.previewBg }}
                >
                  <CharacterPortrait id={spec.id} />
                  {active && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{spec.name}</span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">{spec.style}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{spec.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
