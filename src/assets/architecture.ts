import * as THREE from 'three';
import { batchStatic, blob, cyl, group, mesh, plane, rbox, sphere, torus } from '../rendering/geo';
import { mat, pictureMat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { Tex } from '../rendering/textures';
import { lampGlow } from './furniture';
import type { CollisionWorld } from '../gameplay/collision';

// ---------------------------------------------------------------------------
// Interior room shell with cutaway walls
// ---------------------------------------------------------------------------

export type WallSide = 'n' | 's' | 'e' | 'w';
export interface Opening { wall: WallSide; at: number; width: number; kind: 'door' | 'window' | 'arch'; height?: number; sill?: number; leaf?: number }

export interface RoomOpts {
  w: number; d: number; h?: number;
  floor: { color: number; surface: 'planks' | 'tile' | 'terrazzo' | 'wood'; repeat?: number };
  wall: number; wainscot?: number; trim?: number;
  openings?: Opening[];
  view?: 'garden' | 'street' | 'none';
}

export interface CutawayWall { obj: THREE.Object3D; normal: THREE.Vector3; t: number; low: number }

/**
 * Build a room: floor, four walls (split around openings), baseboards,
 * window frames with an outside view card. Walls facing the camera are
 * collected in `cutaway` so the scene can lower them (dollhouse view).
 */
export function room(o: RoomOpts, col: CollisionWorld) {
  const H = o.h ?? 2.8, T = 0.14;
  const g = group();
  const cutaway: CutawayWall[] = [];
  const fl = mesh(rbox(o.w + 0.02, 0.1, o.d + 0.02, 0.01, 1), mat(o.floor.color, o.floor.surface, { repeat: o.floor.repeat ?? Math.max(1, Math.round(o.w / 1.6)) }), 0, -0.05, 0, { shadow: false });
  g.add(fl);
  const wallM = mat(o.wall, 'plaster', { repeat: 2 });
  const wainM = o.wainscot !== undefined ? mat(o.wainscot, 'plaster', { repeat: 2 }) : null;
  const trimM = mat(o.trim ?? P.white, 'matte', { roughness: 0.6 });
  const sides: Record<WallSide, { len: number; pos: THREE.Vector3; ry: number; normal: THREE.Vector3 }> = {
    n: { len: o.w + T * 2, pos: new THREE.Vector3(0, 0, -o.d / 2 - T / 2), ry: 0, normal: new THREE.Vector3(0, 0, 1) },
    s: { len: o.w + T * 2, pos: new THREE.Vector3(0, 0, o.d / 2 + T / 2), ry: Math.PI, normal: new THREE.Vector3(0, 0, -1) },
    e: { len: o.d, pos: new THREE.Vector3(o.w / 2 + T / 2, 0, 0), ry: -Math.PI / 2, normal: new THREE.Vector3(-1, 0, 0) },
    w: { len: o.d, pos: new THREE.Vector3(-o.w / 2 - T / 2, 0, 0), ry: Math.PI / 2, normal: new THREE.Vector3(1, 0, 0) },
  };
  const windows: THREE.Object3D[] = [];
  for (const side of ['n', 's', 'e', 'w'] as WallSide[]) {
    const s = sides[side];
    const wg = group(s.pos.x, 0, s.pos.z, s.ry);
    // `at` is a world coordinate (x for n/s walls, z for e/w walls); convert to wall-local x
    const flip = side === 's' || side === 'w' ? -1 : 1;
    const ops = (o.openings ?? []).filter((p) => p.wall === side).map((p) => ({ ...p, at: p.at * flip })).sort((a, b) => a.at - b.at);
    // local x runs along the wall (interior facing +z local)
    let cursor = -s.len / 2;
    const segs: [number, number][] = [];
    for (const p of ops) { segs.push([cursor, p.at - p.width / 2]); cursor = p.at + p.width / 2; }
    segs.push([cursor, s.len / 2]);
    const addPiece = (x0: number, x1: number, y0: number, y1: number) => {
      if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
      wg.add(mesh(rbox(x1 - x0, y1 - y0, T, 0.01, 1), wallM, (x0 + x1) / 2, (y0 + y1) / 2, 0));
      if (wainM && y0 < 0.9) {
        const top = Math.min(0.9, y1);
        wg.add(mesh(rbox(x1 - x0, top - y0, 0.02, 0.005, 1), wainM, (x0 + x1) / 2, (y0 + top) / 2, T / 2 + 0.01, { shadow: false }));
        if (y1 > 0.9) wg.add(mesh(rbox(x1 - x0, 0.03, 0.035, 0.008, 1), trimM, (x0 + x1) / 2, 0.9, T / 2 + 0.018, { shadow: false }));
      }
      if (y0 < 0.01) wg.add(mesh(rbox(x1 - x0, 0.1, 0.03, 0.008, 1), trimM, (x0 + x1) / 2, 0.05, T / 2 + 0.015, { shadow: false }));
    };
    for (const [a, b] of segs) addPiece(a, b, 0, H);
    for (const p of ops) {
      const x0 = p.at - p.width / 2, x1 = p.at + p.width / 2;
      if (p.kind === 'window') {
        const sill = p.sill ?? 0.85, wh = p.height ?? 1.3;
        addPiece(x0, x1, 0, sill);
        addPiece(x0, x1, sill + wh, H);
        const win = windowUnit(p.width, wh, o.view ?? 'garden');
        win.position.set(p.at, sill, 0);
        wg.add(win);
        windows.push(win);
      } else {
        const dh = p.height ?? 2.1;
        addPiece(x0, x1, dh, H);
        // door frame (architrave)
        const fm = mat(P.teak, 'wood');
        for (const sx of [-1, 1]) wg.add(mesh(rbox(0.07, dh + 0.04, T + 0.04, 0.012), fm, p.at + sx * (p.width / 2 + 0.02), dh / 2, 0));
        wg.add(mesh(rbox(p.width + 0.18, 0.08, T + 0.04, 0.012), fm, p.at, dh + 0.03, 0));
        // threshold
        wg.add(mesh(rbox(p.width, 0.02, T + 0.04, 0.006), fm, p.at, 0.01, 0, { shadow: false }));
        if (p.leaf !== undefined) {
          const dl = doorLeaf(p.width - 0.04, dh - 0.03, p.leaf);
          dl.position.set(p.at, 0, 0);
          wg.add(dl);
        }
      }
    }
    // collision for solid segments (doors are portals handled by scene triggers)
    for (const [a, b] of segs) {
      const mid = (a + b) / 2, len = b - a;
      if (len < 0.01) continue;
      const wx = s.pos.x + Math.cos(s.ry) * mid, wz = s.pos.z - Math.sin(s.ry) * mid;
      col.box(wx, wz, len, T + 0.06, s.ry);
    }
    for (const p of ops) if (p.kind === 'window') {
      const wx = s.pos.x + Math.cos(s.ry) * p.at, wz = s.pos.z - Math.sin(s.ry) * p.at;
      col.box(wx, wz, p.width, T + 0.06, s.ry);
    }
    g.add(wg);
    // merge each wall separately so it can still be lowered for the cutaway view
    const keepWin = windows.filter((w) => w.parent === wg);
    for (const w of keepWin) wg.remove(w);
    batchStatic(wg);
    for (const w of keepWin) wg.add(w);
    wg.userData.dynamic = true;
    cutaway.push({ obj: wg, normal: s.normal, t: 1, low: 0.16 });
  }
  return { group: g, cutaway, windows, height: H };
}

/** Animate cutaway: walls whose interior faces away from the camera drop to a stub. */
export function updateCutaway(walls: CutawayWall[], cam: THREE.Camera, center: THREE.Vector3, dt: number) {
  const toCam = new THREE.Vector3().subVectors(cam.position, center).setY(0).normalize();
  for (const w of walls) {
    // wall normal points into the room; if camera is on the outside of this wall, cut it
    const facing = w.normal.dot(toCam) < -0.25;
    const target = facing ? w.low : 1;
    w.t += (target - w.t) * (1 - Math.exp(-dt * 8));
    w.obj.scale.y = w.t;
  }
}

function viewTexture(kind: 'garden' | 'street') {
  return Tex.canvas(`view-${kind}`, 256, 192, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9cc6df'); g.addColorStop(0.6, '#dcebf0'); g.addColorStop(1, '#cfe0c0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // distant roofs
    ctx.fillStyle = '#b86a4c';
    for (let i = 0; i < 4; i++) { const x = i * 70 + 10; ctx.beginPath(); ctx.moveTo(x, H * 0.62); ctx.lineTo(x + 30, H * 0.5); ctx.lineTo(x + 60, H * 0.62); ctx.fill(); ctx.fillStyle = i % 2 ? '#b86a4c' : '#a65a3d'; }
    ctx.fillStyle = '#efe4d0'; for (let i = 0; i < 4; i++) ctx.fillRect(i * 70 + 14, H * 0.62, 52, H * 0.16);
    // foliage
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#6f9a52', '#4f7a40', '#86ad5e'][i % 3];
      ctx.beginPath(); ctx.arc((i * 37) % W, H * (0.72 + ((i * 13) % 10) / 40), 14 + (i % 5) * 4, 0, Math.PI * 2); ctx.fill();
    }
    if (kind === 'street') { ctx.fillStyle = '#77736e'; ctx.fillRect(0, H * 0.88, W, H * 0.12); }
    // palm silhouette
    ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(W * 0.82, H); ctx.quadraticCurveTo(W * 0.78, H * 0.5, W * 0.84, H * 0.25); ctx.stroke();
    ctx.fillStyle = '#4f7a40';
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.translate(W * 0.84, H * 0.25); ctx.rotate(i * 1.05); ctx.beginPath(); ctx.ellipse(28, 0, 30, 6, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  });
}

