import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blob, cyl, group, lathe, mesh, rbox, sphere, torus } from '../rendering/geo';
import { mat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { lampGlow } from './furniture';

// Vegetation and street furniture. Foliage uses displaced icospheres so
// canopies read as organic clumps rather than primitive balls.

function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

const foliageCache = new Map<string, THREE.BufferGeometry>();
let foliageDetail = 2;
/** Low preset uses coarser canopies (80 vs 320 faces per clump). */
export function setFoliageDetail(d: number) { foliageDetail = d; }
function foliageGeo(r: number, seed: number) {
  const key = `${r.toFixed(2)}:${seed % 6}:${foliageDetail}`;
  let g = foliageCache.get(key);
  if (g) return g;
  g = new THREE.IcosahedronGeometry(r, foliageDetail);
  const p = g.attributes.position as THREE.BufferAttribute;
  const R = rng(seed % 6 + 3);
  const bumps = Array.from({ length: 7 }, () => new THREE.Vector3(R() - 0.5, R() - 0.3, R() - 0.5).normalize());
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let k = 0;
    for (const b of bumps) k += Math.max(0, n.dot(b)) ** 3;
    const s = 0.86 + k * 0.22 + Math.sin(v.x * 9 + v.z * 7) * 0.03;
    v.multiplyScalar(s);
    v.y *= 0.82;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.userData.shared = true;
  foliageCache.set(key, g);
  return g;
}

export function tropicalTree(seed = 1, scale = 1) {
  const R = rng(seed * 31 + 7);
  const g = group();
  const trunkM = mat(P.teakDark, 'wood', { repeat: 1 });
  const h = (2.6 + R() * 1.2) * scale;
  const trunk = lathe(`trunk${Math.round(h * 10)}`, [[0.001, 0], [0.24, 0], [0.16, 0.25], [0.13, h * 0.5], [0.1, h], [0.001, h + 0.05]], 10);
  g.add(mesh(trunk, trunkM, 0, 0, 0));
  // a few branches
  for (let i = 0; i < 3; i++) {
    const a = R() * Math.PI * 2;
    g.add(mesh(cyl(0.035, 0.06, 1.1 * scale, 6), trunkM, Math.cos(a) * 0.3, h * (0.75 + i * 0.07), Math.sin(a) * 0.3, { rz: Math.cos(a) * 0.8, rx: -Math.sin(a) * 0.8 }));
  }
  const leafA = mat(P.leaf, 'leaf', { repeat: 2 });
  const leafB = mat(P.leafDeep, 'leaf', { repeat: 2 });
  const leafC = mat(P.leafLight, 'leaf', { repeat: 2 });
  const clumps = 6 + Math.floor(R() * 3);
  for (let i = 0; i < clumps; i++) {
    const a = (i / clumps) * Math.PI * 2 + R();
    const rr = (i === 0 ? 0 : 0.8 + R() * 0.6) * scale;
    const r = (0.9 + R() * 0.5) * scale;
    const y = h + (i === 0 ? 0.6 : R() * 0.7 - 0.1) * scale;
    g.add(mesh(foliageGeo(r, seed + i), [leafA, leafB, leafC][i % 3], Math.cos(a) * rr, y, Math.sin(a) * rr, { ry: R() * 6 }));
  }
  g.add(blob(4.2 * scale, 4.2 * scale, 0, 0, 0.02));
  g.userData.radius = 0.28 * scale;
  return g;
}

/** Coconut palm with a curved ringed trunk and drooping fronds. */
export function palm(seed = 1, scale = 1) {
  const R = rng(seed * 13 + 5);
  const g = group();
  const h = (4.5 + R() * 1.5) * scale;
  const bend = (R() - 0.5) * 0.9;
  const segs = 8;
  const trunkM = mat(0x8b6f55, 'wood');
  const ringM = mat(0x6e5641, 'wood');
  let px = 0, py = 0;
  const tip = new THREE.Vector3();
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const x0 = Math.sin(t0 * 1.2) * bend, x1 = Math.sin(t1 * 1.2) * bend;
    const y0 = t0 * h, y1 = t1 * h;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const r = 0.17 - t0 * 0.06;
    g.add(mesh(cyl(r - 0.01, r, len, 9), trunkM, (x0 + x1) / 2, (y0 + y1) / 2, 0, { rz: -Math.atan2(x1 - x0, y1 - y0) }));
    g.add(mesh(torus(r, 0.02, 4, 10), ringM, x1, y1, 0, { rx: Math.PI / 2 }));
    px = x1; py = y1;
  }
  tip.set(px, py, 0);
  const frondM = mat(P.palmLeaf, 'leaf', { side: THREE.DoubleSide, repeat: 2 });
  const frond = frondGeo();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.3;
    const f = mesh(frond, frondM, tip.x, tip.y, tip.z, { ry: a, sx: scale, sy: scale, sz: scale * (0.85 + R() * 0.3) });
    f.rotateX(-0.25 - R() * 0.35);
    g.add(f);
  }
  for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.12, 10, 8), mat(0x6b7a35, 'gloss', { roughness: 0.5 }), tip.x + Math.cos(i * 1.6) * 0.15, tip.y - 0.2, Math.sin(i * 1.6) * 0.15));
  g.add(blob(3.4 * scale, 3.4 * scale, tip.x, 0, 0.02));
  g.userData.radius = 0.2;
  return g;
}

