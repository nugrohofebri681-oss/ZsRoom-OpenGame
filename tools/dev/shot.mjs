// Dev helper: screenshot a URL. node tools/dev/shot.mjs <url> <out.png> [w] [h] [waitMs]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, w = '1280', h = '720', wait = '1500'] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await p.goto(url);
await p.waitForTimeout(+wait);
await p.screenshot({ path: out });
console.log(errs.slice(0, 10).join('\n') || 'no console errors');
await b.close();