/** Window unit: frame, mullions, glass, sill and painted outside view. */
export function windowUnit(w: number, h: number, view: 'garden' | 'street' | 'none' = 'garden') {
  const g = group();
  const fm = mat(P.white, 'matte', { roughness: 0.5 });
  const T = 0.16;
  g.add(mesh(rbox(w, 0.05, T + 0.06, 0.01), fm, 0, 0.025, 0.02));
  g.add(mesh(rbox(w + 0.1, 0.04, 0.12, 0.012), mat(P.oak, 'wood'), 0, 0.02, T / 2 + 0.06));
  g.add(mesh(rbox(w, 0.05, T, 0.01), fm, 0, h - 0.025, 0));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.05, h, T, 0.01), fm, sx * (w / 2 - 0.025), h / 2, 0));
  g.add(mesh(rbox(0.035, h, 0.05, 0.008), fm, 0, h / 2, 0));
  g.add(mesh(rbox(w, 0.035, 0.05, 0.008), fm, 0, h * 0.7, 0));
  g.add(mesh(plane(w - 0.06, h - 0.06), mat(P.glass, 'glass', { opacity: 0.18 }), 0, h / 2, -0.02, { shadow: false }));
  if (view !== 'none') {
    const vm = new THREE.MeshBasicMaterial({ map: viewTexture(view), fog: false });
    const card = mesh(plane(w * 1.25, h * 1.25), vm, 0, h / 2, -0.22, { shadow: false, receive: false });
    g.add(card);
    g.userData.viewMat = vm;
  }
  return g;
}