let frondCache: THREE.BufferGeometry | null = null;
function frondGeo() {
  if (frondCache) return frondCache;
  // A central rib with leaflets, drooping along its length.
  const parts: THREE.BufferGeometry[] = [];
  const L = 2.6, n = 16;
  const curve = (t: number) => new THREE.Vector3(0, Math.sin(t * Math.PI * 0.55) * 0.5 - t * t * 1.3, t * L);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const p = curve(t);
    const len = 0.55 * Math.sin(t * Math.PI) + 0.1;
    for (const sx of [-1, 1]) {
      const leaf = new THREE.PlaneGeometry(len, 0.09, 3, 1);
      leaf.translate(len / 2, 0, 0);
      leaf.rotateZ(-0.6);
      leaf.rotateY(sx > 0 ? -0.5 : Math.PI + 0.5);
      leaf.translate(p.x, p.y, p.z);
      parts.push(leaf);
    }
  }
  const rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(curve)), 12, 0.02, 4, false);
  parts.push(rib.toNonIndexed());
  frondCache = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false)!;
  frondCache.computeVertexNormals();
  frondCache.userData.shared = true;
  return frondCache;
}

export function banana(seed = 1) {
  const R = rng(seed + 99);
  const g = group();
  g.add(mesh(cyl(0.08, 0.12, 1.3, 8), mat(0x8aa05a, 'matte'), 0, 0.65, 0));
  const lm = mat(0x7fae4f, 'leaf', { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + R();
    const leaf = group(0, 1.25, 0, a);
    leaf.add(mesh(sphere(0.5, 10, 6), lm, 0, 0.25, 0.55, { sx: 0.35, sy: 0.04, sz: 1.1, rx: -0.5 }));
    g.add(leaf);
  }
  g.add(blob(1.8, 1.8));
  g.userData.radius = 0.15;
  return g;
}

export function bush(seed = 1, s = 1, flowers?: number) {
  const R = rng(seed * 7 + 1);
  const g = group();
  const ms = [mat(P.leaf, 'leaf', { repeat: 2 }), mat(P.leafDeep, 'leaf', { repeat: 2 })];
  for (let i = 0; i < 4; i++) {
    const r = (0.35 + R() * 0.25) * s;
    g.add(mesh(foliageGeo(r, seed + i * 3), ms[i % 2], (R() - 0.5) * 0.6 * s, r * 0.75, (R() - 0.5) * 0.5 * s));
  }
  if (flowers !== undefined) {
    const fm = mat(flowers, 'matte', { roughness: 0.8 });
    for (let i = 0; i < 14; i++) {
      const a = R() * Math.PI * 2, rr = (0.25 + R() * 0.35) * s;
      g.add(mesh(sphere(0.05, 6, 5), fm, Math.cos(a) * rr, (0.4 + R() * 0.35) * s, Math.sin(a) * rr));
    }
  }
  g.add(blob(1.4 * s, 1.2 * s));
  return g;
}

/** Bougainvillea spilling over a wall — signature tropical colour accent. */
export function bougainvillea(len = 2, seed = 1) {
  const R = rng(seed + 41);
  const g = group();
  const lm = mat(P.leafDeep, 'leaf');
  const fm = mat(0xd9567f, 'matte', { roughness: 0.8 });
  for (let i = 0; i < Math.round(len * 3); i++) {
    const x = -len / 2 + R() * len;
    const y = 0.2 + R() * 0.9;
    g.add(mesh(foliageGeo(0.22 + R() * 0.15, seed + i), R() > 0.4 ? fm : lm, x, y, (R() - 0.5) * 0.3));
  }
  return g;
}

export function flowerPot(color: number = P.flowerRed, potC: number = P.terracotta) {
  const g = group();
  g.add(mesh(lathe('fpot', [[0.001, 0], [0.12, 0], [0.16, 0.24], [0.17, 0.26], [0.001, 0.24]], 14), mat(potC, 'matte'), 0, 0, 0));
  g.add(bush(Math.round(color % 97), 0.42, color).translateY(0.18));
  return g;
}

export function grassTufts(count: number, area: { x0: number; x1: number; z0: number; z1: number }, seed = 1, avoid?: (x: number, z: number) => boolean) {
  const R = rng(seed);
  const geo = new THREE.ConeGeometry(0.06, 0.22, 4, 1);
  geo.translate(0, 0.11, 0);
  const m = new THREE.InstancedMesh(geo, mat(P.grassDeep, 'matte', { roughness: 1 }), count);
  const d = new THREE.Object3D();
  let n = 0;
  for (let i = 0; i < count * 2 && n < count; i++) {
    const x = area.x0 + R() * (area.x1 - area.x0), z = area.z0 + R() * (area.z1 - area.z0);
    if (avoid && avoid(x, z)) continue;
    d.position.set(x, 0, z); d.rotation.set((R() - 0.5) * 0.3, R() * 6, (R() - 0.5) * 0.3); d.scale.setScalar(0.6 + R() * 0.9);
    d.updateMatrix(); m.setMatrixAt(n++, d.matrix);
  }
  m.count = n;
  m.castShadow = false; m.receiveShadow = true;
  m.userData.noMerge = true;
  return m;
}

/** Street light with emissive head (practical) — returns { group, glow }. */
export function streetLight() {
  const g = group();
  const pm = mat(P.greyWarm, 'metal', { roughness: 0.5 });
  g.add(mesh(cyl(0.07, 0.1, 5.2, 10), pm, 0, 2.6, 0));
  g.add(mesh(cyl(0.18, 0.2, 0.3, 10), mat(P.concrete, 'matte'), 0, 0.15, 0));
  const arm = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 5.1, 0), new THREE.Vector3(0, 5.6, 0.3), new THREE.Vector3(0, 5.5, 1.3)), 10, 0.04, 6);
  g.add(mesh(arm, pm, 0, 0, 0));
  g.add(mesh(rbox(0.25, 0.1, 0.55, 0.04), pm, 0, 5.46, 1.35));
  const glow = lampGlow(0xffd59a);
  g.add(mesh(rbox(0.2, 0.03, 0.45, 0.01), glow, 0, 5.4, 1.35, { shadow: false }));
  g.userData.glow = glow;
  g.userData.lampPos = new THREE.Vector3(0, 5.3, 1.35);
  return g;
}

