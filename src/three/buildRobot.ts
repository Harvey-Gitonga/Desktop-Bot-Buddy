import * as THREE from 'three';
import type { CharacterId, RobotFinish, RobotMood } from '../types.ts';
import { CHARACTER_MAP } from '../data/characters.ts';
import { drawCharacterFace } from './faceDrawers.ts';

export interface FinishPalette {
  shell: number;
  shellRoughness: number;
  shellMetalness: number;
  trim: number;
  trimRoughness: number;
  trimMetalness: number;
  joint: number;
  accent: string;
  accentHex: number;
  label: string;
  swatch: string;
}

export const FINISH_PALETTES: Record<RobotFinish, FinishPalette> = {
  porcelain: {
    shell: 0xf1f4f8,
    shellRoughness: 0.34,
    shellMetalness: 0.08,
    trim: 0xb8c4d4,
    trimRoughness: 0.24,
    trimMetalness: 0.85,
    joint: 0x334155,
    accent: '#38bdf8',
    accentHex: 0x38bdf8,
    label: 'Porcelain',
    swatch: '#e8edf3',
  },
  graphite: {
    shell: 0x262d38,
    shellRoughness: 0.38,
    shellMetalness: 0.28,
    trim: 0x94a3b8,
    trimRoughness: 0.22,
    trimMetalness: 0.88,
    joint: 0x111827,
    accent: '#60a5fa',
    accentHex: 0x60a5fa,
    label: 'Graphite',
    swatch: '#262d38',
  },
  titanium: {
    shell: 0xc2cbd6,
    shellRoughness: 0.22,
    shellMetalness: 0.9,
    trim: 0xd9a45c,
    trimRoughness: 0.24,
    trimMetalness: 0.92,
    joint: 0x27303f,
    accent: '#fbbf24',
    accentHex: 0xfbbf24,
    label: 'Titanium',
    swatch: '#bcc6d2',
  },
  sage: {
    shell: 0xd8e3dc,
    shellRoughness: 0.36,
    shellMetalness: 0.1,
    trim: 0x64748b,
    trimRoughness: 0.28,
    trimMetalness: 0.72,
    joint: 0x2f3e3b,
    accent: '#34d399',
    accentHex: 0x34d399,
    label: 'Sage Alloy',
    swatch: '#cfddd4',
  },
};

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface RobotRig {
  characterId: CharacterId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftAntenna: THREE.Group;
  rightAntenna: THREE.Group;
  tailGroup: THREE.Group | null;
  thrusterRing: THREE.Mesh;
  shadowPlane: THREE.Mesh;
  applyFinish: (finish: RobotFinish) => void;
  drawFace: (opts: {
    mood: RobotMood;
    time: number;
    blink: number;
    lookX: number;
    lookY: number;
    accent: string;
  }) => void;
  dispose: () => void;
}

