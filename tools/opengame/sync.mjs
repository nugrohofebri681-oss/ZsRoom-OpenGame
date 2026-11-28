#!/usr/bin/env node
// Push the production build of ZsRoom into an OpenGame workspace draft and run
// OpenGame's own toolchain on it: validate → playtest (headless Chrome, scripted
// input, window.__omGame self-tests) → capture_cover → update_meta.
//
// Usage:
//   npm run build
//   OPENGAME_DIR=/path/to/opengame MOTION_DATA_DIR=$HOME/.opengame/workspace \
//     node tools/opengame/sync.mjs [--id <gameId>] [--skip-playtest]
//
// The game id is remembered in tools/opengame/.game-id (git-ignored, per machine).
import fs from 'node:fs';
import path from 'node:path';
import { connect, textOf } from './mcp-client.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const dist = path.join(root, 'dist');
const idFile = path.join(root, 'tools/opengame/.game-id');
const args = process.argv.slice(2);
const argId = args.includes('--id') ? args[args.indexOf('--id') + 1] : null;
const skipPlaytest = args.includes('--skip-playtest');
const report = { startedAt: new Date().toISOString(), steps: [] };
const log = (step, ok, detail) => { report.steps.push({ step, ok, detail }); console.log(`${ok ? '✓' : '✗'} ${step}${detail ? `\n${String(detail).slice(0, 3000)}` : ''}`); };

if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error('Run `npm run build` first.'); process.exit(1); }

function walk(dir, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.posix.join(base, e.name);
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

const c = connect();
try {
  await c.init();
  let id = argId ?? (fs.existsSync(idFile) ? fs.readFileSync(idFile, 'utf8').trim() : null);
  if (id) {
    const r = await c.call('openmotion_game_get', { id });
    if (r.isError) id = null;
  }
  if (!id) {
    const r = await c.call('openmotion_game_create', { prompt: 'ZsRoom: cozy stylized 3D life simulation set in Batuphat, Lhokseumawe (Aceh). Bedroom, house, street, convenience store and warkop.', style: '3d', orientation: 'landscape' });
    id = JSON.parse(textOf(r)).game.id;
    log('openmotion_game_create', true, `new draft ${id}`);
  }
  fs.writeFileSync(idFile, id);

  // ---- write build + design docs ----
  // OpenGame accepts game text source only (html/js/css); icon + PWA manifest are dropped from the OpenGame copy.
  const files = walk(dist).filter((f) => /\.(html|js|css)$/.test(f)).map((f) => {
    let content = fs.readFileSync(path.join(dist, f), 'utf8');
    if (f === 'index.html') content = content.replace(/<link rel="(?:icon|manifest)"[^>]*>\n?/g, '');
    return { path: f, content };
  });
  const design = path.join(root, 'tools/opengame/design');
  for (const f of fs.readdirSync(design)) files.push({ path: `design/${f}`, content: fs.readFileSync(path.join(design, f), 'utf8') });
  // Remove the starter scaffold entry so it cannot shadow the real game.
  files.push({ path: 'client.js', content: '// superseded by the ZsRoom Vite build (assets/index-*.js)\n' });
  files.push({ path: 'style.css', content: '/* superseded by the ZsRoom Vite build */\n' });
  const w = await c.call('openmotion_game_write_files', { id, files });
  log('openmotion_game_write_files', !w.isError, `${files.length} files · ${textOf(w).slice(0, 300)}`);
  if (w.isError) throw new Error('write_files failed — aborting so later steps do not test a stale build');

  const v = await c.call('openmotion_game_validate', { id });
  log('openmotion_game_validate', !v.isError, textOf(v));

  if (!skipPlaytest) {
    const script = [
      { type: 'wait', ms: 1500 },
      { type: 'screenshot', label: 'bedroom-start' },
      { type: 'key', key: 'd', event: 'down' }, { type: 'wait', ms: 1800 }, { type: 'key', key: 'd', event: 'up' },
      { type: 'key', key: 's', event: 'down' }, { type: 'burst', count: 4, intervalMs: 120, label: 'walk' }, { type: 'wait', ms: 900 }, { type: 'key', key: 's', event: 'up' },
      { type: 'screenshot', label: 'bedroom-walked' },
      { type: 'action', action: { type: 'goto', scene: 'street', spawn: 'home' } },
      { type: 'wait', ms: 2500 },
      { type: 'key', key: 's', event: 'down' }, { type: 'wait', ms: 2500 }, { type: 'key', key: 's', event: 'up' },
      { type: 'screenshot', label: 'street' },
      { type: 'action', action: { type: 'goto', scene: 'warkop', spawn: 'fromStreet' } },
      { type: 'wait', ms: 2500 },
      { type: 'screenshot', label: 'warkop' },
    ];
    const p = await c.call('openmotion_game_playtest', { id, clients: 1, durationMs: 30000, waitForReadyMs: 30000, scripts: [script] }, 900000);
    log('openmotion_game_playtest', !p.isError, textOf(p));
    fs.writeFileSync(path.join(root, 'tools/opengame/last-playtest.json'), textOf(p));
  }

  const cov = await c.call('openmotion_game_capture_cover', { id, delayMs: 4000, waitForReadyMs: 30000, actions: [{ type: 'action', action: { type: 'time', minutes: 1050 } }, { type: 'wait', ms: 2500 }] }, 300000);
  log('openmotion_game_capture_cover', !cov.isError, textOf(cov));

  const meta = await c.call('openmotion_game_update_meta', {
    id,
    title: 'ZsRoom — OpenGame Edition',
    description: 'A cozy stylized 3D life-sim set in Batuphat, Lhokseumawe. Wake up in Zila\'s room, run an errand for Mom at TokoKita 24, and meet a friend over kopi sanger at Warkop Kupi Seulanga.',
    controls: 'WASD/arrows move · Shift run · E interact · Q/R rotate camera · wheel zoom · I bag · Esc pause. Touch: left joystick + action button.',
    ...(cov.isError ? {} : { cover: 'assets/cover.png' }),
    i18n: { 'zh-CN': { title: 'ZsRoom — OpenGame 版', description: '在亚齐洛克肖马韦巴图帕特的温馨 3D 生活模拟：从房间醒来，帮妈妈去便利店买糖，再去咖啡馆和朋友喝一杯 sanger 咖啡。', controls: 'WASD/方向键移动 · Shift 跑步 · E 互动 · Q/R 旋转镜头 · 滚轮缩放 · I 背包 · Esc 暂停。触屏：左侧摇杆 + 动作按钮。' } },
  });
  log('openmotion_game_update_meta', !meta.isError, textOf(meta).slice(0, 400));
  const g = await c.call('openmotion_game_get', { id });
  log('openmotion_game_get', !g.isError, textOf(g).slice(0, 600));
} catch (e) {
  log('exception', false, e?.stack ?? e);
  process.exitCode = 1;
} finally {
  c.close();
  report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(root, 'tools/opengame/last-sync.json'), JSON.stringify(report, null, 2));
}