/** Concrete utility pole with crossarm and insulators. */
export function utilityPole() {
  const g = group();
  const cm = mat(P.concrete, 'matte');
  g.add(mesh(cyl(0.09, 0.14, 7.5, 8), cm, 0, 3.75, 0));
  g.add(mesh(rbox(1.4, 0.1, 0.1, 0.02), mat(P.greyWarm, 'metal'), 0, 7.0, 0));
  for (const x of [-0.6, 0, 0.6]) g.add(mesh(cyl(0.035, 0.035, 0.12, 6), mat(P.white, 'gloss'), x, 7.12, 0));
  g.add(mesh(rbox(0.3, 0.42, 0.22, 0.03), mat(P.greyWarm, 'matte'), 0, 5.6, 0.14));
  return g;
}

/** Sagging cable between two points (catenary approximation). */
export function cable(a: THREE.Vector3, b: THREE.Vector3, sag = 0.5) {
  const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return mesh(new THREE.TubeGeometry(curve, 16, 0.012, 4), mat(P.ink, 'matte'), 0, 0, 0, { shadow: false });
}

/** Original scooter design (the everyday Indonesian vehicle). */
export function scooter(color: number = P.dustyBlue) {
  const g = group();
  const body = mat(color, 'gloss', { roughness: 0.3 });
  const dark = mat(P.ink, 'matte');
  for (const z of [-0.62, 0.62]) {
    g.add(mesh(torus(0.2, 0.065, 10, 20), dark, 0, 0.27, z, { ry: Math.PI / 2 }));
    g.add(mesh(cyl(0.11, 0.11, 0.08, 12), mat(P.metal, 'metal'), 0, 0.27, z, { rz: Math.PI / 2 }));
  }
  g.add(mesh(rbox(0.34, 0.36, 0.85, 0.15), body, 0, 0.52, -0.25));
  g.add(mesh(rbox(0.3, 0.1, 0.6, 0.05), dark, 0, 0.75, -0.28));
  g.add(mesh(rbox(0.3, 0.12, 0.42, 0.05), mat(P.ink, 'matte'), 0, 0.37, 0.18));
  g.add(mesh(rbox(0.36, 0.78, 0.18, 0.08), body, 0, 0.72, 0.52, { rx: -0.3 }));
  g.add(mesh(rbox(0.25, 0.1, 0.12, 0.04), body, 0, 0.42, 0.68));
  g.add(mesh(cyl(0.02, 0.02, 0.62, 8), dark, 0, 1.12, 0.62, { rz: Math.PI / 2 }));
  g.add(mesh(rbox(0.2, 0.12, 0.08, 0.03), body, 0, 1.06, 0.68));
  g.add(mesh(sphere(0.05, 10, 8), mat(0xfff4d8, 'gloss', { emissive: 0xfff4d8, emissiveIntensity: 0.2 }), 0, 1.02, 0.73, { sz: 0.5 }));
  for (const sx of [-1, 1]) g.add(mesh(sphere(0.04, 8, 6), mat(P.ink, 'gloss'), sx * 0.24, 1.25, 0.58, { sx: 0.4 }));
  g.add(blob(0.8, 1.9));
  return g;
}

