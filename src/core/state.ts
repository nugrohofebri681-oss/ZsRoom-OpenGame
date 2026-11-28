import type { Quality } from '../rendering/renderer';

// Serializable game state. Everything that must survive a reload lives here.

export const SAVE_VERSION = 2;

export interface Settings {
  lang: 'id' | 'en';
  quality: Quality;
  master: number; music: number; sfx: number; ambience: number;
  cameraRotate: boolean;
  reducedMotion: boolean;
}

export interface GameState {
  version: number;
  gender: 'f' | 'm';
  outfit: string;
  scene: string;
  pos: { x: number; z: number; yaw: number } | null;
  spawn: string;
  minutes: number; // time of day in game minutes (0..1440)
  day: number;
  money: number; // rupiah
  inventory: Record<string, number>;
  flags: Record<string, string | number | boolean>;
  lightsOn: Record<string, boolean>;
  playSeconds: number;
}

export function defaultSettings(quality: Quality): Settings {
  return { lang: 'id', quality, master: 0.8, music: 0.55, sfx: 0.8, ambience: 0.6, cameraRotate: true, reducedMotion: false };
}

export function newGameState(gender: 'f' | 'm'): GameState {
  return {
    version: SAVE_VERSION,
    gender,
    outfit: gender === 'f' ? 'f_home' : 'm_home',
    scene: 'bedroom',
    pos: null,
    spawn: 'start',
    minutes: 7 * 60 + 30,
    day: 1,
    money: 50000,
    inventory: { phone: 1 },
    flags: {},
    lightsOn: { bedroom: false },
    playSeconds: 0,
  };
}

export const ITEMS: Record<string, { price: number; nameKey: string; descKey: string; icon: string; consumable?: boolean }> = {
  phone: { price: 0, nameKey: 'item.phone', descKey: 'item.phone.d', icon: '📱' },
  gula: { price: 16000, nameKey: 'item.gula', descKey: 'item.gula.d', icon: '🧂' },
  roti: { price: 8000, nameKey: 'item.roti', descKey: 'item.roti.d', icon: '🍞', consumable: true },
  teh: { price: 5000, nameKey: 'item.teh', descKey: 'item.teh.d', icon: '🧃', consumable: true },
  air: { price: 4000, nameKey: 'item.air', descKey: 'item.air.d', icon: '💧', consumable: true },
  mi: { price: 3500, nameKey: 'item.mi', descKey: 'item.mi.d', icon: '🍜' },
  eskrim: { price: 7000, nameKey: 'item.eskrim', descKey: 'item.eskrim.d', icon: '🍦', consumable: true },
  cokelat: { price: 12000, nameKey: 'item.cokelat', descKey: 'item.cokelat.d', icon: '🍫', consumable: true },
  sanger: { price: 12000, nameKey: 'item.sanger', descKey: 'item.sanger.d', icon: '☕', consumable: true },
  kopiHitam: { price: 8000, nameKey: 'item.kopiHitam', descKey: 'item.kopiHitam.d', icon: '☕', consumable: true },
  timphan: { price: 5000, nameKey: 'item.timphan', descKey: 'item.timphan.d', icon: '🥟', consumable: true },
  rotiSelai: { price: 10000, nameKey: 'item.rotiSelai', descKey: 'item.rotiSelai.d', icon: '🥪', consumable: true },
};

export function rupiah(n: number) {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}