/** Hinged door leaf with handle. Pivot at hinge; rotate .leaf.rotation.y to open. */
export function doorLeaf(w = 0.86, h = 2.05, color: number = P.teak, glassPanel = false) {
  const g = group();
  const leaf = group(-w / 2, 0, 0);
  const dm = mat(color, 'wood');
  leaf.add(mesh(rbox(w - 0.02, h - 0.02, 0.045, 0.012), dm, w / 2, h / 2, 0));
  if (glassPanel) leaf.add(mesh(plane(w * 0.6, h * 0.45), mat(P.glass, 'glass', { opacity: 0.3 }), w / 2, h * 0.65, 0.025, { shadow: false }));
  else {
    leaf.add(mesh(rbox(w * 0.66, h * 0.36, 0.012, 0.006), mat(color, 'wood'), w / 2, h * 0.7, 0.026));
    leaf.add(mesh(rbox(w * 0.66, h * 0.3, 0.012, 0.006), mat(color, 'wood'), w / 2, h * 0.27, 0.026));
  }
  for (const sz of [1, -1]) leaf.add(mesh(rbox(0.12, 0.03, 0.02, 0.008), mat(P.mustard, 'metal'), w - 0.1, h * 0.48, sz * 0.035));
  g.add(leaf);
  g.userData.leaf = leaf;
  g.userData.dynamic = true;
  return g;
}

