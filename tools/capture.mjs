// Visual QA capture: real in-game renders at High quality → docs/screenshots/*.jpg
//   npm run build && npx vite preview --port 4174 &   node tools/capture.mjs http://localhost:4174/
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] ?? 'http://localhost:4174/';
const OUT = 'docs/screenshots';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function session(vp, touch, fn) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.goto(`${BASE}?quality=high`);
  await p.waitForFunction(() => window.__omGame?.phase === 'menu', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  await fn(p);
  await ctx.close();
}
const act = (p, a) => p.evaluate((x) => window.__omGame.sendAction(x), a);
const settle = (p, ms = 3500) => p.waitForTimeout(ms);
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82 });
const hideHint = (p) => p.evaluate(() => { document.getElementById('hint')?.classList.add('hidden'); document.getElementById('toasts').innerHTML = ''; });

await session({ width: 1280, height: 720 }, false, async (p) => {
  await settle(p, 4000); await shot(p, '00-main-menu');
  await act(p, { type: 'newGame', gender: 'f' }); await settle(p, 1500); await hideHint(p);
  await act(p, { type: 'time', minutes: 9 * 60 }); await settle(p); await hideHint(p); await shot(p, '01-bedroom-day');
  await act(p, { type: 'time', minutes: 17 * 60 + 20 }); await settle(p); await hideHint(p); await shot(p, '02-bedroom-sunset');
  await p.evaluate(() => { window.__game.state.lightsOn.bedroom = true; });
  await act(p, { type: 'time', minutes: 21 * 60 }); await settle(p); await hideHint(p); await shot(p, '03-bedroom-night');
  // character close-up: zoom in
  await act(p, { type: 'time', minutes: 10 * 60 });
  await p.evaluate(() => { window.__game.state.lightsOn.bedroom = false; });
  await act(p, { type: 'place', x: 0.4, z: 0.6, yaw: 0.6 });
  await act(p, { type: 'camera', zoom: -4 }); await settle(p); await hideHint(p); await shot(p, '04-character-zila');
  await act(p, { type: 'camera', zoom: 4 });
  await act(p, { type: 'goto', scene: 'house', spawn: 'fromBedroom' }); await settle(p); await shot(p, '05-house-interior');
  await act(p, { type: 'outfit', id: 'f_daily' });
  await act(p, { type: 'goto', scene: 'street', spawn: 'home' }); await act(p, { type: 'time', minutes: 9 * 60 + 30 }); await settle(p, 4500); await shot(p, '06-house-exterior');
  await act(p, { type: 'place', x: -2, z: 0.5, yaw: 1.4 }); await settle(p, 4000); await shot(p, '07-residential-street');
  await act(p, { type: 'place', x: -8, z: 7.2, yaw: Math.PI }); await settle(p, 4500); await shot(p, '08-store-exterior');
  await act(p, { type: 'time', minutes: 17 * 60 + 40 }); await act(p, { type: 'place', x: 9, z: 1.0, yaw: 0.5 }); await settle(p, 4500); await shot(p, '09-street-sunset');
  await act(p, { type: 'time', minutes: 20 * 60 + 30 }); await act(p, { type: 'place', x: -4, z: -1.0, yaw: 0.5 }); await settle(p, 4500); await shot(p, '10-street-night');
  await act(p, { type: 'time', minutes: 10 * 60 });
  await act(p, { type: 'goto', scene: 'store', spawn: 'fromStreet' }); await settle(p); await shot(p, '11-store-interior');
  await act(p, { type: 'goto', scene: 'warkop', spawn: 'fromStreet' }); await settle(p); await shot(p, '12-warkop-interior');
  await act(p, { type: 'interactWith', id: 'npc:dimas', dx: 0, dz: 0.75 }); await settle(p, 1200);
  await p.keyboard.press('KeyE'); await settle(p, 2500); await shot(p, '13-desktop-dialogue');
});
await session({ width: 844, height: 390 }, true, async (p) => {
  await settle(p, 3000); await shot(p, '14-mobile-menu');
  await act(p, { type: 'newGame', gender: 'm' }); await settle(p, 4000); await hideHint(p); await shot(p, '15-mobile-gameplay-rafi');
});
await b.close();
console.log(fs.readdirSync(OUT).join('\n'));
