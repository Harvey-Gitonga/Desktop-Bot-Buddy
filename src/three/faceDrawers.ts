import * as THREE from 'three';
import type { CharacterId, RobotMood } from '../types.ts';

export interface FaceDrawOptions {
  characterId: CharacterId;
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  mood: RobotMood;
  time: number;
  blink: number;
  lookX: number;
  lookY: number;
  accent: string;
}

function drawAnimeEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  irisColor: string,
  blink: number,
  lookX: number,
  lookY: number,
  isHappy: boolean,
  isSleepy: boolean,
  slanted = false,
) {
  ctx.save();
  if (isHappy) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 12, w * 0.44, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (isSleepy) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - 6, w * 0.42, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const bh = Math.max(8, h * (1 - blink));
  // Outer sclera
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.5, bh * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip inside sclera for iris & glint
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.5, bh * 0.5, 0, 0, Math.PI * 2);
  ctx.clip();

  const ix = cx + lookX * 14;
  const iy = cy + lookY * 10;
  const grad = ctx.createRadialGradient(ix, iy - bh * 0.12, 4, ix, iy, w * 0.38);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, irisColor);
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(ix, iy, w * 0.33, bh * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep pupil
  ctx.fillStyle = '#090f1d';
  ctx.beginPath();
  ctx.ellipse(ix, iy, w * 0.16, bh * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dual anime sparkle highlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ix - w * 0.14, iy - bh * 0.18, 10, 0, Math.PI * 2);
  ctx.arc(ix + w * 0.12, iy + bh * 0.14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thick upper anime lash arc
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = slanted ? 14 : 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (slanted) {
    ctx.moveTo(cx - w * 0.52, cy - bh * 0.28);
    ctx.quadraticCurveTo(cx, cy - bh * 0.54, cx + w * 0.52, cy - bh * 0.12);
  } else {
    ctx.arc(cx, cy + 4, w * 0.52, Math.PI * 1.12, Math.PI * 1.88);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCharacterFace(opts: FaceDrawOptions): void {
  const { characterId, ctx, canvas, texture, mood, time, blink, lookX, lookY, accent } = opts;
  const w = canvas.width;
  const h = canvas.height;
  const ox = THREE.MathUtils.clamp(lookX, -1, 1) * 24;
  const oy = THREE.MathUtils.clamp(lookY, -1, 1) * 14;
  const isHappy = mood === 'happy' || mood === 'celebrate' || mood === 'wave';
  const isSleepy = mood === 'sleepy';
  const isTalking = mood === 'talking';
  const isThinking = mood === 'thinking';
  const isAlert = mood === 'alert';

  if (characterId === 'clank7') {
    // Classic Futurama-inspired binocular recessed dark visor with yellow glowing square-pupil eyes
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);

    const ey = h * 0.5;
    const eyeW = 152;
    const eyeH = 148 * (1 - blink * 0.85);
    const drawBenderEye = (cx: number) => {
      ctx.fillStyle = isAlert ? '#fef08a' : '#fef9c3';
      ctx.beginPath();
      ctx.roundRect(cx - eyeW / 2, ey - eyeH / 2, eyeW, Math.max(12, eyeH), 34);
      ctx.fill();

      if (blink < 0.7) {
        const ps = isAlert ? 44 : isThinking ? 28 : 34;
        ctx.fillStyle = '#090f1d';
        ctx.beginPath();
        ctx.roundRect(cx + ox * 1.15 - ps / 2, ey + oy * 0.9 - ps / 2, ps, ps, 5);
        ctx.fill();
      }

      if (isHappy) {
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(cx - eyeW / 2, ey + eyeH * 0.16, eyeW, eyeH * 0.4);
      } else if (isSleepy) {
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(cx - eyeW / 2, ey - eyeH / 2, eyeW, eyeH * 0.56);
      }
    };
    drawBenderEye(w * 0.31);
    drawBenderEye(w * 0.69);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    texture.needsUpdate = true;
    return;
  }

  if (characterId === 'orbit') {
    // Retro sci-fi single expressive cyclops eye on soft fair face canvas
    ctx.fillStyle = '#f8e6d8';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.46;
    const ew = 220;
    const eh = Math.max(14, 146 * (1 - blink));

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (blink < 0.72 && !isSleepy) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, ew / 2 - 4, eh / 2 - 4, 0, 0, Math.PI * 2);
      ctx.clip();

      const px = cx + ox * 1.4;
      const py = cy + oy * 1.1;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, py, isHappy ? 34 : 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 12, py - 14, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sweeping eyelashes
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - eh * 0.44);
    ctx.lineTo(cx - 94, cy - eh * 0.62);
    ctx.moveTo(cx - 32, cy - eh * 0.5);
    ctx.lineTo(cx - 42, cy - eh * 0.7);
    ctx.moveTo(cx + 32, cy - eh * 0.5);
    ctx.lineTo(cx + 42, cy - eh * 0.7);
    ctx.moveTo(cx + 72, cy - eh * 0.44);
    ctx.lineTo(cx + 94, cy - eh * 0.62);
    ctx.stroke();

    // Determined / smiling lip mouth
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (isTalking) {
      ctx.fillStyle = '#581c1c';
      ctx.ellipse(cx, h * 0.82, 28, 12 + Math.abs(Math.sin(time * 13)) * 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isHappy) {
      ctx.arc(cx, h * 0.76, 34, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    } else {
      ctx.moveTo(cx - 30, h * 0.82);
      ctx.quadraticCurveTo(cx, h * (isThinking ? 0.8 : 0.84), cx + 30, h * 0.82);
      ctx.stroke();
    }
    texture.needsUpdate = true;
    return;
  }

  if (characterId === 'sunny' || characterId === 'spark') {
    // Classic bold yellow cartoon face (Simpsons-inspired)
    ctx.fillStyle = '#fdd835';
    ctx.fillRect(0, 0, w, h);

    const lx = w * 0.36;
    const rx = w * 0.64;
    const ey = h * 0.44;
    const r = 74;

    // Two big touching white cartoon eyes
    const drawYellowEye = (cx: number) => {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(cx, ey, r, Math.max(10, r * (1 - blink)), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (blink < 0.72 && !isSleepy) {
        const px = cx + ox * 0.85;
        const py = ey + oy * 0.75;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(px, py, isAlert ? 11 : 14, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isSleepy) {
        ctx.fillStyle = '#fdd835';
        ctx.fillRect(cx - r, ey - r, r * 2, r * 0.92);
        ctx.beginPath();
        ctx.moveTo(cx - r, ey - r * 0.08);
        ctx.lineTo(cx + r, ey - r * 0.08);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawYellowEye(lx);
    drawYellowEye(rx);

    // Cute eyelashes for Spark
    if (characterId === 'spark') {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const cx = side < 0 ? lx : rx;
        ctx.beginPath();
        ctx.moveTo(cx + side * 46, ey - 58);
        ctx.lineTo(cx + side * 66, ey - 78);
        ctx.moveTo(cx + side * 16, ey - 70);
        ctx.lineTo(cx + side * 24, ey - 94);
        ctx.stroke();
      }
    }

    // Little cartoon nose arc in center
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.62, 16, Math.PI * 0.75, Math.PI * 2.1);
    ctx.stroke();

    // Cheerful yellow cartoon mouth or tan muzzle band for Sunny
    if (characterId === 'sunny') {
      ctx.fillStyle = '#d2b48c';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.84, 130, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    if (isTalking) {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.83, 36, 12 + Math.abs(Math.sin(time * 12)) * 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isHappy || isAlert) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.76, 46, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(w * 0.39, h * 0.82);
      ctx.quadraticCurveTo(w * 0.5, h * 0.87, w * 0.61, h * 0.82);
      ctx.stroke();
    }
    texture.needsUpdate = true;
    return;
  }

  if (characterId === 'talu') {
    // Avatar / Na'vi bioluminescent cerulean skin + golden amber eyes + starlight dots
    ctx.fillStyle = '#257091';
    ctx.fillRect(0, 0, w, h);

    // Darker tribal brow stripes
    ctx.fillStyle = 'rgba(12, 42, 61, 0.38)';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(0, 18 + i * 28, 120, 10);
      ctx.fillRect(w - 120, 18 + i * 28, 120, 10);
    }

    // Glowing bioluminescent cheek dots
    ctx.save();
    const glowPulse = 0.65 + Math.sin(time * 3.1) * 0.35;
    ctx.fillStyle = `rgba(165, 243, 252, ${glowPulse})`;
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur = 12;
    const dots = [
      [88, 178],
      [114, 198],
      [142, 212],
      [424, 178],
      [398, 198],
      [370, 212],
      [256, 52],
      [234, 68],
      [278, 68],
    ];
    for (const [dx, dy] of dots) {
      ctx.beginPath();
      ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawAnimeEye(ctx, w * 0.32, h * 0.46, 108, 86, '#eab308', blink, lookX, lookY, isHappy, isSleepy, false);
    drawAnimeEye(ctx, w * 0.68, h * 0.46, 108, 86, '#eab308', blink, lookX, lookY, isHappy, isSleepy, false);

    // Soft nose bridge
    ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
    ctx.beginPath();
    ctx.moveTo(w * 0.47, h * 0.56);
    ctx.lineTo(w * 0.53, h * 0.56);
    ctx.lineTo(w * 0.55, h * 0.66);
    ctx.lineTo(w * 0.45, h * 0.66);
    ctx.closePath();
    ctx.fill();

    // Gentle expression
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isTalking) {
      ctx.fillStyle = '#0f172a';
      ctx.ellipse(w * 0.5, h * 0.8, 22, 10 + Math.abs(Math.sin(time * 12)) * 10, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isHappy) {
      ctx.arc(w * 0.5, h * 0.74, 28, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    } else {
      ctx.moveTo(w * 0.44, h * 0.8);
      ctx.quadraticCurveTo(w * 0.5, h * 0.83, w * 0.56, h * 0.8);
      ctx.stroke();
    }
    texture.needsUpdate = true;
    return;
  }

  if (characterId === 'aero') {
    // Avatar Elemental Monk face with iconic glowing sky-blue forehead arrow
    ctx.fillStyle = '#f3d2b3';
    ctx.fillRect(0, 0, w, h);

    // Iconic forehead arrow
    ctx.save();
    const avatarState = isAlert || mood === 'celebrate' || isThinking;
    ctx.fillStyle = avatarState ? '#38bdf8' : '#0ea5e9';
    if (avatarState) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 24;
    }
    ctx.beginPath();
    ctx.moveTo(w * 0.44, 0);
    ctx.lineTo(w * 0.56, 0);
    ctx.lineTo(w * 0.56, 68);
    ctx.lineTo(w * 0.61, 68);
    ctx.lineTo(w * 0.5, 114);
    ctx.lineTo(w * 0.39, 68);
    ctx.lineTo(w * 0.44, 68);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (avatarState) {
      // Glowing Avatar-state eyes
      ctx.save();
      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 26;
      ctx.beginPath();
      ctx.ellipse(w * 0.32, h * 0.52, 46, 28, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.68, h * 0.52, 46, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      drawAnimeEye(ctx, w * 0.32, h * 0.52, 102, 92, '#475569', blink, lookX, lookY, isHappy, isSleepy, false);
      drawAnimeEye(ctx, w * 0.68, h * 0.52, 102, 92, '#475569', blink, lookX, lookY, isHappy, isSleepy, false);
    }

    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    if (isTalking) {
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.82, 24, 10 + Math.abs(Math.sin(time * 12)) * 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.74, isHappy ? 34 : 22, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }
    texture.needsUpdate = true;
    return;
  }

  if (characterId === 'neko' || characterId === 'sora') {
    // Expressive dark-glass anime LED screen with huge sparkling eyes + rosy blush
    ctx.fillStyle = characterId === 'neko' ? '#1c1226' : '#0b1326';
    ctx.fillRect(0, 0, w, h);

    const iris = characterId === 'neko' ? '#f472b6' : '#38bdf8';

    // Cute glowing blush ovals
    ctx.save();
    ctx.fillStyle = characterId === 'neko' ? 'rgba(244, 114, 182, 0.38)' : 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.ellipse(w * 0.19, h * 0.67, 36, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.81, h * 0.67, 36, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Big anime eyes on luminous visor
    const drawGlowAnimeEye = (cx: number) => {
      const cy = h * 0.45;
      const ew = 104;
      const eh = Math.max(10, 112 * (1 - blink));
      ctx.save();
      if (isHappy) {
        ctx.strokeStyle = iris;
        ctx.shadowColor = iris;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy + 20, 42, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (isSleepy) {
        ctx.strokeStyle = iris;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 38, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
      } else {
        ctx.fillStyle = iris;
        ctx.shadowColor = iris;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.ellipse(cx + ox * 0.6, cy + oy * 0.5, ew * 0.44, eh * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        // Starlight iris gradient & dual sparkles
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(cx + ox * 0.8, cy + oy * 0.7, ew * 0.22, eh * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + ox * 0.6 - 14, cy + oy * 0.5 - 20, 13, 0, Math.PI * 2);
        ctx.arc(cx + ox * 0.6 + 15, cy + oy * 0.5 + 16, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawGlowAnimeEye(w * 0.31);
    drawGlowAnimeEye(w * 0.69);

    // Mouth: cute cat 'ω' for Neko, sleek anime smile/eq for Sora
    ctx.save();
    ctx.strokeStyle = iris;
    ctx.fillStyle = iris;
    ctx.shadowColor = iris;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    if (isTalking) {
      for (let i = 0; i < 5; i++) {
        const amp = 10 + Math.abs(Math.sin(time * 14 + i * 1.2)) * 22;
        ctx.beginPath();
        ctx.roundRect(w / 2 + (i - 2) * 18 - 5, h * 0.77 - amp / 2, 10, amp, 5);
        ctx.fill();
      }
    } else if (characterId === 'neko') {
      ctx.beginPath();
      ctx.arc(w * 0.5 - 16, h * 0.73, 16, 0, Math.PI);
      ctx.arc(w * 0.5 + 16, h * 0.73, 16, 0, Math.PI);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.71, 22, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }
    ctx.restore();
    texture.needsUpdate = true;
    return;
  }

  // Default visor screen: Kino (Studio Desk Bot) & Kuro (Anime Ronin slanted sharp visor)
  ctx.fillStyle = characterId === 'kuro' ? '#0c0b10' : '#090f1d';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
  }

  const eyeColor = isAlert ? '#fbbf24' : characterId === 'kuro' ? '#f87171' : accent;
  const lx = w * 0.32 + ox;
  const rx = w * 0.68 + ox;
  const cy = h * 0.45 + oy;

  ctx.save();
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 22;
  ctx.fillStyle = eyeColor;
  ctx.strokeStyle = eyeColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (characterId === 'kuro') {
    // Sharp slanted samurai visor eyes
    const hSlash = Math.max(8, 42 * (1 - blink));
    ctx.beginPath();
    ctx.moveTo(lx - 48, cy - hSlash * 0.55);
    ctx.lineTo(lx + 42, cy + hSlash * 0.1);
    ctx.lineTo(lx + 34, cy + hSlash * 0.55);
    ctx.lineTo(lx - 44, cy + hSlash * 0.08);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(rx + 48, cy - hSlash * 0.55);
    ctx.lineTo(rx - 42, cy + hSlash * 0.1);
    ctx.lineTo(rx - 34, cy + hSlash * 0.55);
    ctx.lineTo(rx + 44, cy + hSlash * 0.08);
    ctx.closePath();
    ctx.fill();

    // Subtle energy line mouth
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 22, h * 0.74);
    ctx.lineTo(w / 2 + 22, h * 0.74);
    ctx.stroke();
    ctx.restore();
    texture.needsUpdate = true;
    return;
  }

  const drawRoundEye = (cx: number, ey: number, rw: number, rh: number) => {
    const hBlink = Math.max(8, rh * (1 - blink));
    const r = Math.min(rw / 2, hBlink / 2, 24);
    ctx.beginPath();
    ctx.roundRect(cx - rw / 2, ey - hBlink / 2, rw, hBlink, r);
    ctx.fill();
  };

  const drawArcEye = (cx: number, ey: number, flip = false) => {
    ctx.lineWidth = 14;
    ctx.beginPath();
    if (!flip) {
      ctx.arc(cx, ey + 14, 34, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(cx, ey - 10, 32, Math.PI * 0.15, Math.PI * 0.85);
    }
    ctx.stroke();
  };

  if (isHappy) {
    drawArcEye(lx, cy, false);
    drawArcEye(rx, cy, false);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(w / 2 + ox * 0.6, h * 0.64 + oy * 0.4, 24, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  } else if (isSleepy) {
    drawArcEye(lx, cy + 8, true);
    drawArcEye(rx, cy + 8, true);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 16, h * 0.72);
    ctx.lineTo(w / 2 + 16, h * 0.72);
    ctx.stroke();
  } else if (isThinking) {
    drawRoundEye(lx, cy - 4, 62, 54);
    drawRoundEye(rx, cy + 4, 58, 30);
    for (let i = 0; i < 3; i++) {
      const pulse = Math.sin(time * 6 - i) * 0.5 + 0.5;
      ctx.globalAlpha = 0.35 + pulse * 0.65;
      ctx.beginPath();
      ctx.arc(w / 2 + (i - 1) * 28, h * 0.74 - pulse * 5, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (isAlert) {
    drawRoundEye(lx, cy, 62, 74);
    drawRoundEye(rx, cy, 62, 74);
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w / 2 + ox * 0.5, h * 0.74, 14 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isTalking) {
    drawRoundEye(lx, cy - 4, 60, 68);
    drawRoundEye(rx, cy - 4, 60, 68);
    for (let i = 0; i < 5; i++) {
      const amp = 10 + Math.abs(Math.sin(time * 14 + i * 1.25)) * 26;
      ctx.beginPath();
      ctx.roundRect(w / 2 + ox * 0.5 + (i - 2) * 18 - 5, h * 0.74 - amp / 2, 10, amp, 5);
      ctx.fill();
    }
  } else {
    drawRoundEye(lx, cy, 60, 70);
    drawRoundEye(rx, cy, 60, 70);
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(w / 2 + ox * 0.5, h * 0.66 + oy * 0.3, 18, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (!isSleepy && !isHappy && blink < 0.4) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(lx - 10, cy - 16, 7, 0, Math.PI * 2);
    ctx.arc(rx - 10, cy - 16, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  texture.needsUpdate = true;
}