// ---------------------------------------------------------------------------
// Exterior architecture
// ---------------------------------------------------------------------------

/** Hip roof as four planar faces with slope-aligned UVs for the tile texture. */
export function hipRoofGeo(w: number, d: number, h: number) {
  const r = Math.max(0, (w - d) / 2);
  const v = [
    [-w / 2, 0, d / 2], [w / 2, 0, d / 2], [r, h, 0], [-r, h, 0], // front (trapezoid)
    [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], [-r, h, 0], [r, h, 0], // back
  ];
  const pos: number[] = [], uv: number[] = [];
  const slope = Math.hypot(d / 2, h);
  const quad = (a: number[], b: number[], c: number[], e: number[]) => {
    for (const p of [a, b, c, a, c, e]) pos.push(...p);
    const uvOf = (p: number[], ax: 'x' | 'z') => [(ax === 'x' ? p[0] : p[2]) * 1.2, (p[1] / h) * slope * 1.2];
    for (const p of [a, b, c, a, c, e]) uv.push(...uvOf(p, 'x'));
  };
  quad(v[0], v[1], v[2], v[3]);
  quad(v[4], v[5], v[6], v[7]);
  const slopeS = Math.hypot(w / 2 - r, h);
  const tri = (a: number[], b: number[], c: number[]) => {
    for (const p of [a, b, c]) { pos.push(...p); uv.push(p[2] * 1.2, (p[1] / h) * slopeS * 1.2); }
  };
  tri([w / 2, 0, d / 2], [w / 2, 0, -d / 2], [r, h, 0]);
  tri([-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-r, h, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function hipRoof(w: number, d: number, h: number, color: number = P.roofClay) {
  const g = group();
  const rm = mat(color, 'roof', { side: THREE.DoubleSide });
  g.add(mesh(hipRoofGeo(w, d, h), rm, 0, 0, 0));
  // fascia board & soffit give the roof real thickness
  const fm = mat(P.white, 'matte', { roughness: 0.6 });
  g.add(mesh(rbox(w + 0.04, 0.14, 0.05, 0.01), fm, 0, -0.04, d / 2));
  g.add(mesh(rbox(w + 0.04, 0.14, 0.05, 0.01), fm, 0, -0.04, -d / 2));
  g.add(mesh(rbox(0.05, 0.14, d + 0.04, 0.01), fm, w / 2, -0.04, 0));
  g.add(mesh(rbox(0.05, 0.14, d + 0.04, 0.01), fm, -w / 2, -0.04, 0));
  g.add(mesh(rbox(w, 0.02, d, 0.005, 1), mat(P.cream, 'matte'), 0, -0.1, 0, { shadow: false }));
  // ridge cap
  const r = Math.max(0.05, (w - d) / 2);
  g.add(mesh(rbox(r * 2 + 0.1, 0.07, 0.12, 0.03), mat(new THREE.Color(color).multiplyScalar(0.8).getHex(), 'matte'), 0, h + 0.02, 0));
  return g;
}

export interface HouseOpts {
  w: number; d: number; wallH?: number;
  wall: number; accent: number; roof: number; door?: number;
  porch?: boolean; doorX?: number; windows?: number[]; nightGlow?: THREE.MeshStandardMaterial;
  plinth?: number; sideWindows?: boolean;
}

/** Indonesian single-storey house: plinth, plaster walls with dado band, framed
 *  windows with teralis grilles, porch with columns, tiled hip roof. Front = +Z. */
export function house(o: HouseOpts) {
  const g = group();
  const H = o.wallH ?? 3.0;
  const ph = o.plinth ?? 0.35;
  const wallM = mat(o.wall, 'plaster', { repeat: 3 });
  const accM = mat(o.accent, 'plaster', { repeat: 3 });
  g.add(mesh(rbox(o.w + 0.3, ph, o.d + 0.3, 0.03), mat(P.concrete, 'tile', { repeat: 3 }), 0, ph / 2, 0));
  g.add(mesh(rbox(o.w, H, o.d, 0.04, 2), wallM, 0, ph + H / 2, 0));
  g.add(mesh(rbox(o.w + 0.04, 0.9, o.d + 0.04, 0.03, 2), accM, 0, ph + 0.45, 0));
  g.add(mesh(rbox(o.w + 0.08, 0.06, o.d + 0.08, 0.02), mat(P.white, 'matte'), 0, ph + 0.9, 0));
  const glowM = o.nightGlow;
  const winX = o.windows ?? [-o.w * 0.3, o.w * 0.3];
  for (const x of winX) g.add(facadeWindow(1.2, 1.3, glowM).translateX(x).translateY(ph + 1.0).translateZ(o.d / 2 + 0.01));
  if (o.sideWindows) for (const sx of [-1, 1]) {
    const fw = facadeWindow(1.0, 1.2, glowM); fw.position.set(sx * (o.w / 2 + 0.01), ph + 1.1, 0); fw.rotation.y = sx * Math.PI / 2; g.add(fw);
  }
  // door
  const dx = o.doorX ?? 0;
  const door = group(dx, ph, o.d / 2 + 0.02);
  door.add(mesh(rbox(1.16, 2.3, 0.08, 0.02), mat(P.white, 'matte'), 0, 1.15, -0.02));
  const leaf = doorLeaf(0.9, 2.1, o.door ?? P.teak);
  leaf.position.set(0, 0, 0.03);
  door.add(leaf);
  // ventilation blocks above door (roster) — common tropical detail
  for (let i = 0; i < 4; i++) door.add(mesh(rbox(0.22, 0.16, 0.06, 0.01), mat(P.cream, 'matte'), -0.36 + i * 0.24, 2.45, 0.0));
  g.add(door);
  g.userData.doorWorld = new THREE.Vector3(dx, 0, o.d / 2);
  // porch: slab, columns, small canopy
  if (o.porch !== false) {
    const pd = 1.8;
    g.add(mesh(rbox(o.w * 0.62, ph - 0.05, pd, 0.03), mat(P.terracotta, 'tile', { repeat: 2 }), dx, (ph - 0.05) / 2, o.d / 2 + pd / 2));
    for (let i = 0; i < 3; i++) g.add(mesh(rbox(0.9, 0.12, 0.3, 0.02), mat(P.concrete, 'matte'), dx, ph - 0.05 - (i + 1) * 0.1 + 0.05, o.d / 2 + pd + 0.12 + i * 0.25).translateY(-0.0));
    for (const sx of [-1, 1]) {
      const cx = dx + sx * o.w * 0.28;
      g.add(mesh(rbox(0.22, H, 0.22, 0.03), mat(P.white, 'plaster'), cx, ph + H / 2, o.d / 2 + pd - 0.15));
      g.add(mesh(rbox(0.3, 0.3, 0.3, 0.03), accM, cx, ph + 0.15, o.d / 2 + pd - 0.15));
    }
  }
  const roof = hipRoof(o.w + 1.2, o.d + (o.porch !== false ? 3.0 : 1.2), Math.min(2.2, o.d * 0.32), o.roof);
  roof.position.set(0, ph + H, o.porch !== false ? 0.9 : 0);
  g.add(roof);
  g.userData.roof = roof;
  return g;
}

export function facadeWindow(w: number, h: number, glowM?: THREE.MeshStandardMaterial) {
  const g = group();
  const fm = mat(P.teak, 'wood');
  g.add(mesh(rbox(w + 0.16, h + 0.16, 0.06, 0.02), mat(P.white, 'matte'), 0, h / 2, 0.0));
  g.add(mesh(plane(w, h), glowM ?? mat(0x3d4a52, 'gloss', { roughness: 0.15 }), 0, h / 2, 0.035, { shadow: false }));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.05, h, 0.05, 0.01), fm, sx * (w / 2), h / 2, 0.05));
  g.add(mesh(rbox(0.04, h, 0.04, 0.01), fm, 0, h / 2, 0.05));
  g.add(mesh(rbox(w, 0.05, 0.05, 0.01), fm, 0, h, 0.05));
  g.add(mesh(rbox(w + 0.25, 0.06, 0.16, 0.015), mat(P.white, 'matte'), 0, -0.02, 0.07));
  // teralis (decorative iron grille)
  const im = mat(P.charcoal, 'metal', { roughness: 0.5 });
  for (let i = 1; i < 5; i++) g.add(mesh(cyl(0.008, 0.008, h, 5), im, -w / 2 + (i * w) / 5, h / 2, 0.09));
  g.add(mesh(cyl(0.008, 0.008, w, 5), im, 0, h * 0.5, 0.09, { rz: Math.PI / 2 }));
  for (let i = 0; i < 3; i++) g.add(mesh(torus(0.07, 0.008, 5, 14), im, -w / 3 + (i * w) / 3, h * 0.82, 0.09));
  // shading canopy
  g.add(mesh(rbox(w + 0.4, 0.05, 0.45, 0.015), mat(P.roofClay, 'roof'), 0, h + 0.22, 0.2, { rx: 0.22 }));
  return g;
}

