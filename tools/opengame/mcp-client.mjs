#!/usr/bin/env node
// Minimal JSON-RPC stdio client for the OpenGame MCP server (mcp.ts).
// Usage:
//   OPENGAME_DIR=/path/to/opengame MOTION_DATA_DIR=/path/to/workspace \
//     node tools/opengame/mcp-client.mjs <tool-name> '<json-args>'
//   node tools/opengame/mcp-client.mjs --list
//   node tools/opengame/mcp-client.mjs --resource openmotion://workflow/game/start
import { spawn } from 'node:child_process';
import path from 'node:path';

export function connect({ opengameDir = process.env.OPENGAME_DIR, dataDir = process.env.MOTION_DATA_DIR } = {}) {
  if (!opengameDir) throw new Error('Set OPENGAME_DIR to the OpenGame checkout');
  if (!dataDir) throw new Error('Set MOTION_DATA_DIR to the OpenGame workspace directory');
  const child = spawn(process.execPath, ['--experimental-strip-types', path.join(opengameDir, 'mcp.ts')], {
    cwd: opengameDir,
    env: { ...process.env, MOTION_DATA_DIR: dataDir, OPENMOTION_AUTO_UPDATE: '0' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let buf = '';
  let nextId = 1;
  const pending = new Map();
  child.stdout.on('data', (d) => {
    buf += d.toString();
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.id != null && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    }
  });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  const request = (method, params, timeoutMs = 600000) => new Promise((resolve, reject) => {
    const id = nextId++;
    const t = setTimeout(() => { pending.delete(id); reject(new Error(`timeout ${method}\n${stderr.slice(-2000)}`)); }, timeoutMs);
    pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const notify = (method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  return {
    async init() {
      const r = await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'zsroom-tools', version: '1.0.0' } });
      notify('notifications/initialized', {});
      return r;
    },
    listTools: () => request('tools/list', {}),
    readResource: (uri) => request('resources/read', { uri }),
    call: (name, args, timeoutMs) => request('tools/call', { name, arguments: args }, timeoutMs),
    close: () => child.kill(),
    get stderr() { return stderr; },
  };
}

export function textOf(result) {
  return (result?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, json] = process.argv.slice(2);
  const c = connect();
  try {
    await c.init();
    if (cmd === '--list') {
      const r = await c.listTools();
      for (const t of r.tools) console.log(t.name);
    } else if (cmd === '--resource') {
      const r = await c.readResource(json);
      console.log(r.contents.map((x) => x.text).join('\n'));
    } else {
      const r = await c.call(cmd, json ? JSON.parse(json) : {});
      console.log(textOf(r));
      if (r.isError) process.exitCode = 1;
    }
  } catch (e) {
    console.error(String(e?.message || e));
    process.exitCode = 1;
  } finally {
    c.close();
  }
}
