// ZsRoom end-to-end playtest (Playwright + headless Chromium/SwiftShader).
// Drives the real game with keyboard, mouse and touch input and checks the
// 25 acceptance scenarios from the production brief. Results are written to
// tests/out/results.json and screenshots to tests/out/*.png.
//
//   npm run build && npx vite preview --port 4174 &
//   node tests/e2e.mjs http://localhost:4174/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] ?? 'http://localhost:4174/';
const Q = process.argv[3] ?? 'low';
const OUT = path.resolve('tests/out');
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const consoleErrors = [];
let current = '';

function record(id, name, pass, detail = '') {
  results.push({ id, name, pass: !!pass, detail: String(detail).slice(0, 1200) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${String(id).padStart(2)}  ${name}${detail ? '  — ' + String(detail).slice(0, 160) : ''}`);
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });

async function openPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport ?? { width: 1280, height: 720 }, hasTouch: !!opts.touch, isMobile: !!opts.touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${current}] ${m.text()}`); });
  page.on('pageerror', (e) => consoleErrors.push(`[${current}] PAGEERROR ${e.message}`));
  page.on('requestfailed', (r) => consoleErrors.push(`[${current}] REQUESTFAILED ${r.url()}`));
  await page.goto(`${BASE}?quality=${Q}`);
  await page.waitForFunction(() => window.__omGame && window.__omGame.phase === 'menu', null, { timeout: 90000 });
  return { ctx, page };
}