/** Low wall + iron fence + sliding gate in front of a house lot. */
export function fenceLine(len: number, color: number = P.charcoal, wall: number = P.cream) {
  const g = group();
  g.add(mesh(rbox(len, 0.55, 0.2, 0.02), mat(wall, 'plaster', { repeat: 2 }), 0, 0.275, 0));
  g.add(mesh(rbox(len + 0.02, 0.05, 0.24, 0.015), mat(P.white, 'matte'), 0, 0.57, 0));
  const im = mat(color, 'metal', { roughness: 0.5 });
  const n = Math.floor(len / 0.14);
  for (let i = 0; i <= n; i++) g.add(mesh(box(0.025, 0.8, 0.025), im, -len / 2 + (i * len) / n, 1.0, 0));
  g.add(mesh(box(len, 0.04, 0.04), im, 0, 1.38, 0));
  g.add(mesh(box(len, 0.03, 0.03), im, 0, 0.7, 0));
  return g;
}
function box(w: number, h: number, d: number) { return rbox(w, h, d, 0.004, 1); }

export function pillar(h = 1.5, color: number = P.cream) {
  const g = group();
  g.add(mesh(rbox(0.36, h, 0.36, 0.03), mat(color, 'plaster'), 0, h / 2, 0));
  g.add(mesh(rbox(0.44, 0.1, 0.44, 0.02), mat(P.white, 'matte'), 0, h + 0.05, 0));
  g.add(mesh(sphere(0.12, 12, 10), mat(P.white, 'matte'), 0, h + 0.2, 0));
  return g;
}

