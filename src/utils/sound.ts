let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playChime(kind: 'greet' | 'reminder' | 'message' | 'tap' | 'complete', enabled = true): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (freqStart: number, freqEnd: number, start: number, dur: number, gainPeak: number, type: OscillatorType = 'sine') => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  };

  if (kind === 'greet') {
    tone(523.25, 659.25, now, 0.12, 0.06, 'triangle');
    tone(659.25, 783.99, now + 0.11, 0.16, 0.055, 'triangle');
  } else if (kind === 'reminder') {
    tone(587.33, 587.33, now, 0.14, 0.07, 'sine');
    tone(880, 880, now + 0.15, 0.22, 0.065, 'sine');
    tone(1046.5, 1046.5, now + 0.34, 0.28, 0.05, 'triangle');
  } else if (kind === 'message') {
    tone(440, 587.33, now, 0.1, 0.05, 'sine');
    tone(587.33, 659.25, now + 0.09, 0.12, 0.045, 'sine');
  } else if (kind === 'tap') {
    tone(640, 860, now, 0.08, 0.04, 'triangle');
  } else if (kind === 'complete') {
    tone(523.25, 783.99, now, 0.14, 0.05, 'sine');
  }
}