const st = (page) => page.evaluate(() => window.__omGame.getState());
const stats = (page) => page.evaluate(() => window.__omGame.getStats());
const act = (page, a) => page.evaluate((x) => window.__omGame.sendAction(x), a);
const wait = (page, ms) => page.waitForTimeout(ms);
async function hold(page, key, ms) { await page.keyboard.down(key); await wait(page, ms); await page.keyboard.up(key); }
async function waitScene(page, id, timeout = 20000) {
  try {
    await page.waitForFunction((s) => { const g = window.__omGame.getState(); return g.scene === s && g.phase === 'playing'; }, id, { timeout });
  } catch (e) {
    await shot(page, `fail-${id}`);
    const g = await st(page);
    throw new Error(`waitScene(${id}) timed out; state=${JSON.stringify({ scene: g.scene, phase: g.phase, player: g.player, focused: g.focused, dialogue: !!(await page.$('#dialogue')), modal: !!(await page.$('#modal')) })}`);
  }
  await wait(page, 500);
}
async function shot(page, name) { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
/** Stand next to an interactable, facing it, then press E (real key). */
async function useThing(page, id, dx = 0, dz = 0.5) {
  let ok = false;
  for (let attempt = 0; attempt < 4 && !ok; attempt++) {
    await act(page, { type: 'interactWith', id, dx, dz });
    ok = await page.waitForFunction((i) => window.__omGame.getState().focused === i, id, { timeout: 4000 }).then(() => true, () => false);
  }
  await wait(page, 350);
  await page.keyboard.press('KeyE');
  await wait(page, 400);
  return ok;
}
async function advanceDialogue(page, times = 6) {
  for (let i = 0; i < times; i++) {
    const open = await page.$('#dialogue');
    if (!open) return;
    const btn = await page.$('#dialogue .choices button');
    if (btn) await btn.click(); else await page.keyboard.press('KeyE');
    await wait(page, 450);
  }
}

try {
  // ---------------------------------------------------------------- desktop
  current = 'desktop';
  const { page } = await openPage();
  await page.evaluate(() => localStorage.clear());
  record(1, 'Main menu loads', await page.$('#menu') && await page.$('#btnNew'));
  await shot(page, '01-menu');

  await page.click('#btnNew');
  await page.click('#start');
  await waitScene(page, 'bedroom');
  let s = await st(page);
  record(2, 'New game starts', s.phase === 'playing' && s.scene === 'bedroom', `scene=${s.scene}`);

  let k = await stats(page);
  record(3, 'Bedroom renders', k.drawCalls > 20 && k.triangles > 20000, `draws=${k.drawCalls} tris=${k.triangles}`);
  await wait(page, 1500);
  await shot(page, '03-bedroom-day');

  const p0 = (await st(page)).player;
  await hold(page, 'KeyD', 1600);
  await hold(page, 'KeyW', 900);
  const p1 = (await st(page)).player;
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  record(4, 'Character responds to movement (WASD)', moved > 0.8, `moved=${moved.toFixed(2)}m anim=${p1.anim}`);

  // collision: walk west into the bed from the open floor
  await act(page, { type: 'place', x: 0.4, z: 0.3, yaw: -Math.PI / 2 });
  await act(page, { type: 'camera', yaw: 0 });
  await wait(page, 500);
  await hold(page, 'ArrowLeft', 2500);
  const pc = (await st(page)).player;
  // bed collider spans x ≤ -0.25; player radius 0.26 → x must stay ≥ ~0.0
  await act(page, { type: 'place', x: 0.4, z: -1.0, yaw: 0 });
  await hold(page, 'ArrowUp', 2000);
  const pd = (await st(page)).player;
  record(5, 'Character collision (bed + desk)', pc.x > -0.05 && pd.z > -1.4, `stoppedAtBed x=${pc.x} stoppedAtDesk z=${pd.z}`);

  await useThing(page, 'bed-sit', 0, 0.4);
  s = await st(page);
  const sitOk = s.player.seated && s.player.anim === 'sit';
  await page.keyboard.press('KeyE'); await wait(page, 500);
  const stood = !(await st(page)).player.seated;
  record(6, 'Bed interaction (sit / stand)', sitOk && stood, `seated=${sitOk} stoodUp=${stood}`);

  await useThing(page, 'desk', 0, 0.45);
  s = await st(page);
  record(7, 'Desk interaction (sit at desk)', s.player.seated && s.player.anim === 'sitDesk', `anim=${s.player.anim}`);
  await hold(page, 'KeyS', 300); await wait(page, 400);

  const before = (await st(page)).lightsOn.bedroom;
  await useThing(page, 'switch', -0.4, 0);
  const after = (await st(page)).lightsOn.bedroom;
  record(8, 'Light switch interaction', before !== after, `${before} → ${after}`);
  await act(page, { type: 'time', minutes: 20 * 60 + 30 });
  await wait(page, 1200);
  await shot(page, '08-bedroom-night-lights');
  await useThing(page, 'switch', -0.4, 0);
  await act(page, { type: 'time', minutes: 21 * 60 });
  await wait(page, 1000);
  await shot(page, '08b-bedroom-night-lamp');
  await act(page, { type: 'time', minutes: 8 * 60 });

  // extra bedroom interactions
  await useThing(page, 'curtains', 0, 0.45); await wait(page, 600);
  await useThing(page, 'wardrobe', -0.5, 0);
  const wardrobeOpen = !!(await page.$('#modal'));
  if (wardrobeOpen) { const btns = await page.$$('#modal .row .btn'); if (btns[1]) await btns[1].click(); await wait(page, 400); }
  const outfit = (await st(page)).outfit;
  record('6b', 'Wardrobe UI changes outfit', wardrobeOpen && outfit === 'f_daily', `outfit=${outfit}`);
  await useThing(page, 'cat:oyen', 0, 0.6);
  await advanceDialogue(page, 2);

  await useThing(page, 'door', -0.4, 0);
  await waitScene(page, 'house');
  record(9, 'Bedroom exit works', true);
  s = await st(page);
  record(10, 'House interior loads', s.scene === 'house');
  await shot(page, '10-house');

  // story: Mak gives the sugar errand
  const money0 = s.money;
  await useThing(page, 'npc:mak', -0.8, 0);
  await wait(page, 500);
  const dialogueShown = !!(await page.$('#dialogue'));
  await shot(page, '10b-dialogue');
  await advanceDialogue(page, 6);
  s = await st(page);
  record('10b', 'Dialogue + quest start (Mak)', dialogueShown && s.flags.q_gula === 'active' && s.money === money0 + 20000, `quest=${s.flags.q_gula} money=${s.money}`);

  await useThing(page, 'front', 0, -0.4);
  await waitScene(page, 'street');
  record(11, 'Exterior transition works', (await st(page)).scene === 'street');
  await wait(page, 1500);
  await shot(page, '11-street-home');

  // walk (real input) from the gate across the road to TokoKita
  await act(page, { type: 'place', x: -6.0, z: -6.4, yaw: 0 });
  await act(page, { type: 'camera', yaw: 0 });
  await wait(page, 600);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => window.__omGame.getState().player.z > 6.2, null, { timeout: 30000 }).catch(() => {});
  await page.keyboard.up('KeyS');
  await page.keyboard.up('ShiftLeft');
  await wait(page, 400);
  s = await st(page);
  record(12, 'Neighbourhood traversable (walked across the road)', s.player.z > 6, `z=${s.player.z}`);
  await act(page, { type: 'place', x: -8, z: 7.0, yaw: Math.PI });
  await wait(page, 1500);
  await shot(page, '12-store-exterior');

  await useThing(page, 'storeDoor', 0, -0.6);
  await waitScene(page, 'store');
  record(13, 'Convenience store entrance works', (await st(page)).scene === 'store');
  k = await stats(page);
  record(14, 'Store interior renders', k.triangles > 20000, `draws=${k.drawCalls} tris=${k.triangles}`);
  await shot(page, '14-store');

  await useThing(page, 'npc:kakNisa', 1.45, 0);
  await page.waitForSelector('#dialogue .choices button', { timeout: 8000 }).catch(() => page.keyboard.press('KeyE'));
  const c0 = await page.waitForSelector('#dialogue .choices button', { timeout: 8000 }).catch(() => null);
  if (c0) await c0.click();
  await wait(page, 500);
  await advanceDialogue(page, 2);
  await page.waitForSelector('#modal .row .btn', { timeout: 8000 }).catch(() => {});
  // shop modal: buy sugar (first row) and a tea
  const buy = await page.$$('#modal .row .btn');
  if (buy[0]) await buy[0].click();
  if (buy[2]) await buy[2].click();
  await shot(page, '15-shop');
  await page.click('#modal [data-close]').catch(() => {});
  await wait(page, 400);
  s = await st(page);
  record(15, 'Store interaction (cashier dialogue + shop purchase)', s.inventory.gula === 1, `inv=${JSON.stringify(s.inventory)} money=${s.money}`);

  await useThing(page, 'exit', 0, -0.4);
  await waitScene(page, 'street');
  record(16, 'Store exit works', (await st(page)).scene === 'street');

  await act(page, { type: 'place', x: 10, z: 7.4, yaw: Math.PI });
  await wait(page, 1500);
  await shot(page, '16-warkop-exterior');
  await useThing(page, 'warkopDoor', 0, -0.7);
  await waitScene(page, 'warkop');
  record(17, 'Warkop (cafe) entrance works', (await st(page)).scene === 'warkop');
  await shot(page, '17-warkop');

  await useThing(page, 'npc:dimas', 0, 0.75);
  await advanceDialogue(page, 6);
  s = await st(page);
  const dimasOk = s.flags.dimas_talked === true;
  await useThing(page, 'seat0', 0, 0);
  const seatedCafe = (await st(page)).player.seated;
  record(18, 'Cafe interaction (talk to friend, sit at table)', dimasOk && seatedCafe, `dimas=${dimasOk} seated=${seatedCafe}`);
  await page.keyboard.press('KeyE'); await wait(page, 400);

  await useThing(page, 'exit', 0, -0.4);
  await waitScene(page, 'street');
  await useThing(page, 'homeDoor', 0, 0.5);
  await waitScene(page, 'house');
  await useThing(page, 'npc:mak', -0.8, 0);
  await advanceDialogue(page, 6);
  s = await st(page);
  record(19, 'Player can return home (and finish the errand)', s.scene === 'house' && s.flags.q_gula === 'done', `quest=${s.flags.q_gula}`);

  const saved = await act(page, { type: 'save' });
  const raw = await page.evaluate(() => localStorage.getItem('zsroom.opengame.save'));
  record(20, 'Save works', saved && raw && JSON.parse(raw).scene === 'house', raw ? `bytes=${raw.length}` : 'no save');

  // memory: repeated transitions must not grow GPU resources unboundedly
  const mem0 = await page.evaluate(() => ({ g: window.__game.rc.renderer.info.memory.geometries, t: window.__game.rc.renderer.info.memory.textures, h: performance.memory?.usedJSHeapSize ?? 0 }));
  for (let i = 0; i < 3; i++) { await act(page, { type: 'goto', scene: 'street', spawn: 'home' }); await act(page, { type: 'goto', scene: 'house', spawn: 'fromStreet' }); }
  await wait(page, 800);
  const mem1 = await page.evaluate(() => ({ g: window.__game.rc.renderer.info.memory.geometries, t: window.__game.rc.renderer.info.memory.textures, h: performance.memory?.usedJSHeapSize ?? 0 }));

  // reload → Continue
  await page.reload();
  await page.waitForFunction(() => window.__omGame && window.__omGame.phase === 'menu', null, { timeout: 90000 });
  const hasContinue = !!(await page.$('#btnContinue'));
  if (hasContinue) await page.click('#btnContinue');
  await waitScene(page, 'house');
  s = await st(page);
  record(21, 'Load works (reload → Continue restores scene, quest, money)', hasContinue && s.scene === 'house' && s.flags.q_gula === 'done', `scene=${s.scene} money=${s.money}`);

  // graphics presets
  await act(page, { type: 'quality', value: 'low' });
  await wait(page, 1500);
  const low = await page.evaluate(() => ({ shadows: window.__game.rc.renderer.shadowMap.enabled, pr: window.__game.rc.renderer.getPixelRatio(), q: window.__game.rc.quality }));
  await act(page, { type: 'quality', value: 'high' });
  await wait(page, 1500);
  const high = await page.evaluate(() => ({ shadows: window.__game.rc.renderer.shadowMap.enabled, q: window.__game.rc.quality }));
  record(24, 'Graphics settings apply (low ↔ high)', !low.shadows && low.pr <= 1 && high.shadows && low.q === 'low' && high.q === 'high', JSON.stringify({ low, high }));

  const self = await page.evaluate(() => window.__omGame.runSelfTests());
  record('ST', 'runSelfTests invariants', self.pass, JSON.stringify(self.results.filter((r) => !r.pass)));
  const perf = await stats(page);
  fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify({ desktop: perf, memBefore: mem0, memAfter: mem1 }, null, 2));
  record('MEM', 'No GPU resource leak across 6 transitions', mem1.g <= mem0.g + 40 && mem1.t <= mem0.t + 4, `geometries ${mem0.g}→${mem1.g}, textures ${mem0.t}→${mem1.t}, heap ${(mem0.h / 1e6).toFixed(0)}→${(mem1.h / 1e6).toFixed(0)}MB`);
  await page.context().close();

  // ---------------------------------------------------------------- mobile
  current = 'mobile';
  const m = await openPage({ viewport: { width: 844, height: 390 }, touch: true });
  await m.page.evaluate(() => localStorage.clear());
  await m.page.tap('#btnNew');
  await m.page.tap('#start');
  await waitScene(m.page, 'bedroom');
  const joyBox = await m.page.$eval('#joy', (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.x, y: r.y, w: r.width, h: r.height, vis: cs.display !== 'none' }; });
  const actBox = await m.page.$eval('#actBtn', (e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  record(22, 'Mobile controls render (joystick + action button, no overflow)', joyBox.vis && joyBox.w >= 100 && actBox.w >= 56 && !overflow, JSON.stringify({ joyBox, actBox, overflow }));
  await wait(m.page, 1200);
  await shot(m.page, '22-mobile');
  const mp0 = (await st(m.page)).player;
  const cx = joyBox.x + joyBox.w / 2, cy = joyBox.y + joyBox.h / 2;
  const cdp = await m.page.context().newCDPSession(m.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + i * 5, y: cy - i * 2, id: 1 }] }); await wait(m.page, 30); }
  await wait(m.page, 900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(m.page, 300);
  const mp1 = (await st(m.page)).player;
  const mm = Math.hypot(mp1.x - mp0.x, mp1.z - mp0.z);
  record(23, 'Mobile movement (virtual joystick touch)', mm > 0.5, `moved=${mm.toFixed(2)}m`);
  // touch interact button
  await act(m.page, { type: 'interactWith', id: 'bed-sit', dx: 0, dz: 0.4 });
  await wait(m.page, 300);
  await m.page.tap('#actBtn');
  await wait(m.page, 500);
  record('23b', 'Mobile interact button', (await st(m.page)).player.seated);
  const mstats = await stats(m.page);
  fs.writeFileSync(path.join(OUT, 'perf-mobile.json'), JSON.stringify(mstats, null, 2));
  await m.ctx.close();
} catch (e) {
  record('X', `Test harness exception in ${current}`, false, e.stack ?? e);
}

record('CE', 'No console errors / failed requests', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
await browser.close();
const pass = results.filter((r) => r.pass).length;
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ date: new Date().toISOString(), base: BASE, pass, total: results.length, results, consoleErrors }, null, 2));
console.log(`\n${pass}/${results.length} checks passed`);
process.exitCode = pass === results.length ? 0 : 1;