export function slidingGate(w: number) {
  const g = group();
  const im = mat(P.charcoal, 'metal', { roughness: 0.45 });
  g.add(mesh(box(w, 0.06, 0.06), im, 0, 0.12, 0));
  g.add(mesh(box(w, 0.06, 0.06), im, 0, 1.45, 0));
  const n = Math.floor(w / 0.12);
  for (let i = 0; i <= n; i++) g.add(mesh(box(0.025, 1.33, 0.025), im, -w / 2 + (i * w) / n, 0.78, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(torus(0.12, 0.012, 5, 16), mat(P.mustard, 'metal'), -w / 3 + (i * w) / 3, 1.2, 0));
  g.userData.dynamic = true;
  return g;
}

export function signBoard(text: string, sub: string, w: number, h: number, bg: number, fg: number, accent?: number) {
  const key = `sign-${text}-${sub}-${bg}`;
  const tex = Tex.canvas(key, 512, Math.round(512 * (h / w)), (ctx, W, Hh) => {
    const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
    ctx.fillStyle = hex(bg); ctx.fillRect(0, 0, W, Hh);
    if (accent !== undefined) { ctx.fillStyle = hex(accent); ctx.fillRect(0, Hh - Hh * 0.16, W, Hh * 0.16); }
    ctx.fillStyle = hex(fg);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(Hh * (sub ? 0.42 : 0.55))}px "Nunito", "Trebuchet MS", system-ui, sans-serif`;
    ctx.fillText(text, W / 2, Hh * (sub ? 0.38 : 0.48));
    if (sub) { ctx.font = `600 ${Math.round(Hh * 0.17)}px "Nunito", system-ui, sans-serif`; ctx.fillText(sub, W / 2, Hh * 0.7); }
  });
  const g = group();
  g.add(mesh(rbox(w + 0.08, h + 0.08, 0.08, 0.02), mat(P.charcoal, 'matte'), 0, 0, 0));
  const sm = pictureMat(tex, 0.35);
  g.add(mesh(plane(w, h), sm, 0, 0, 0.045, { shadow: false }));
  g.userData.signMat = sm;
  return g;
}

/** Shared night-glow material for windows of a scene. */
export function windowGlowMat() { return lampGlow(0xf3c98b); }

export { blob };
