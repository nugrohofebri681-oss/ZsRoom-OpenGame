import { SAVE_VERSION, defaultSettings, type GameState, type Settings } from '../core/state';
import type { Quality } from '../rendering/renderer';

// Versioned localStorage persistence with migration and corruption recovery.
// Every access is wrapped: private mode / blocked storage never breaks play.

const SAVE_KEY = 'zsroom.opengame.save';
const SETTINGS_KEY = 'zsroom.opengame.settings';
const BACKUP_KEY = 'zsroom.opengame.save.bak';

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, v: string) {
  try { localStorage.setItem(key, v); return true; } catch { return false; }
}

type Migrator = (s: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migrator> = {
  // v1 → v2: added lightsOn + day
  1: (s) => ({ ...s, version: 2, lightsOn: (s.lightsOn as object) ?? {}, day: (s.day as number) ?? 1 }),
};

export function validate(s: unknown): s is GameState {
  if (!s || typeof s !== 'object') return false;
  const o = s as Record<string, unknown>;
  return typeof o.scene === 'string' && (o.gender === 'f' || o.gender === 'm') && typeof o.money === 'number'
    && Number.isFinite(o.money) && typeof o.minutes === 'number' && typeof o.inventory === 'object' && typeof o.flags === 'object';
}

export function loadGame(): { state: GameState | null; recovered: boolean } {
  const raw = read(SAVE_KEY);
  if (!raw) return { state: null, recovered: false };
  try {
    let s = JSON.parse(raw) as Record<string, unknown>;
    let v = Number(s.version ?? 1);
    while (v < SAVE_VERSION && MIGRATIONS[v]) { s = MIGRATIONS[v](s); v = Number(s.version); }
    if (v > SAVE_VERSION || !validate(s)) throw new Error('incompatible');
    return { state: s as unknown as GameState, recovered: false };
  } catch {
    // Try the previous good save before giving up.
    const bak = read(BACKUP_KEY);
    if (bak) {
      try { const b = JSON.parse(bak); if (validate(b)) return { state: b, recovered: true }; } catch { /* ignore */ }
    }
    return { state: null, recovered: true };
  }
}

export function saveGame(s: GameState) {
  const prev = read(SAVE_KEY);
  if (prev) write(BACKUP_KEY, prev);
  return write(SAVE_KEY, JSON.stringify(s));
}

export function hasSave() { return !!read(SAVE_KEY); }
export function deleteSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

export function loadSettings(fallbackQuality: Quality): Settings {
  const d = defaultSettings(fallbackQuality);
  const raw = read(SETTINGS_KEY);
  if (!raw) return d;
  try { return { ...d, ...JSON.parse(raw) }; } catch { return d; }
}
export function saveSettings(s: Settings) { write(SETTINGS_KEY, JSON.stringify(s)); }
