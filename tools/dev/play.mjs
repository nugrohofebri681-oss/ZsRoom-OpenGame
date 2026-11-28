// Dev helper: drive the game and screenshot. node tools/dev/play.mjs <out-prefix> '<json steps>'
// steps: [{action:{...}}, {wait:ms}, {shot:'name'}, {key:'KeyW', ms:800}, {eval:'js'}, {viewport:[w,h]}]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [prefix, json, url = 'http://localhost:5173/'] = process.argv.slice(2);
const steps = JSON.parse(json);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const vp = steps.find((s) => s.viewport)?.viewport ?? [1280, 720];
const p = await b.newPage({ viewport: { width: vp[0], height: vp[1] }, hasTouch: !!steps.find((s) => s.touch), isMobile: !!steps.find((s) => s.touch) });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await p.goto(url);
await p.waitForFunction(() => window.__omGame && window.__omGame.phase === 'menu', null, { timeout: 60000 });
for (const s of steps) {
  if (s.action) console.log('action', s.action.type, JSON.stringify(await p.evaluate((a) => window.__omGame.sendAction(a), s.action)));
  if (s.wait) await p.waitForTimeout(s.wait);
  if (s.key) { await p.keyboard.down(s.key); await p.waitForTimeout(s.ms ?? 500); await p.keyboard.up(s.key); }
  if (s.press) await p.keyboard.press(s.press);
  if (s.click) await p.click(s.click);
  if (s.eval) console.log('eval', JSON.stringify(await p.evaluate(s.eval)));
  if (s.shot) await p.screenshot({ path: `${prefix}${s.shot}.png` });
}
console.log('state', JSON.stringify(await p.evaluate(() => window.__omGame.getState())).slice(0, 600));
console.log('stats', JSON.stringify(await p.evaluate(() => window.__omGame.getStats())));
console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 10).join('\n') : 'no console errors');
await b.close();
