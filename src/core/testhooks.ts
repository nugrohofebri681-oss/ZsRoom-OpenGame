import type { Game } from './game';
import { protagonistAppearance } from '../characters/presets';

// window.__omGame — the contract used by OpenGame's headless playtest
// (getState / getStats / sendAction / runSelfTests) and by tests/e2e.mjs.

export function installTestHooks(game: Game) {
  const api = {
    get phase() { return game.phase === 'transition' ? 'loading' : game.phase; },
    getState() {
      const p = game.player?.pos;
      return {
        phase: api.phase,
        scene: game.scene?.id,
        player: p ? { x: +p.x.toFixed(3), z: +p.z.toFixed(3), yaw: +game.player.yaw.toFixed(3), seated: !!game.player.seat, anim: game.playerChar.anim } : null,
        // OpenGame playtest contract: selfId + players keyed by id with world x/z
        selfId: 'player',
        players: p ? { player: { x: p.x, z: p.z, connected: true } } : {},
        minutes: Math.round(game.state.minutes), money: game.state.money,
        inventory: { ...game.state.inventory }, flags: { ...game.state.flags },
        focused: game.focusedId, outfit: game.state.outfit, lightsOn: { ...game.state.lightsOn },
        quality: game.rc.quality, npcs: game.scene?.npcs.map((n) => ({ id: n.def.id, x: +n.pos.x.toFixed(2), z: +n.pos.z.toFixed(2), visible: n.visible })) ?? [],
      };
    },
    getStats() {
      return { ...game.stats, fps: Math.round(game.rc.fps), pixelRatio: game.rc.renderer.getPixelRatio(), travelled: game.player?.travelled ?? 0,
        kinematics: { hero: { maxYawRadPerSec: game.player?.maxYawRate ?? 0 } } };
    },
    async sendAction(a: { type: string; [k: string]: unknown }) {
      switch (a.type) {
        case 'newGame': await game.newGame((a.gender as 'f' | 'm') ?? 'f'); break;
        case 'goto': await game.goTo(String(a.scene), String(a.spawn ?? 'start')); break;
        case 'interact': game.input.fire('interact'); break;
        case 'interactWith': {
          const it = game.scene.interactables.find((i) => i.id === a.id);
          if (it) { game.player.place(it.pos.x + Number(a.dx ?? 0), it.pos.z + Number(a.dz ?? 0.4), Math.atan2(-Number(a.dx ?? 0), -Number(a.dz ?? 0.4))); }
          return !!it;
        }
        case 'place': game.player.place(Number(a.x), Number(a.z), Number(a.yaw ?? 0)); break;
        case 'time': game.state.minutes = Number(a.minutes); break;
        case 'quality': game.settings.quality = a.value as 'low'; game.applySettings(); break;
        case 'save': return game.saveNow();
        case 'continue': await game.continueGame(); break;
        case 'outfit': game.state.outfit = String(a.id); game.playerChar.setAppearance(protagonistAppearance(game.state.gender, game.state.outfit)); break;
        case 'camera': if (a.yaw !== undefined) game.camera.setYaw(Number(a.yaw)); if (a.zoom !== undefined) game.camera.zoom(Number(a.zoom)); break;
        case 'closeUI': game.ui.closeDialogue(); game.ui.closeModal(); break;
      }
      return true;
    },
    runSelfTests() {
      const r: { name: string; pass: boolean; detail?: string }[] = [];
      const p = game.player?.pos;
      r.push({ name: 'player position finite', pass: !!p && Number.isFinite(p.x) && Number.isFinite(p.z) });
      r.push({ name: 'player inside scene bounds', pass: !!p && p.x >= game.scene.col.bounds.minX - 0.01 && p.x <= game.scene.col.bounds.maxX + 0.01 && p.z >= game.scene.col.bounds.minZ - 0.01 && p.z <= game.scene.col.bounds.maxZ + 0.01 });
      r.push({ name: 'player not inside a collider', pass: !!p && (game.player.seat !== null || !game.scene.col.blocked(p.x, p.z, 0.2)) });
      r.push({ name: 'npcs finite', pass: game.scene.npcs.every((n) => Number.isFinite(n.pos.x) && Number.isFinite(n.pos.z)) });
      r.push({ name: 'draw calls within budget', pass: game.stats.drawCalls <= 250, detail: String(game.stats.drawCalls) });
      r.push({ name: 'loading overlay hidden', pass: !document.getElementById('boot') });
      // OpenGame normalises a name → { pass, detail } map into per-check assertions.
      return Object.fromEntries(r.map((x) => [x.name, { pass: x.pass, detail: x.detail }]));
    },
  };
  (window as unknown as { __omGame: typeof api; __game: Game }).__omGame = api;
  (window as unknown as { __game: Game }).__game = game;
}
