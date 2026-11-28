import { Game, type SceneFactory } from './core/game';
import { BedroomScene } from './scenes/bedroom';
import { HouseScene } from './scenes/house';
import { StreetScene } from './scenes/street';
import { StoreScene } from './scenes/store';
import { WarkopScene } from './scenes/warkop';
import { installTestHooks } from './core/testhooks';

const boot = document.createElement('div');
boot.id = 'boot';
boot.innerHTML = '<div><div class="l">Zs<span>Room</span></div><div class="bar"><i></i></div><p>OpenGame Edition</p></div>';
document.body.append(boot);

const factories: Record<string, SceneFactory> = {
  bedroom: (g) => new BedroomScene(g),
  house: (g) => new HouseScene(g),
  street: (g) => new StreetScene(g),
  store: (g) => new StoreScene(g),
  warkop: (g) => new WarkopScene(g),
};

async function start() {
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  const game = new Game(canvas, factories);
  installTestHooks(game);
  try {
    await game.boot();
  } catch (e) {
    console.error(e);
    boot.innerHTML = `<p style="padding:24px;max-width:420px">ZsRoom could not start WebGL on this device. ${String((e as Error)?.message ?? e)}</p>`;
  }
}
start();