export function bench(len = 1.6, color: number = P.teak) {
  const g = group();
  const wm = mat(color, 'wood');
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(len, 0.04, 0.11, 0.012), wm, 0, 0.45, -0.13 + i * 0.13));
  for (let i = 0; i < 2; i++) g.add(mesh(rbox(len, 0.1, 0.035, 0.012), wm, 0, 0.66 + i * 0.14, -0.22, { rx: -0.15 }));
  for (const x of [-len / 2 + 0.12, len / 2 - 0.12]) {
    g.add(mesh(rbox(0.06, 0.45, 0.4, 0.015), mat(P.charcoal, 'metal'), x, 0.225, 0));
    g.add(mesh(rbox(0.05, 0.4, 0.05, 0.012), mat(P.charcoal, 'metal'), x, 0.65, -0.22, { rx: -0.15 }));
  }
  g.add(blob(len + 0.4, 0.9));
  return g;
}

export function trashBin(color: number = P.sageDeep) {
  const g = group();
  g.add(mesh(lathe('bin', [[0.001, 0], [0.2, 0], [0.23, 0.75], [0.25, 0.78], [0.001, 0.8]], 16), mat(color, 'gloss', { roughness: 0.5 }), 0, 0, 0));
  g.add(blob(0.7, 0.7));
  return g;
}

export function waterTankStand() {
  const g = group();
  const mm = mat(P.metalDark, 'metal');
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(rbox(0.06, 2.4, 0.06, 0.01), mm, x * 0.5, 1.2, z * 0.5));
  g.add(mesh(rbox(1.2, 0.08, 1.2, 0.02), mm, 0, 2.4, 0));
  g.add(mesh(lathe('tank', [[0.001, 0], [0.5, 0], [0.52, 0.05], [0.52, 1.0], [0.4, 1.12], [0.12, 1.16], [0.001, 1.16]], 20), mat(P.dustyBlue, 'gloss', { roughness: 0.45 }), 0, 2.44, 0));
  return g;
}

export function gutterSlab(len: number) {
  // covered drainage channel ("got") with concrete slabs and gaps
  const g = group();
  const n = Math.floor(len / 0.62);
  for (let i = 0; i < n; i++) g.add(mesh(rbox(0.58, 0.08, 0.55, 0.02), mat(P.concrete, 'matte'), -len / 2 + 0.31 + i * 0.62, 0.04, 0));
  g.add(mesh(rbox(len, 0.06, 0.62, 0.01, 1), mat(0x3e3b39, 'matte'), 0, -0.02, 0, { shadow: false }));
  return g;
}

export function cat(color: number = P.orange) {
  // static cat figure for decoration (the living cat is in npc/cat.ts)
  const g = group();
  const m = mat(color, 'fabric');
  g.add(mesh(sphere(0.14, 12, 10), m, 0, 0.14, 0, { sx: 0.9, sy: 0.75, sz: 1.3 }));
  g.add(mesh(sphere(0.09, 12, 10), m, 0, 0.24, 0.16));
  return g;
}
