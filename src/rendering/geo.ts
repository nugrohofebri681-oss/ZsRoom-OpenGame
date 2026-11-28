import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blobShadowMat } from './materials';

// Geometry helpers and a tiny scene-building DSL. All primitives are cached
// so repeated props share GPU buffers.

const gcache = new Map<string, THREE.BufferGeometry>();
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = gcache.get(key);
  if (!g) { g = make(); g.userData.shared = true; gcache.set(key, g); }
  return g as T;
}
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Rounded/bevelled box: the default for furniture so nothing reads as a raw primitive. */
export function rbox(w: number, h: number, d: number, r = 0.02, seg = 3) {
  const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return cached(`rb${r3(w)},${r3(h)},${r3(d)},${r3(rr)},${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, rr)));
}
/** Box whose UVs are scaled to world size (texture repeats every `tile` metres) — floors, roads, paving. */
export function slab(w: number, h: number, d: number, tile = 1) {
  return cached(`sl${r3(w)},${r3(h)},${r3(d)},${r3(tile)}`, () => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    // face order: +x, -x, +y, -y, +z, -z (4 vertices each)
    const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile);
    }
    return g;
  });
}
export function box(w: number, h: number, d: number) {
  return cached(`b${r3(w)},${r3(h)},${r3(d)}`, () => new THREE.BoxGeometry(w, h, d));
}
export function cyl(rt: number, rb: number, h: number, seg = 16, open = false) {
  return cached(`c${r3(rt)},${r3(rb)},${r3(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
}
export function sphere(r: number, ws = 16, hs = 12) {
  return cached(`s${r3(r)},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
}
export function capsule(r: number, len: number, seg = 8) {
  return cached(`cap${r3(r)},${r3(len)},${seg}`, () => new THREE.CapsuleGeometry(r, len, Math.max(2, seg / 2), seg * 2));
}
export function torus(r: number, tube: number, rs = 8, ts = 24, arc = Math.PI * 2) {
  return cached(`t${r3(r)},${r3(tube)},${rs},${ts},${r3(arc)}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
}
export function cone(r: number, h: number, seg = 12) {
  return cached(`cn${r3(r)},${r3(h)},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
}
export function plane(w: number, h: number) {
  return cached(`p${r3(w)},${r3(h)}`, () => new THREE.PlaneGeometry(w, h));
}
/** Lathe from a 2D profile [radius, y] — vases, lamp bases, bottles, cups. */
export function lathe(key: string, pts: [number, number][], seg = 20) {
  return cached(`l${key}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
}
/** Soft pillow/cushion: a squashed, rounded box with puffed centre. */
export function cushion(w: number, h: number, d: number) {
  return cached(`cu${r3(w)},${r3(h)},${r3(d)}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 4, Math.min(h / 2 - 0.001, w / 4, d / 4));
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2), y = p.getY(i);
      const puff = (1 - Math.min(1, x * x)) * (1 - Math.min(1, z * z));
      p.setY(i, y * (0.55 + 0.6 * puff));
    }
    g.computeVertexNormals();
    return g;
  });
}
/** Draped fabric sheet with gentle folds (blankets, curtains). */
export function drape(w: number, h: number, folds: number, depth: number, sx = 24, sy = 8) {
  return cached(`dr${r3(w)},${r3(h)},${folds},${r3(depth)}`, () => {
    const g = new THREE.PlaneGeometry(w, h, sx, sy);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin((x / w) * Math.PI * folds * 2) * depth);
    }
    g.computeVertexNormals();
    return g;
  });
}

export interface MeshOpts {
  rx?: number; ry?: number; rz?: number;
  sx?: number; sy?: number; sz?: number;
  shadow?: boolean; receive?: boolean;
  name?: string;
}

export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, o: MeshOpts = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (o.rx || o.ry || o.rz) m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  if (o.sx || o.sy || o.sz) m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  m.castShadow = o.shadow ?? true;
  m.receiveShadow = o.receive ?? true;
  if (o.name) m.name = o.name;
  return m;
}

/** Group helper: g(x,y,z,ry, ...children). */
export function group(x = 0, y = 0, z = 0, ry = 0, ...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  if (children.length) g.add(...children);
  return g;
}

/** Soft contact shadow decal on the floor (cheap ambient occlusion substitute). */
export function blob(w: number, d: number, x = 0, z = 0, y = 0.012, opacity = 1) {
  const m = new THREE.Mesh(plane(1, 1), opacity === 1 ? blobShadowMat() : blobShadowMat().clone());
  if (opacity !== 1) (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * opacity;
  m.rotation.x = -Math.PI / 2;
  m.scale.set(w, d, 1);
  m.position.set(x, y, z);
  m.renderOrder = 1;
  m.castShadow = false; m.receiveShadow = false;
  return m;
}

/**
 * Static batching: merge every mesh under `root` that is not flagged dynamic
 * into one mesh per material. Interactive / animated objects set
 * `userData.dynamic = true` on themselves or an ancestor.
 */
export function batchStatic(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>();
  const remove: THREE.Mesh[] = [];
  const isDynamic = (o: THREE.Object3D | null): boolean => {
    while (o && o !== root) { if (o.userData.dynamic || o.userData.noMerge) return true; o = o.parent; }
    return false;
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(m.material) || isDynamic(m)) return;
    const mt = m.material as THREE.Material;
    if (mt.transparent && !(mt as THREE.MeshBasicMaterial).map) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    g.applyMatrix4(m.matrixWorld);
    // Mirrored transforms flip winding; skip merge for those (rare).
    if (m.matrixWorld.determinant() < 0) { g.dispose(); return; }
    let b = buckets.get(mt);
    if (!b) { b = { geos: [], cast: false, receive: false }; buckets.set(mt, b); }
    b.geos.push(g); b.cast ||= m.castShadow; b.receive ||= m.receiveShadow;
    remove.push(m);
  });
  for (const m of remove) m.parent?.remove(m);
  const out = new THREE.Group();
  out.name = 'static-batch';
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  for (const [mt, b] of buckets) {
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    merged.applyMatrix4(inv);
    merged.computeBoundingSphere();
    const mm = new THREE.Mesh(merged, mt);
    mm.castShadow = b.cast; mm.receiveShadow = b.receive;
    if (mt.transparent) mm.renderOrder = 1;
    out.add(mm);
  }
  root.add(out);
  return out;
}
