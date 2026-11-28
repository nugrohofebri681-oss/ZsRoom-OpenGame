// Tiny typed event bus used to decouple systems (UI, audio, story, save).
type Handler<T> = (payload: T) => void;

export interface GameEvents {
  'scene:enter': { id: string };
  'interact': { id: string; scene: string };
  'item:add': { id: string; qty: number };
  'money:change': { amount: number };
  'flag:set': { key: string; value: unknown };
  'dialogue:open': { id: string };
  'dialogue:close': { id: string };
  'toast': { text: string };
  'footstep': { surface: string; run: boolean };
  'sfx': { name: string };
  'time:period': { period: string };
  'settings:change': Record<string, never>;
}

class Bus {
  private map = new Map<string, Set<Handler<unknown>>>();
  on<K extends keyof GameEvents>(k: K, h: Handler<GameEvents[K]>) {
    let s = this.map.get(k);
    if (!s) { s = new Set(); this.map.set(k, s); }
    s.add(h as Handler<unknown>);
    return () => s!.delete(h as Handler<unknown>);
  }
  emit<K extends keyof GameEvents>(k: K, p: GameEvents[K]) {
    this.map.get(k)?.forEach((h) => h(p));
  }
}

export const bus = new Bus();
