import type { CharacterGroup, CharacterId, RobotFinish, RobotMood } from '../types.ts';

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  style: string;
  group: CharacterGroup;
  tagline: string;
  accent: string;
  previewBg: string;
  primaryColor: string;
  secondaryColor: string;
  defaultFinish: RobotFinish;
  defaultMood: RobotMood;
  supportsFinishTint: boolean;
}

export const CHARACTERS: CharacterSpec[] = [
  {
    id: 'kino',
    name: 'Kino',
    style: 'Studio Desk Bot',
    group: 'Bots',
    tagline: 'Rounded ceramic companion with twin spring antennae and glowing ear rings.',
    accent: '#38bdf8',
    previewBg: '#e8eff7',
    primaryColor: '#f1f4f8',
    secondaryColor: '#334155',
    defaultFinish: 'porcelain',
    defaultMood: 'idle',
    supportsFinishTint: true,
  },
  {
    id: 'sora',
    name: 'Sora',
    style: 'Anime Mecha',
    group: 'Anime',
    tagline: 'V-fin forehead crest, layered pauldrons, back wing fins, and starry anime eyes.',
    accent: '#38bdf8',
    previewBg: '#e7f0fb',
    primaryColor: '#f8fafc',
    secondaryColor: '#2563eb',
    defaultFinish: 'porcelain',
    defaultMood: 'happy',
    supportsFinishTint: true,
  },
  {
    id: 'neko',
    name: 'Neko',
    style: 'Anime Cat Bot',
    group: 'Anime',
    tagline: 'Pointed cat ears, swishing tail, bell collar, and sparkling blush visor.',
    accent: '#f472b6',
    previewBg: '#fbeaf3',
    primaryColor: '#fff5f8',
    secondaryColor: '#ec4899',
    defaultFinish: 'porcelain',
    defaultMood: 'wave',
    supportsFinishTint: true,
  },
  {
    id: 'kuro',
    name: 'Kuro',
    style: 'Anime Ronin',
    group: 'Anime',
    tagline: 'Wide conical hat, flowing scarf collar, back blade hilt, and sharp visor eyes.',
    accent: '#f87171',
    previewBg: '#ebeef3',
    primaryColor: '#272f3d',
    secondaryColor: '#991b1b',
    defaultFinish: 'graphite',
    defaultMood: 'idle',
    supportsFinishTint: true,
  },
  {
    id: 'clank7',
    name: 'Clank-7',
    style: 'Retro Futurama Bot',
    group: 'Sci-Fi',
    tagline: 'Tubular metal chassis, hinged chest door, dome head, and square binocular eyes.',
    accent: '#fde047',
    previewBg: '#e5ebf2',
    primaryColor: '#8d9baa',
    secondaryColor: '#475569',
    defaultFinish: 'titanium',
    defaultMood: 'happy',
    supportsFinishTint: false,
  },
  {
    id: 'orbit',
    name: 'Orbit',
    style: 'Retro Cyclops',
    group: 'Sci-Fi',
    tagline: 'Space-age sculpted ponytail, wrist cuff, and one big expressive cyclops eye.',
    accent: '#c084fc',
    previewBg: '#efe8f9',
    primaryColor: '#f3f4f6',
    secondaryColor: '#7c3aed',
    defaultFinish: 'porcelain',
    defaultMood: 'idle',
    supportsFinishTint: false,
  },
  {
    id: 'sunny',
    name: 'Sunny',
    style: 'Yellow Cartoon',
    group: 'Cartoons',
    tagline: 'Bold sunny-yellow dome, twin hair curls, tan muzzle, and classic bulging eyes.',
    accent: '#facc15',
    previewBg: '#fef6d8',
    primaryColor: '#fdd835',
    secondaryColor: '#2563eb',
    defaultFinish: 'porcelain',
    defaultMood: 'happy',
    supportsFinishTint: false,
  },
  {
    id: 'spark',
    name: 'Spark',
    style: 'Spiky Cartoon',
    group: 'Cartoons',
    tagline: 'Starburst spiky cartoon hair, white pearl necklace, and bright coral tunic.',
    accent: '#fb923c',
    previewBg: '#fdeee3',
    primaryColor: '#fdd835',
    secondaryColor: '#f97316',
    defaultFinish: 'porcelain',
    defaultMood: 'celebrate',
    supportsFinishTint: false,
  },
  {
    id: 'talu',
    name: 'Talu',
    style: 'Na’vi Spirit',
    group: 'Sci-Fi',
    tagline: 'Bioluminescent cerulean skin, swept pointed ears, neural braid, and amber eyes.',
    accent: '#67e8f9',
    previewBg: '#e1f2f7',
    primaryColor: '#2b7ea1',
    secondaryColor: '#0f172a',
    defaultFinish: 'sage',
    defaultMood: 'idle',
    supportsFinishTint: false,
  },
  {
    id: 'aero',
    name: 'Aero',
    style: 'Elemental Monk',
    group: 'Anime',
    tagline: 'Glowing sky-blue forehead arrow, saffron sash wrap, and angled wind staff.',
    accent: '#38bdf8',
    previewBg: '#fdf2e1',
    primaryColor: '#f3d2b3',
    secondaryColor: '#ea580c',
    defaultFinish: 'porcelain',
    defaultMood: 'wave',
    supportsFinishTint: false,
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterSpec> = CHARACTERS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CharacterId, CharacterSpec>,
);

export const CHARACTER_GROUPS: Array<'All' | CharacterGroup> = [
  'All',
  'Anime',
  'Cartoons',
  'Sci-Fi',
  'Bots',
];