export function buildCharacter(
  characterId: CharacterId,
  initialFinish: RobotFinish,
  maxAnisotropy: number,
): RobotRig {
  const spec = CHARACTER_MAP[characterId];
  const palette = FINISH_PALETTES[initialFinish];

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.22, 0);
  bodyGroup.add(headGroup);

  const leftAntenna = new THREE.Group();
  const rightAntenna = new THREE.Group();
  let tailGroup: THREE.Group | null = null;

  // Base materials (toggled by applyFinish for tintable bots/anime units)
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: palette.shell,
    roughness: palette.shellRoughness,
    metalness: palette.shellMetalness,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const trimMat = new THREE.MeshPhysicalMaterial({
    color: palette.trim,
    roughness: palette.trimRoughness,
    metalness: palette.trimMetalness,
    clearcoat: 0.2,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: palette.joint,
    roughness: 0.62,
    metalness: 0.35,
  });

  const accentHex = new THREE.Color(spec.accent).getHex();
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.12,
  });

  // Character-specific dedicated materials
  const mat = (hex: number, roughness = 0.48, metalness = 0.08, emissive?: number, emissiveIntensity = 0) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness,
      emissive: emissive ?? 0x000000,
      emissiveIntensity,
    });

  // Procedural Visor / Face CanvasTexture
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 512;
  visorCanvas.height = 288;
  const visorCtx = visorCanvas.getContext('2d')!;
  const visorTexture = new THREE.CanvasTexture(visorCanvas);
  visorTexture.colorSpace = THREE.SRGBColorSpace;
  visorTexture.anisotropy = Math.min(8, maxAnisotropy || 1);

  const isDigitalVisor =
    characterId === 'kino' ||
    characterId === 'sora' ||
    characterId === 'neko' ||
    characterId === 'kuro' ||
    characterId === 'clank7';

  const faceMat = isDigitalVisor
    ? new THREE.MeshStandardMaterial({
        map: visorTexture,
        emissive: 0xffffff,
        emissiveMap: visorTexture,
        emissiveIntensity: 0.85,
        roughness: 0.14,
        metalness: 0.15,
      })
    : new THREE.MeshStandardMaterial({
        map: visorTexture,
        roughness: 0.52,
        metalness: 0.02,
      });

  const makeScreenPlane = (w: number, h: number, r: number, z: number, y = 0.44) => {
    const shape = createRoundedRectShape(w, h, r);
    const geo = new THREE.ShapeGeometry(shape, 18);
    const posAttr = geo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvs[i * 2] = (posAttr.getX(i) + w / 2) / w;
      uvs[i * 2 + 1] = (posAttr.getY(i) + h / 2) / h;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const mesh = new THREE.Mesh(geo, faceMat);
    mesh.position.set(0, y, z);
    return mesh;
  };

  // --- Shared Articulated Arm Factory ---
  const buildArm = (side: -1 | 1, upperMat: THREE.Material, forearmMat: THREE.Material, handMat: THREE.Material, shoulderX = 0.68) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * shoulderX, -0.18, 0.02);

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), jointMat);
    ball.castShadow = true;
    shoulderPivot.add(ball);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.2, 8, 16), upperMat);
    upper.position.set(side * 0.03, -0.18, 0);
    upper.rotation.z = side * 0.1;
    upper.castShadow = true;
    shoulderPivot.add(upper);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(side * 0.05, -0.34, 0);
    shoulderPivot.add(forearmPivot);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.26, 20), forearmMat);
    forearm.position.set(0, -0.16, 0);
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.016, 10, 20), trimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.26, 0);
    forearmPivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 16), handMat);
    hand.position.set(0, -0.34, 0.01);
    forearmPivot.add(hand);

    return { shoulderPivot, forearmPivot };
  };

  // --- Hover Thruster Ring (shared reference) ---
  const thrusterRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 14, 32), accentMat);
  thrusterRing.rotation.x = Math.PI / 2;
  thrusterRing.position.set(0, -1.0, 0);

  let armL: { shoulderPivot: THREE.Group; forearmPivot: THREE.Group };
  let armR: { shoulderPivot: THREE.Group; forearmPivot: THREE.Group };

  // =========================================================================
  // BUILD CHARACTER-SPECIFIC 3D SILHOUETTE & ACCESSORIES
  // =========================================================================
  if (characterId === 'clank7') {
    // RETRO FUTURAMA BOT: brushed metal barrel torso, hinged door, dome head, single top spike antenna, binocular visor!
    const steelMat = mat(0x94a3b8, 0.26, 0.88);
    const darkSteel = mat(0x475569, 0.36, 0.82);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.9, 32), steelMat);
    barrel.position.set(0, -0.38, 0);
    barrel.castShadow = true;
    bodyGroup.add(barrel);

    // Hinged chest cabinet door + knob
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.08), mat(0x8899aa, 0.28, 0.85));
    door.position.set(0, -0.38, 0.41);
    bodyGroup.add(door);
    const doorBorder = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.6, 0.04), darkSteel);
    doorBorder.position.set(0, -0.38, 0.39);
    bodyGroup.add(doorBorder);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), mat(0xfacc15, 0.22, 0.7));
    knob.position.set(0.18, -0.38, 0.46);
    bodyGroup.add(knob);

    // Head dome + neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 24), darkSteel);
    neck.position.set(0, 0.14, 0);
    bodyGroup.add(neck);

    const headCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.58, 32), steelMat);
    headCyl.position.set(0, 0.34, 0);
    headCyl.castShadow = true;
    headGroup.add(headCyl);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
    dome.position.set(0, 0.62, 0);
    dome.castShadow = true;
    headGroup.add(dome);

    // Tall central Futurama antenna
    leftAntenna.position.set(0, 1.0, 0);
    const antStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.38, 12), steelMat);
    antStem.position.y = 0.2;
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 16), mat(0xfacc15, 0.2, 0.8));
    antTip.position.y = 0.4;
    leftAntenna.add(antStem, antTip);
    headGroup.add(leftAntenna);

    // Protruding binocular visor hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.28), darkSteel);
    hood.position.set(0, 0.44, 0.34);
    headGroup.add(hood);
    headGroup.add(makeScreenPlane(0.76, 0.3, 0.08, 0.485, 0.44));

    // Grille mouth strip
    const mouthGrill = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.08), mat(0xfef9c3, 0.4, 0.1, 0xfef08a, 0.2));
    mouthGrill.position.set(0, 0.18, 0.42);
    headGroup.add(mouthGrill);

    bodyGroup.add(thrusterRing);
    armL = buildArm(-1, darkSteel, steelMat, darkSteel, 0.56);
    armR = buildArm(1, darkSteel, steelMat, darkSteel, 0.56);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  } else if (characterId === 'orbit') {
    // RETRO CYCLOPS: space-age jumpsuit, sculpted violet ponytail, wrist cuff, big expressive cyclops eye!
    const skinMat = mat(0xf8e6d8, 0.58, 0.02);
    const hairMat = mat(0x7c3aed, 0.42, 0.08);
    const suitMat = mat(0xf1f5f9, 0.4, 0.12);
    const bootMat = mat(0x1f2937, 0.5, 0.25);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.78, 28), suitMat);
    torso.position.set(0, -0.34, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 12, 32), bootMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.set(0, -0.62, 0);
    bodyGroup.add(belt);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 20), skinMat);
    neck.position.set(0, 0.12, 0);
    bodyGroup.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 24), skinMat);
    head.position.set(0, 0.44, 0);
    head.scale.set(1.04, 1.0, 0.94);
    head.castShadow = true;
    headGroup.add(head);

    // Curved front cyclops face plate
    headGroup.add(makeScreenPlane(0.68, 0.42, 0.14, 0.42, 0.42));

    // Sculpted swept hair cap + big bouncing violet ponytail
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.49, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    hairCap.position.set(0, 0.48, -0.02);
    hairCap.rotation.x = -0.2;
    headGroup.add(hairCap);

    const ponytailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.85, -0.22),
      new THREE.Vector3(0, 0.96, -0.58),
      new THREE.Vector3(0, 0.56, -0.82),
      new THREE.Vector3(0, 0.2, -0.7),
    ]);
    const pony = new THREE.Mesh(new THREE.TubeGeometry(ponytailCurve, 24, 0.17, 16, false), hairMat);
    pony.castShadow = true;
    headGroup.add(pony);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 10, 20), mat(0x111827, 0.4, 0.2));
    band.position.set(0, 0.84, -0.22);
    headGroup.add(band);

    thrusterRing.material = mat(0xc084fc, 0.2, 0.2, 0xa855f7, 0.9);
    bodyGroup.add(thrusterRing);

    armL = buildArm(-1, skinMat, suitMat, bootMat, 0.52);
    armR = buildArm(1, skinMat, suitMat, bootMat, 0.52);
    // Retro green wrist cuff communicator
    const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.12, 20), mat(0x16a34a, 0.35, 0.2));
    wristCuff.position.set(0, -0.18, 0);
    armL.forearmPivot.add(wristCuff);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  } else if (characterId === 'sunny' || characterId === 'spark') {
    // BOLD YELLOW CARTOON (Simpsons-inspired!)
    const yellowMat = mat(0xfdd835, 0.55, 0.02);
    const shirtMat = characterId === 'sunny' ? mat(0xffffff, 0.65, 0.02) : mat(0xf97316, 0.55, 0.02);
    const accentBand = characterId === 'sunny' ? mat(0x2563eb, 0.5, 0.04) : mat(0xffffff, 0.3, 0.2);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.82, 28), shirtMat);
    torso.position.set(0, -0.36, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    if (characterId === 'spark') {
      // Classic white pearl necklace ring
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), mat(0xffffff, 0.18, 0.15));
        bead.position.set(Math.sin(ang) * 0.28, 0.05, Math.cos(ang) * 0.28);
        bodyGroup.add(bead);
      }
    } else {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 12, 24), accentBand);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.04, 0);
      bodyGroup.add(collar);
    }

    const head = new THREE.Mesh(
      characterId === 'sunny'
        ? new THREE.CapsuleGeometry(0.42, 0.34, 14, 28)
        : new THREE.SphereGeometry(0.48, 32, 24),
      yellowMat,
    );
    head.position.set(0, 0.46, 0);
    head.castShadow = true;
    headGroup.add(head);

    // Side yellow cartoon ears
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), yellowMat);
    earL.position.set(-0.46, 0.42, -0.02);
    const earR = earL.clone();
    earR.position.x = 0.46;
    headGroup.add(earL, earR);

    // Iconic hair silhouettes
    if (characterId === 'sunny') {
      const hairMat = mat(0x1f2937, 0.7, 0.02);
      const arch1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24, Math.PI), hairMat);
      arch1.position.set(0, 0.99, -0.06);
      const arch2 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24, Math.PI), hairMat);
      arch2.position.set(0, 0.96, 0.08);
      headGroup.add(arch1, arch2);
    } else {
      // Starburst ring of sculpted cartoon hair spikes
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 10), yellowMat);
        spike.position.set(Math.cos(ang) * 0.36, 0.72 + Math.sin(ang * 2) * 0.04, Math.sin(ang) * 0.36);
        spike.rotation.z = -Math.cos(ang) * 0.65;
        spike.rotation.x = Math.sin(ang) * 0.65;
        spike.castShadow = true;
        headGroup.add(spike);
      }
    }

    // Crisp cartoon face decal plate
    headGroup.add(makeScreenPlane(0.76, 0.48, 0.16, 0.41, 0.45));

    thrusterRing.material = accentMat;
    bodyGroup.add(thrusterRing);

    armL = buildArm(-1, yellowMat, yellowMat, yellowMat, 0.56);
    armR = buildArm(1, yellowMat, yellowMat, yellowMat, 0.56);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  } else if (characterId === 'talu') {
    // AVATAR NA'VI SPIRIT: bioluminescent cerulean body, pointed ears, braided neural queue, floating firefly collar!
    const skinMat = mat(0x257091, 0.48, 0.06);
    const braidMat = mat(0x0f172a, 0.65, 0.08);
    const glowBead = mat(0x67e8f9, 0.18, 0.1, 0x22d3ee, 1.3);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.86, 28), skinMat);
    torso.position.set(0, -0.38, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Woven leather chest sash
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 10, 28), mat(0x78350f, 0.7, 0.05));
    sash.rotation.x = Math.PI / 2.2;
    sash.rotation.z = 0.45;
    sash.position.set(0, -0.22, 0);
    bodyGroup.add(sash);

    // Bioluminescent necklace beads
    for (let i = 0; i < 6; i++) {
      const ang = -0.9 + (i / 5) * 1.8;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), glowBead);
      b.position.set(Math.sin(ang) * 0.24, 0.02, Math.cos(ang) * 0.24);
      bodyGroup.add(b);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 24), skinMat);
    head.position.set(0, 0.46, 0);
    head.scale.set(0.96, 1.06, 0.94);
    head.castShadow = true;
    headGroup.add(head);

    headGroup.add(makeScreenPlane(0.7, 0.46, 0.18, 0.41, 0.46));

    // Tall swept Na'vi pointed ears
    const earGeo = new THREE.ConeGeometry(0.11, 0.46, 14);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.position.set(-0.52, 0.56, -0.06);
    earL.rotation.z = 1.15;
    earL.rotation.x = -0.28;
    const earR = new THREE.Mesh(earGeo, skinMat);
    earR.position.set(0.52, 0.56, -0.06);
    earR.rotation.z = -1.15;
    earR.rotation.x = -0.28;
    headGroup.add(earL, earR);

    // Neural braid tail hanging behind head
    const braidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, -0.34),
      new THREE.Vector3(0.06, 0.28, -0.58),
      new THREE.Vector3(0, -0.28, -0.54),
      new THREE.Vector3(0.04, -0.68, -0.44),
    ]);
    const braid = new THREE.Mesh(new THREE.TubeGeometry(braidCurve, 24, 0.062, 12, false), braidMat);
    tailGroup = new THREE.Group();
    tailGroup.add(braid);
    const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), glowBead);
    tipGlow.position.set(0.04, -0.7, -0.44);
    tailGroup.add(tipGlow);
    bodyGroup.add(tailGroup);

    bodyGroup.add(thrusterRing);
    armL = buildArm(-1, skinMat, skinMat, skinMat, 0.48);
    armR = buildArm(1, skinMat, skinMat, skinMat, 0.48);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  } else if (characterId === 'aero') {
    // AVATAR ELEMENTAL MONK: warm saffron sash, glowing arrow head, wooden gliding staff!
    const skinMat = mat(0xf3d2b3, 0.62, 0.02);
    const robeMat = mat(0xfacc15, 0.65, 0.02);
    const sashMat = mat(0xea580c, 0.62, 0.04);
    const woodMat = mat(0x78350f, 0.72, 0.05);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.84, 28), robeMat);
    torso.position.set(0, -0.36, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Diagonal orange monastic sash
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.07, 12, 28), sashMat);
    sash.rotation.x = Math.PI / 2.4;
    sash.rotation.z = -0.55;
    sash.position.set(0, -0.22, 0);
    bodyGroup.add(sash);

    // Angled wooden glider staff behind back
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.9, 12), woodMat);
    staff.position.set(0.08, -0.05, -0.44);
    staff.rotation.z = -0.58;
    bodyGroup.add(staff);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.47, 32, 24), skinMat);
    head.position.set(0, 0.45, 0);
    head.castShadow = true;
    headGroup.add(head);

    headGroup.add(makeScreenPlane(0.72, 0.48, 0.16, 0.41, 0.46));

    // Classic forehead arrow continuation over top of head
    const topArrow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.65), mat(0x0ea5e9, 0.25, 0.1, 0x38bdf8, 0.65));
    topArrow.position.set(0, 0.91, -0.06);
    headGroup.add(topArrow);

    bodyGroup.add(thrusterRing);
    armL = buildArm(-1, skinMat, sashMat, skinMat, 0.52);
    armR = buildArm(1, skinMat, sashMat, skinMat, 0.52);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  } else {
    // =========================================================================
    // ANIME & BOT CHASSIS FAMILY: Kino, Sora (Mecha), Neko (Cat Bot), Kuro (Ronin)
    // =========================================================================
    const torsoShape = createRoundedRectShape(0.86, 0.72, 0.24);
    const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.09,
      bevelThickness: 0.09,
    });
    torsoGeo.center();
    const torsoMesh = new THREE.Mesh(torsoGeo, shellMat);
    torsoMesh.position.set(0, -0.34, 0);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    bodyGroup.add(torsoMesh);

    const chestBezel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 16, 40), trimMat);
    chestBezel.position.set(0, -0.26, 0.305);
    bodyGroup.add(chestBezel);

    const chestCore = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 12, 32), accentMat);
    chestCore.position.set(0, -0.26, 0.312);
    bodyGroup.add(chestCore);

    const skirtPoints = [
      new THREE.Vector2(0.001, -0.22),
      new THREE.Vector2(0.18, -0.22),
      new THREE.Vector2(0.32, -0.15),
      new THREE.Vector2(0.37, 0.0),
      new THREE.Vector2(0.28, 0.12),
    ];
    const skirtMesh = new THREE.Mesh(new THREE.LatheGeometry(skirtPoints, 32), jointMat);
    skirtMesh.position.set(0, -0.78, 0);
    skirtMesh.castShadow = true;
    bodyGroup.add(skirtMesh);
    bodyGroup.add(thrusterRing);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.18, 24), jointMat);
    neck.position.set(0, 0.14, 0);
    bodyGroup.add(neck);

    const headShape = createRoundedRectShape(1.18, 0.78, 0.26);
    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.62,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 1,
      bevelSize: 0.12,
      bevelThickness: 0.12,
    });
    headGeo.center();
    const headMesh = new THREE.Mesh(headGeo, shellMat);
    headMesh.position.set(0, 0.44, 0);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    const visorFrameShape = createRoundedRectShape(1.04, 0.62, 0.19);
    const visorFrameGeo = new THREE.ExtrudeGeometry(visorFrameShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    });
    visorFrameGeo.center();
    const visorFrame = new THREE.Mesh(visorFrameGeo, jointMat);
    visorFrame.position.set(0, 0.44, 0.42);
    headGroup.add(visorFrame);
    headGroup.add(makeScreenPlane(0.95, 0.535, 0.14, 0.483, 0.44));

    if (characterId === 'sora') {
      // ANIME MECHA: iconic golden V-fin crest + angled back wing fins + beefy shoulder pauldrons!
      const vFinMat = mat(0xfbbf24, 0.2, 0.85, 0xf59e0b, 0.2);
      const bladeGeo = new THREE.BoxGeometry(0.72, 0.08, 0.04);
      const finL = new THREE.Mesh(bladeGeo, vFinMat);
      finL.position.set(-0.31, 1.0, 0.42);
      finL.rotation.z = -0.36;
      const finR = new THREE.Mesh(bladeGeo, vFinMat);
      finR.position.set(0.31, 1.0, 0.42);
      finR.rotation.z = 0.36;
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), mat(0xef4444, 0.2, 0.5, 0xef4444, 0.6));
      crest.position.set(0, 0.88, 0.45);
      headGroup.add(finL, finR, crest);

      // Wing pack behind torso
      const wingGeo = new THREE.BoxGeometry(0.9, 0.26, 0.06);
      const wingL = new THREE.Mesh(wingGeo, trimMat);
      wingL.position.set(-0.78, -0.02, -0.36);
      wingL.rotation.z = 0.42;
      const wingR = new THREE.Mesh(wingGeo, trimMat);
      wingR.position.set(0.78, -0.02, -0.36);
      wingR.rotation.z = -0.42;
      bodyGroup.add(wingL, wingR);
    } else if (characterId === 'neko') {
      // ANIME CAT BOT: sculpted cat ears with pink inner triangles, bell collar, wagging tail!
      const pinkInner = mat(0xf9a8d4, 0.4, 0.1, 0xf472b6, 0.3);
      const makeCatEar = (side: -1 | 1) => {
        const g = new THREE.Group();
        g.position.set(side * 0.44, 0.9, 0);
        g.rotation.z = -side * 0.26;
        const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 4), shellMat);
        outer.rotation.y = Math.PI / 4;
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 4), pinkInner);
        inner.position.set(0, -0.02, 0.06);
        inner.rotation.y = Math.PI / 4;
        g.add(outer, inner);
        return g;
      };
      headGroup.add(makeCatEar(-1), makeCatEar(1));

      // Golden bell collar
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 28), mat(0xec4899, 0.4, 0.2));
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.1, 0);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), mat(0xfbbf24, 0.2, 0.85));
      bell.position.set(0, 0.05, 0.24);
      bodyGroup.add(collar, bell);

      // Curved swishing cat tail
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.68, -0.32),
        new THREE.Vector3(0.22, -0.58, -0.68),
        new THREE.Vector3(0.45, -0.14, -0.78),
        new THREE.Vector3(0.32, 0.24, -0.72),
      ]);
      tailGroup = new THREE.Group();
      tailGroup.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.058, 12, false), shellMat));
      bodyGroup.add(tailGroup);
    } else if (characterId === 'kuro') {
      // ANIME RONIN: wide conical bamboo/metal kasa hat, crimson scarf, back katana hilt!
      const kasaPoints = [
        new THREE.Vector2(0.0, 0.34),
        new THREE.Vector2(0.45, 0.18),
        new THREE.Vector2(1.14, -0.06),
        new THREE.Vector2(1.18, -0.09),
      ];
      const kasa = new THREE.Mesh(new THREE.LatheGeometry(kasaPoints, 36), mat(0x1f2937, 0.52, 0.35));
      kasa.position.set(0, 0.94, 0);
      kasa.castShadow = true;
      headGroup.add(kasa);

      const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 32), mat(0xb91c1c, 0.5, 0.1));
      hatBand.rotation.x = Math.PI / 2;
      hatBand.position.set(0, 1.09, 0);
      headGroup.add(hatBand);

      // Crimson ronin scarf collar
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 12, 28), mat(0x991b1b, 0.65, 0.05));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.08, 0);
      bodyGroup.add(scarf);

      // Diagonal katana scabbard on back
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 1.75, 12), mat(0x090f1d, 0.3, 0.7));
      blade.position.set(-0.08, -0.08, -0.45);
      blade.rotation.z = 0.62;
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), mat(0xd97706, 0.25, 0.85));
      guard.position.set(-0.46, 0.4, -0.45);
      guard.rotation.z = 0.62;
      bodyGroup.add(blade, guard);
    } else {
      // KINO (Original Studio Desk Bot) — ear cups + twin spring antennae
      const earGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.11, 28);
      earGeo.rotateZ(Math.PI / 2);
      const earL = new THREE.Mesh(earGeo, trimMat);
      earL.position.set(-0.73, 0.44, 0);
      const earR = earL.clone();
      earR.position.x = 0.73;
      headGroup.add(earL, earR);

      const earRingGeo = new THREE.TorusGeometry(0.12, 0.018, 12, 28);
      earRingGeo.rotateY(Math.PI / 2);
      const earRingL = new THREE.Mesh(earRingGeo, accentMat);
      earRingL.position.set(-0.79, 0.44, 0);
      const earRingR = new THREE.Mesh(earRingGeo, accentMat);
      earRingR.position.set(0.79, 0.44, 0);
      headGroup.add(earRingL, earRingR);

      const makeAntenna = (grp: THREE.Group, xPos: number, tilt: number) => {
        grp.position.set(xPos, 0.91, -0.02);
        grp.rotation.z = tilt;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.08, 16), trimMat);
        base.position.y = 0.04;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 12), jointMat);
        stem.position.y = 0.2;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), accentMat);
        tip.position.y = 0.36;
        grp.add(base, stem, tip);
      };
      makeAntenna(leftAntenna, -0.34, 0.16);
      makeAntenna(rightAntenna, 0.34, -0.16);
      headGroup.add(leftAntenna, rightAntenna);
    }

    armL = buildArm(-1, shellMat, shellMat, jointMat, 0.68);
    armR = buildArm(1, shellMat, shellMat, jointMat, 0.68);
    bodyGroup.add(armL.shoulderPivot, armR.shoulderPivot);
  }

  // Contact shadow directly beneath character
  const shadowTex = createContactShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.36;
  root.add(shadowPlane);

  const applyFinish = (finish: RobotFinish) => {
    if (!spec.supportsFinishTint) return;
    const p = FINISH_PALETTES[finish];
    shellMat.color.setHex(p.shell);
    shellMat.roughness = p.shellRoughness;
    shellMat.metalness = p.shellMetalness;
    trimMat.color.setHex(p.trim);
    trimMat.roughness = p.trimRoughness;
    trimMat.metalness = p.trimMetalness;
    jointMat.color.setHex(p.joint);
    if (characterId === 'kino') {
      accentMat.color.setHex(p.accentHex);
      accentMat.emissive.setHex(p.accentHex);
    }
  };

  const drawFace: RobotRig['drawFace'] = ({ mood, time, blink, lookX, lookY, accent }) => {
    drawCharacterFace({
      characterId,
      ctx: visorCtx,
      canvas: visorCanvas,
      texture: visorTexture,
      mood,
      time,
      blink,
      lookX,
      lookY,
      accent: characterId === 'kino' ? accent : spec.accent,
    });
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    visorTexture.dispose();
    shadowTex.dispose();
  };

  return {
    characterId,
    root,
    bodyGroup,
    headGroup,
    leftArm: armL.shoulderPivot,
    rightArm: armR.shoulderPivot,
    leftForearm: armL.forearmPivot,
    rightForearm: armR.forearmPivot,
    leftAntenna,
    rightAntenna,
    tailGroup,
    thrusterRing,
    shadowPlane,
    applyFinish,
    drawFace,
    dispose,
  };
}
