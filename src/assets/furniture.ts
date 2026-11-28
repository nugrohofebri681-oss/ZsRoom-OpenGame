import * as THREE from 'three';
import { blob, capsule, cone, cushion, cyl, drape, group, lathe, mesh, plane, rbox, sphere, torus } from '../rendering/geo';
import { glow, mat, pictureMat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { Tex } from '../rendering/textures';

// Original procedural furniture & prop library. Every builder returns a Group
// with its origin on the floor at the object's footprint centre, front = +Z.

const wood = (c: number = P.teak) => mat(c, 'wood');
const fab = (c: number, r = 2) => mat(c, 'fabric', { repeat: r });

/** Mutable emissive material (not cached) for practical lights that toggle. */
export function lampGlow(color: number) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1, roughness: 0.9 });
}

export function bed(w = 1.4, l = 2.0, o: { frame?: number; sheet?: number; duvet?: number; accent?: number; throwC?: number } = {}) {
  const fr = wood(o.frame ?? P.oak);
  const g = group();
  const h = 0.3;
  // frame & legs
  g.add(mesh(rbox(w + 0.08, 0.16, l + 0.06, 0.03), fr, 0, h - 0.04, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.03, 0.022, h - 0.1, 10), fr, x * (w / 2 - 0.02), (h - 0.1) / 2, z * (l / 2 - 0.02)));
  // headboard: rounded panel with upholstered pad
  const hb = group(0, 0, -l / 2 - 0.02);
  hb.add(mesh(rbox(w + 0.12, 1.0, 0.07, 0.035), fr, 0, 0.5, 0));
  hb.add(mesh(cushion(w - 0.06, 0.08, 0.46), fab(o.accent ?? P.sage, 3), 0, 0.74, 0.05, { rx: Math.PI / 2 }));
  g.add(hb);
  // mattress + fitted sheet
  g.add(mesh(rbox(w, 0.2, l, 0.06, 4), fab(o.sheet ?? P.white, 3), 0, h + 0.13, 0.0));
  // duvet: soft, slightly draped over sides, folded back at top
  const duv = fab(o.duvet ?? P.blush, 3);
  g.add(mesh(cushion(w + 0.06, 0.1, l * 0.66), duv, 0, h + 0.25, l * 0.17));
  g.add(mesh(rbox(w + 0.08, 0.05, l * 0.62, 0.024), duv, 0, h + 0.2, l * 0.17));
  g.add(mesh(cushion(w + 0.04, 0.07, 0.24), fab(P.white, 3), 0, h + 0.3, -l * 0.15));
  // pillows (layered: two sleeping pillows + accent cushion)
  const pw = (w - 0.12) / 2;
  g.add(mesh(cushion(pw, 0.14, 0.4), fab(P.white, 2), -pw / 2 - 0.01, h + 0.32, -l / 2 + 0.26, { rx: -0.25 }));
  g.add(mesh(cushion(pw, 0.14, 0.4), fab(P.white, 2), pw / 2 + 0.01, h + 0.32, -l / 2 + 0.26, { rx: -0.25 }));
  g.add(mesh(cushion(0.36, 0.12, 0.36), fab(o.accent ?? P.sage, 2), -0.12, h + 0.38, -l / 2 + 0.42, { rx: -0.5, rz: 0.12 }));
  g.add(mesh(cushion(0.3, 0.1, 0.3), fab(P.mustard, 2), 0.2, h + 0.37, -l / 2 + 0.44, { rx: -0.55, rz: -0.18 }));
  // knitted throw at the foot
  g.add(mesh(cushion(w + 0.1, 0.06, 0.42), mat(o.throwC ?? P.maroon, 'knit', { repeat: 4 }), 0, h + 0.31, l / 2 - 0.3));
  g.add(mesh(rbox(w + 0.12, 0.3, 0.04, 0.02), mat(o.throwC ?? P.maroon, 'knit', { repeat: 4 }), 0, h + 0.18, l / 2 - 0.12, { rx: 0.08 }));
  g.add(blob(w + 0.5, l + 0.4, 0, 0));
  return g;
}

export function nightstand() {
  const g = group();
  const wm = wood(P.oakLight);
  g.add(mesh(rbox(0.46, 0.5, 0.4, 0.025), wm, 0, 0.32, 0));
  g.add(mesh(rbox(0.4, 0.18, 0.02, 0.008), wood(P.oak), 0, 0.42, 0.2));
  g.add(mesh(rbox(0.4, 0.18, 0.02, 0.008), wood(P.oak), 0, 0.21, 0.2));
  for (const y of [0.42, 0.21]) g.add(mesh(sphere(0.018, 10, 8), mat(P.metal, 'metal'), 0, y, 0.22));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.018, 0.013, 0.07, 8), wm, x * 0.2, 0.035, z * 0.16));
  g.add(blob(0.7, 0.6));
  return g;
}

/** Table lamp. Returns group with userData.shade = emissive material (toggle-able). */
export function tableLamp(shadeColor: number = P.cream) {
  const g = group();
  const base = lathe('lampBase', [[0.001, 0], [0.08, 0], [0.085, 0.02], [0.05, 0.05], [0.07, 0.14], [0.05, 0.24], [0.015, 0.27], [0.012, 0.32], [0.001, 0.32]], 20);
  g.add(mesh(base, mat(P.terracotta, 'gloss', { roughness: 0.35 }), 0, 0, 0));
  const shadeM = lampGlow(shadeColor);
  const shade = lathe('lampShade', [[0.09, 0.28], [0.13, 0.28], [0.08, 0.46], [0.07, 0.46]], 24);
  const s = mesh(shade, shadeM, 0, 0, 0, { shadow: false });
  (s.material as THREE.Material).side = THREE.DoubleSide;
  g.add(s);
  g.userData.shade = shadeM;
  return g;
}

export function desk(w = 1.2, d = 0.6, color: number = P.oak) {
  const g = group();
  const wm = wood(color);
  g.add(mesh(rbox(w, 0.04, d, 0.015), wm, 0, 0.74, 0));
  // drawer pedestal + slim legs (Scandinavian-tropical mix)
  g.add(mesh(rbox(0.4, 0.5, d - 0.06, 0.02), wood(P.oakLight), w / 2 - 0.23, 0.47, 0));
  for (const y of [0.6, 0.36]) {
    g.add(mesh(rbox(0.36, 0.2, 0.02, 0.008), wm, w / 2 - 0.23, y, d / 2 - 0.02));
    g.add(mesh(capsule(0.008, 0.06, 4), mat(P.metalDark, 'metal'), w / 2 - 0.23, y + 0.04, d / 2 + 0.002, { rz: Math.PI / 2 }));
  }
  g.add(mesh(cyl(0.022, 0.016, 0.72, 10), wm, -w / 2 + 0.05, 0.36, -d / 2 + 0.05));
  g.add(mesh(cyl(0.022, 0.016, 0.72, 10), wm, -w / 2 + 0.05, 0.36, d / 2 - 0.05));
  g.add(mesh(rbox(0.04, 0.03, d - 0.1, 0.01), wm, -w / 2 + 0.05, 0.15, 0));
  g.add(blob(w + 0.3, d + 0.4));
  return g;
}

export function chair(color: number = P.oak, cushionC: number = P.dustyRose) {
  const g = group();
  const wm = wood(color);
  g.add(mesh(rbox(0.44, 0.04, 0.42, 0.015), wm, 0, 0.44, 0));
  g.add(mesh(cushion(0.4, 0.06, 0.38), fab(cushionC), 0, 0.48, 0.01));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.018, 0.014, 0.44, 8), wm, x * 0.18, 0.22, z * 0.17, { rx: z * 0.04 }));
  // curved backrest
  const back = group(0, 0, -0.19);
  for (const x of [-0.18, 0.18]) back.add(mesh(cyl(0.016, 0.018, 0.42, 8), wm, x, 0.66, -0.01, { rx: -0.1 }));
  back.add(mesh(rbox(0.42, 0.12, 0.03, 0.012), wm, 0, 0.82, -0.03, { rx: -0.1 }));
  back.add(mesh(rbox(0.36, 0.03, 0.02, 0.008), wm, 0, 0.66, -0.01, { rx: -0.1 }));
  g.add(back);
  g.add(blob(0.65, 0.6));
  return g;
}

export function stool(color: number = P.oak, top: number = P.dustyRose) {
  const g = group();
  g.add(mesh(cyl(0.18, 0.17, 0.05, 20), wood(color), 0, 0.44, 0));
  g.add(mesh(cushion(0.32, 0.05, 0.32), fab(top), 0, 0.48, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(mesh(cyl(0.016, 0.014, 0.45, 8), wood(color), Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12, { rx: Math.sin(a) * 0.1, rz: -Math.cos(a) * 0.1 }));
  }
  g.add(blob(0.5, 0.5));
  return g;
}

/** Plastic stool typical for warkop/street food (original shape). */
export function plasticStool(color: number = P.terracotta) {
  const g = group();
  const m = mat(color, 'gloss', { roughness: 0.45 });
  g.add(mesh(lathe('pstool', [[0.001, 0.42], [0.15, 0.42], [0.155, 0.4], [0.17, 0.0], [0.15, 0.0], [0.135, 0.38], [0.001, 0.38]], 4), m, 0, 0, 0, { ry: Math.PI / 4 }));
  g.add(blob(0.45, 0.45));
  return g;
}

export function laptop(open = true, screenTex?: THREE.Texture) {
  const g = group();
  const body = mat(0xc9c6c2, 'metal', { roughness: 0.35, metalness: 0.5 });
  g.add(mesh(rbox(0.34, 0.018, 0.24, 0.008), body, 0, 0.009, 0));
  g.add(mesh(plane(0.3, 0.14), mat(0x2d2b2a, 'matte'), 0, 0.0185, 0.01, { rx: -Math.PI / 2, shadow: false }));
  if (open) {
    const lid = group(0, 0.018, -0.115);
    lid.rotation.x = -0.28;
    lid.add(mesh(rbox(0.34, 0.23, 0.012, 0.008), body, 0, 0.115, 0));
    const scr = screenTex ? pictureMat(screenTex, 0.9) : glow(0x9fc4d8, 0.6);
    lid.add(mesh(plane(0.31, 0.2), scr, 0, 0.118, 0.0065, { shadow: false }));
    g.add(lid);
    g.userData.screen = scr;
  }
  return g;
}

const BOOK_COLORS = [P.maroon, P.sage, P.dustyBlue, P.mustard, P.cream, P.teal, P.dustyRose, P.teakDark, P.terracotta];
export function bookRow(n: number, seed = 1, maxW = 0.5) {
  const g = group();
  let x = 0, i = 0, s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  while (i < n && x < maxW) {
    const t = 0.025 + rnd() * 0.03, h = 0.17 + rnd() * 0.09, d = 0.14 + rnd() * 0.04;
    const tilt = i === n - 1 && rnd() > 0.5 ? 0.25 : 0;
    const c = BOOK_COLORS[Math.floor(rnd() * BOOK_COLORS.length)];
    g.add(mesh(rbox(t, h, d, 0.004), mat(c, 'matte', { roughness: 0.7 }), x + t / 2 + (tilt ? 0.03 : 0), h / 2, 0, { rz: -tilt }));
    // spine band
    g.add(mesh(box(t + 0.002, 0.012, d * 0.3), mat(P.cream, 'matte'), x + t / 2 + (tilt ? 0.03 : 0), h * 0.75, d / 2 - d * 0.15 + 0.001, { rz: -tilt, shadow: false }));
    x += t + 0.004; i++;
  }
  g.position.x = -x / 2;
  const w = group(); w.add(g);
  return w;
}
function box(w: number, h: number, d: number) { return rbox(w, h, d, 0.001, 1); }

export function bookStack(n = 3, seed = 3) {
  const g = group();
  let y = 0, s = seed;
  for (let i = 0; i < n; i++) {
    const h = 0.03 + ((s = (s * 7 + 3) % 11) / 11) * 0.02;
    g.add(mesh(rbox(0.2 + (s % 3) * 0.02, h, 0.15 + (s % 2) * 0.02, 0.004), mat(BOOK_COLORS[(s + i) % BOOK_COLORS.length], 'matte'), 0, y + h / 2, 0, { ry: (s % 5 - 2) * 0.06 }));
    y += h;
  }
  return g;
}

export function notebook(color: number = P.sage) {
  const g = group();
  g.add(mesh(rbox(0.16, 0.012, 0.22, 0.004), mat(color, 'matte'), 0, 0.006, 0));
  g.add(mesh(rbox(0.15, 0.008, 0.21, 0.002), mat(P.white, 'matte'), 0.004, 0.012, 0));
  g.add(mesh(cyl(0.004, 0.004, 0.15, 6), mat(P.ink, 'gloss'), 0.04, 0.02, 0.02, { rz: Math.PI / 2, ry: 0.5 }));
  return g;
}

export function mug(color: number = P.cream) {
  const g = group();
  g.add(mesh(lathe('mug', [[0.001, 0], [0.035, 0], [0.04, 0.01], [0.04, 0.09], [0.036, 0.09], [0.036, 0.012], [0.001, 0.012]], 18), mat(color, 'gloss', { roughness: 0.3 }), 0, 0, 0));
  g.add(mesh(torus(0.022, 0.006, 6, 12), mat(color, 'gloss', { roughness: 0.3 }), 0.045, 0.05, 0, { ry: 0 }));
  g.add(mesh(cyl(0.035, 0.035, 0.004, 16), mat(P.walnut, 'gloss', { roughness: 0.15 }), 0, 0.075, 0, { shadow: false }));
  return g;
}

export function glassCup(fill: number = 0x6b3e22, h = 0.11) {
  const g = group();
  g.add(mesh(lathe(`cup${h}`, [[0.001, 0], [0.028, 0], [0.036, h], [0.033, h], [0.026, 0.006], [0.001, 0.006]], 16), mat(P.glass, 'glass', { opacity: 0.35 }), 0, 0, 0, { shadow: false }));
  g.add(mesh(lathe(`fill${h}`, [[0.001, 0.006], [0.026, 0.006], [0.032, h * 0.8], [0.001, h * 0.8]], 16), mat(fill, 'gloss', { roughness: 0.2 }), 0, 0, 0));
  return g;
}

export function wardrobe(w = 1.1, h = 2.0, color: number = P.oakLight) {
  const g = group();
  const wm = wood(color);
  g.add(mesh(rbox(w, h - 0.08, 0.58, 0.025), wm, 0, h / 2 + 0.02, 0));
  g.add(mesh(rbox(w + 0.06, 0.05, 0.62, 0.02), wood(P.oak), 0, h - 0.0, 0));
  g.add(mesh(rbox(w + 0.02, 0.06, 0.6, 0.02), wood(P.oak), 0, 0.06, 0));
  // two doors with inset panels and brass handles
  for (const sx of [-1, 1]) {
    const dx = sx * (w / 4);
    g.add(mesh(rbox(w / 2 - 0.02, h - 0.2, 0.025, 0.01), wm, dx, h / 2 + 0.02, 0.29));
    g.add(mesh(rbox(w / 2 - 0.14, h * 0.36, 0.012, 0.006), wood(P.oak), dx, h * 0.72, 0.302));
    g.add(mesh(rbox(w / 2 - 0.14, h * 0.36, 0.012, 0.006), wood(P.oak), dx, h * 0.3, 0.302));
    g.add(mesh(capsule(0.01, 0.12, 4), mat(P.mustard, 'metal', { roughness: 0.3 }), -sx * 0.035, h * 0.52, 0.315));
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.022, 0.016, 0.05, 8), wm, x * (w / 2 - 0.05), 0.025, z * 0.24));
  g.add(blob(w + 0.4, 0.9));
  return g;
}

export function vanity() {
  const g = group();
  const wm = wood(P.white);
  g.add(mesh(rbox(0.9, 0.04, 0.42, 0.015), wm, 0, 0.74, 0));
  g.add(mesh(rbox(0.9, 0.14, 0.4, 0.015), wm, 0, 0.66, 0));
  g.add(mesh(rbox(0.32, 0.1, 0.02, 0.008), wood(P.blush), -0.22, 0.66, 0.205));
  g.add(mesh(rbox(0.32, 0.1, 0.02, 0.008), wood(P.blush), 0.22, 0.66, 0.205));
  for (const x of [-0.22, 0.22]) g.add(mesh(sphere(0.014, 8, 6), mat(P.mustard, 'metal'), x, 0.66, 0.22));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.02, 0.014, 0.6, 8), wm, x * 0.41, 0.3, z * 0.17, { rz: x * 0.03 }));
  // oval mirror
  const mirror = group(0, 0.76, -0.16);
  mirror.add(mesh(torus(0.26, 0.024, 10, 40), mat(P.mustard, 'metal', { roughness: 0.3 }), 0, 0.36, 0, { sy: 1.32 }));
  mirror.add(mesh(new THREE.CircleGeometry(0.26, 32), mat(0xdfe9ee, 'gloss', { roughness: 0.05, metalness: 0.9 }), 0, 0.36, -0.005, { sy: 1.32, shadow: false }));
  mirror.add(mesh(rbox(0.06, 0.08, 0.04, 0.01), mat(P.mustard, 'metal'), 0, 0.02, 0));
  g.add(mirror);
  // makeup & perfume
  const items = group(0, 0.76, 0.02);
  const glassM = mat(0xf3d6d0, 'glass', { opacity: 0.55 });
  items.add(mesh(lathe('perf1', [[0.001, 0], [0.032, 0], [0.034, 0.07], [0.012, 0.085], [0.001, 0.085]], 14), glassM, -0.3, 0, 0, { shadow: false }));
  items.add(mesh(cyl(0.01, 0.01, 0.025, 10), mat(P.mustard, 'metal'), -0.3, 0.095, 0));
  items.add(mesh(rbox(0.05, 0.08, 0.035, 0.01), mat(0xe8c7a8, 'glass', { opacity: 0.6 }), -0.22, 0.04, -0.03, { shadow: false }));
  items.add(mesh(cyl(0.012, 0.012, 0.02, 10), mat(P.black, 'gloss'), -0.22, 0.09, -0.03));
  for (let i = 0; i < 3; i++) {
    items.add(mesh(cyl(0.01, 0.01, 0.06, 10), mat([P.maroon, P.black, P.mustard][i], 'gloss', { roughness: 0.3 }), 0.18 + i * 0.03, 0.03, 0.05));
  }
  items.add(mesh(cyl(0.04, 0.04, 0.015, 20), mat(P.blush, 'gloss'), 0.28, 0.008, -0.04));
  items.add(mesh(cyl(0.035, 0.03, 0.06, 14), mat(P.cream, 'gloss'), 0.05, 0.03, -0.08));
  for (let i = 0; i < 4; i++) items.add(mesh(cyl(0.003, 0.003, 0.12, 5), mat(P.teakDark, 'matte'), 0.04 + (i - 1.5) * 0.008, 0.08, -0.08, { rz: (i - 1.5) * 0.12 }));
  g.add(items);
  g.add(blob(1.1, 0.7));
  return g;
}

export function potPlant(kind: 'monstera' | 'snake' | 'fern' | 'succulent' = 'monstera', s = 1, potC: number = P.terracotta) {
  const g = group();
  const potH = kind === 'succulent' ? 0.08 : 0.3 * s;
  const potR = kind === 'succulent' ? 0.06 : 0.16 * s;
  g.add(mesh(lathe(`pot${kind}${s}`, [[0.001, 0], [potR * 0.75, 0], [potR, potH * 0.85], [potR * 1.08, potH], [potR * 0.95, potH], [0.001, potH * 0.9]], 18), mat(potC, 'matte', { roughness: 0.75 }), 0, 0, 0));
  g.add(mesh(cyl(potR * 0.92, potR * 0.92, 0.01, 16), mat(P.soil, 'matte'), 0, potH * 0.92, 0, { shadow: false }));
  const leafM = mat(P.leaf, 'leaf', { side: THREE.DoubleSide });
  const deep = mat(P.leafDeep, 'leaf', { side: THREE.DoubleSide });
  if (kind === 'monstera') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const h = 0.35 + (i % 3) * 0.14;
      const stem = group(0, potH, 0, a);
      stem.add(mesh(cyl(0.006, 0.008, h, 5), deep, 0, h / 2, 0.06, { rx: 0.25 }));
      stem.add(mesh(sphere(0.12, 10, 6), i % 2 ? leafM : deep, 0, h + 0.02, 0.17, { sx: 1, sy: 0.12, sz: 1.25, rx: 0.5 }));
      g.add(stem);
    }
  } else if (kind === 'snake') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const h = 0.35 + (i % 4) * 0.08;
      g.add(mesh(sphere(0.05, 8, 8), i % 2 ? leafM : deep, Math.cos(a) * 0.05, potH + h / 2, Math.sin(a) * 0.05, { sx: 0.5, sy: h / 0.1, sz: 0.12, ry: a, rz: Math.cos(a) * 0.12, rx: Math.sin(a) * 0.12 }));
    }
  } else if (kind === 'fern') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.add(mesh(sphere(0.18 * s, 8, 6), i % 2 ? leafM : deep, Math.cos(a) * 0.13 * s, potH + 0.1 * s, Math.sin(a) * 0.13 * s, { sx: 0.35, sy: 0.08, sz: 1, ry: -a + Math.PI / 2, rx: 0.5 }));
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(mesh(cone(0.015, 0.06, 6), mat(P.sage, 'matte'), Math.cos(a) * 0.025, potH + 0.025, Math.sin(a) * 0.025, { rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6 }));
    }
    g.add(mesh(cone(0.015, 0.06, 6), mat(P.sage, 'matte'), 0, potH + 0.035, 0));
  }
  g.add(blob(potR * 4, potR * 4));
  return g;
}

/** Flower bouquet in a vase — emotionally meaningful prop in the bedroom. */
export function bouquet(main: number = P.flowerPink) {
  const g = group();
  g.add(mesh(lathe('vase', [[0.001, 0], [0.05, 0], [0.07, 0.08], [0.045, 0.18], [0.05, 0.22], [0.044, 0.22], [0.001, 0.2]], 20), mat(P.glass, 'glass', { opacity: 0.45 }), 0, 0, 0, { shadow: false }));
  g.add(mesh(lathe('vaseWater', [[0.001, 0.005], [0.046, 0.005], [0.062, 0.08], [0.04, 0.13], [0.001, 0.13]], 16), mat(0xbfd9de, 'glass', { opacity: 0.35 }), 0, 0, 0, { shadow: false }));
  const stemM = mat(P.leafDeep, 'matte');
  const colors = [main, P.flowerWhite, main, P.blush, P.flowerWhite, main, P.flowerYellow];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39996;
    const r = i === 0 ? 0 : 0.035 + (i % 3) * 0.022;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.34 + ((i * 37) % 7) * 0.012;
    g.add(mesh(cyl(0.003, 0.003, h, 4), stemM, x * 0.5, h / 2, z * 0.5, { rz: -x * 1.5, rx: z * 1.5 }));
    const c = colors[i % colors.length];
    const head = group(x * 1.6, h, z * 1.6);
    // layered petals: sphere core + petal ring
    head.add(mesh(sphere(0.026, 10, 8), mat(c, 'matte', { roughness: 0.8 }), 0, 0, 0, { sy: 0.75 }));
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2;
      head.add(mesh(sphere(0.018, 8, 6), mat(c, 'matte', { roughness: 0.85 }), Math.cos(pa) * 0.022, -0.004, Math.sin(pa) * 0.022, { sy: 0.45 }));
    }
    g.add(head);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(mesh(sphere(0.04, 8, 6), mat(P.leaf, 'leaf', { side: THREE.DoubleSide }), Math.cos(a) * 0.07, 0.27, Math.sin(a) * 0.07, { sx: 0.4, sy: 0.1, sz: 1, ry: -a, rx: 0.6 }));
  }
  return g;
}

export function rug(w: number, d: number, round = false, colors: [number, number, number] = [P.cream, P.dustyRose, P.sage]) {
  const key = `rug${colors.join()}${round}`;
  const tex = Tex.canvas(key, 256, 256, (ctx, W, H) => {
    const c = (n: number) => '#' + n.toString(16).padStart(6, '0');
    ctx.fillStyle = c(colors[0]); ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = c(colors[1]); ctx.lineWidth = 10;
    if (round) {
      for (const r of [110, 80, 40]) { ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = c(colors[2]);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.arc(W / 2 + Math.cos(a) * 60, H / 2 + Math.sin(a) * 60, 8, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.strokeRect(16, 16, W - 32, H - 32);
      ctx.strokeStyle = c(colors[2]); ctx.lineWidth = 6; ctx.strokeRect(34, 34, W - 68, H - 68);
      ctx.fillStyle = c(colors[1]);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        ctx.save(); ctx.translate(58 + i * 35, 58 + j * 35); ctx.rotate(Math.PI / 4); ctx.fillRect(-7, -7, 14, 14); ctx.restore();
      }
    }
    // woven noise
    const img = ctx.getImageData(0, 0, W, H);
    for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    ctx.putImageData(img, 0, 0);
  });
  const geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, 0.015, 40) : rbox(w, 0.015, d, 0.007, 2);
  const m = mesh(geo, pictureMat(tex), 0, 0.008, 0, { shadow: false });
  if (round) m.scale.z = d / w;
  // remap uv for rbox top: RoundedBox has planar uvs per face already
  return group(0, 0, 0, 0, m);
}

/** Curtain pair on a rod. userData.panels → animate sway; open() toggles. */
export function curtains(w: number, h: number, color: number = P.blush) {
  const g = group();
  g.add(mesh(cyl(0.012, 0.012, w + 0.3, 8), mat(P.mustard, 'metal', { roughness: 0.35 }), 0, h, 0.0, { rz: Math.PI / 2 }));
  for (const sx of [-1, 1]) g.add(mesh(sphere(0.025, 10, 8), mat(P.mustard, 'metal'), sx * (w / 2 + 0.16), h, 0));
  const cm = mat(color, 'fabric', { repeat: 3, side: THREE.DoubleSide });
  const panels: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const pnl = mesh(drape(w * 0.32, h - 0.05, 4, 0.025), cm, sx * (w / 2 - w * 0.12), (h - 0.05) / 2, 0.02, { shadow: false });
    pnl.userData.side = sx;
    panels.push(pnl);
    g.add(pnl);
  }
  g.userData.panels = panels;
  g.userData.dynamic = true;
  g.userData.w = w;
  return g;
}

export function pictureFrame(w: number, h: number, art: string, frameC: number = P.oak) {
  const tex = Tex.canvas(`art-${art}`, 192, Math.round(192 * (h / w)), (ctx, W, H) => drawArt(ctx, W, H, art));
  const g = group();
  g.add(mesh(rbox(w + 0.05, h + 0.05, 0.03, 0.01), wood(frameC), 0, 0, 0));
  g.add(mesh(plane(w, h), mat(P.white, 'matte'), 0, 0, 0.0155, { shadow: false }));
  g.add(mesh(plane(w - 0.04, h - 0.04), pictureMat(tex), 0, 0, 0.016, { shadow: false }));
  return g;
}

/** Original procedural artwork (no external images). */
export function drawArt(ctx: CanvasRenderingContext2D, W: number, H: number, art: string) {
  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
  if (art === 'sunset') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6c28b'); g.addColorStop(0.55, '#e88a6e'); g.addColorStop(0.56, '#5d7f99'); g.addColorStop(1, '#3d5c75');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe6b0'; ctx.beginPath(); ctx.arc(W * 0.5, H * 0.52, W * 0.13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2f4456'; ctx.fillRect(W * 0.1, H * 0.75, W * 0.18, 3);
  } else if (art === 'leaf') {
    ctx.fillStyle = hex(P.cream); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hex(P.sageDeep);
    ctx.beginPath(); ctx.ellipse(W / 2, H / 2, W * 0.2, H * 0.36, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hex(P.cream); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W * 0.4, H * 0.8); ctx.lineTo(W * 0.6, H * 0.2); ctx.stroke();
  } else if (art === 'arch') {
    ctx.fillStyle = hex(P.blush); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hex(P.terracotta); ctx.beginPath(); ctx.arc(W / 2, H * 0.62, W * 0.3, Math.PI, 0); ctx.fill(); ctx.fillRect(W * 0.2, H * 0.62, W * 0.6, H * 0.3);
    ctx.fillStyle = hex(P.mustard); ctx.beginPath(); ctx.arc(W * 0.7, H * 0.25, W * 0.08, 0, Math.PI * 2); ctx.fill();
  } else if (art === 'mosque') {
    // Stylised Baiturrahman-inspired silhouette (generic domes, original drawing)
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9fc3d8'); g.addColorStop(1, '#f2e2c4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f7f3ec'; ctx.fillRect(W * 0.15, H * 0.55, W * 0.7, H * 0.3);
    ctx.fillStyle = '#2f2f36';
    for (const [x, r] of [[0.5, 0.14], [0.27, 0.08], [0.73, 0.08]] as const) { ctx.beginPath(); ctx.arc(W * x, H * 0.55, W * r, Math.PI, 0); ctx.fill(); }
    ctx.fillRect(W * 0.08, H * 0.25, W * 0.04, H * 0.6); ctx.fillRect(W * 0.88, H * 0.25, W * 0.04, H * 0.6);
    ctx.fillStyle = hex(P.grassDeep); ctx.fillRect(0, H * 0.85, W, H * 0.15);
  } else if (art === 'family') {
    // abstract warm silhouettes (no real faces / no private photos)
    ctx.fillStyle = '#efe2cc'; ctx.fillRect(0, 0, W, H);
    const cols = [P.maroon, P.sageDeep, P.dustyRose, P.teakDark];
    cols.forEach((c, i) => { ctx.fillStyle = hex(c); const x = W * (0.2 + i * 0.2); ctx.beginPath(); ctx.arc(x, H * 0.42, W * 0.06, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x, H * 0.75, W * 0.08, H * 0.2, 0, Math.PI, 0); ctx.fill(); });
  } else {
    ctx.fillStyle = hex(P.sage); ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hex(P.cream); ctx.beginPath(); ctx.arc(W * 0.35, H * 0.4, W * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hex(P.terracotta); ctx.fillRect(W * 0.45, H * 0.45, W * 0.35, H * 0.35);
  }
}

export function wallShelf(w = 0.9, color: number = P.oak) {
  const g = group();
  g.add(mesh(rbox(w, 0.03, 0.2, 0.01), wood(color), 0, 0, 0));
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) g.add(mesh(rbox(0.02, 0.12, 0.14, 0.005), mat(P.charcoal, 'metal'), x, -0.07, -0.02));
  return g;
}

export function pendantLamp(color: number = P.cream, drop = 0.6) {
  const g = group();
  g.add(mesh(cyl(0.004, 0.004, drop, 4), mat(P.charcoal, 'matte'), 0, -drop / 2, 0, { shadow: false }));
  const shadeM = lampGlow(color);
  const shade = mesh(lathe('pendant', [[0.02, 0], [0.05, -0.02], [0.17, -0.16], [0.18, -0.18], [0.16, -0.18]], 24), mat(P.rattan, 'wood', { side: THREE.DoubleSide }), 0, -drop, 0, { shadow: false });
  g.add(shade);
  g.add(mesh(sphere(0.05, 12, 8), shadeM, 0, -drop - 0.12, 0, { shadow: false }));
  g.userData.shade = shadeM;
  return g;
}

export function ceilingLamp(color: number = P.cream) {
  const g = group();
  const shadeM = lampGlow(color);
  g.add(mesh(cyl(0.1, 0.1, 0.03, 20), mat(P.white, 'matte'), 0, -0.015, 0));
  g.add(mesh(sphere(0.2, 24, 12, ), shadeM, 0, -0.03, 0, { sy: 0.32, shadow: false }));
  g.userData.shade = shadeM;
  return g;
}

export function sofa(w = 1.9, color: number = P.sage) {
  const g = group();
  const f = fab(color, 3);
  g.add(mesh(rbox(w, 0.24, 0.84, 0.06), f, 0, 0.26, 0));
  g.add(mesh(rbox(w, 0.5, 0.2, 0.08), f, 0, 0.55, -0.34));
  for (const sx of [-1, 1]) g.add(mesh(rbox(0.18, 0.36, 0.84, 0.08), f, sx * (w / 2 - 0.09), 0.44, 0));
  const seatW = (w - 0.36) / 2;
  for (const sx of [-1, 1]) {
    g.add(mesh(cushion(seatW - 0.02, 0.14, 0.62), f, sx * (seatW / 2), 0.43, 0.06));
    g.add(mesh(cushion(seatW - 0.04, 0.14, 0.4), f, sx * (seatW / 2), 0.66, -0.2, { rx: Math.PI / 2 - 0.25 }));
  }
  g.add(mesh(cushion(0.34, 0.12, 0.34), fab(P.mustard), -w / 2 + 0.36, 0.62, -0.12, { rx: -1.2, rz: 0.2 }));
  g.add(mesh(cushion(0.32, 0.12, 0.32), fab(P.cream), w / 2 - 0.36, 0.62, -0.12, { rx: -1.2, rz: -0.2 }));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.025, 0.018, 0.14, 8), wood(P.walnut), x * (w / 2 - 0.08), 0.07, z * 0.34));
  g.add(blob(w + 0.4, 1.2));
  return g;
}

export function coffeeTable(w = 1.0, d = 0.55) {
  const g = group();
  g.add(mesh(rbox(w, 0.05, d, 0.02), wood(P.teak), 0, 0.42, 0));
  g.add(mesh(rbox(w - 0.1, 0.02, d - 0.1, 0.01), mat(P.rattan, 'wood'), 0, 0.14, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.025, 0.02, 0.4, 8), wood(P.teak), x * (w / 2 - 0.06), 0.2, z * (d / 2 - 0.06)));
  g.add(blob(w + 0.3, d + 0.3));
  return g;
}

export function tvCabinet(w = 1.6) {
  const g = group();
  g.add(mesh(rbox(w, 0.45, 0.42, 0.02), wood(P.oakLight), 0, 0.3, 0));
  for (let i = 0; i < 3; i++) g.add(mesh(rbox(w / 3 - 0.04, 0.34, 0.02, 0.006), mat(P.rattan, 'wood'), (i - 1) * (w / 3), 0.3, 0.21));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.02, 0.015, 0.08, 8), wood(P.walnut), x * (w / 2 - 0.06), 0.04, z * 0.16));
  const tv = group(0, 0.53, -0.05);
  tv.add(mesh(rbox(1.0, 0.6, 0.04, 0.01), mat(P.ink, 'gloss', { roughness: 0.25 }), 0, 0.33, 0));
  tv.add(mesh(rbox(0.2, 0.02, 0.14, 0.005), mat(P.ink, 'matte'), 0, 0.0, 0));
  tv.add(mesh(rbox(0.04, 0.06, 0.03, 0.005), mat(P.ink, 'matte'), 0, 0.03, 0));
  g.add(tv);
  g.add(blob(w + 0.3, 0.8));
  return g;
}

export function diningSet(chairs = 4) {
  const g = group();
  g.add(mesh(rbox(1.3, 0.05, 0.8, 0.02), wood(P.teak), 0, 0.74, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(cyl(0.03, 0.025, 0.72, 8), wood(P.teak), x * 0.58, 0.36, z * 0.32));
  g.add(mesh(rbox(0.9, 0.006, 0.3, 0.003), fab(P.cream), 0, 0.768, 0, { shadow: false }));
  const pos: [number, number, number][] = [[-0.33, 0.62, Math.PI], [0.33, 0.62, Math.PI], [-0.33, -0.62, 0], [0.33, -0.62, 0]];
  for (let i = 0; i < chairs; i++) { const c = chair(P.teak, P.cream); c.position.set(pos[i][0], 0, pos[i][1]); c.rotation.y = pos[i][2]; g.add(c); }
  // fruit bowl & tudung saji (food cover — very Indonesian home detail)
  g.add(mesh(lathe('bowl', [[0.001, 0], [0.06, 0], [0.13, 0.07], [0.12, 0.07], [0.055, 0.008], [0.001, 0.008]], 20), mat(P.cream, 'gloss'), 0.25, 0.765, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(sphere(0.04, 10, 8), mat([P.orange, P.flowerRed, P.mustard, P.leafLight][i], 'gloss', { roughness: 0.4 }), 0.25 + Math.cos(i * 1.6) * 0.05, 0.81, Math.sin(i * 1.6) * 0.05));
  g.add(mesh(lathe('tudung', [[0.001, 0.2], [0.05, 0.19], [0.22, 0.04], [0.24, 0.0], [0.23, 0.0], [0.04, 0.17], [0.001, 0.18]], 8), mat(P.rattan, 'wood', { side: THREE.DoubleSide }), -0.25, 0.765, 0));
  g.add(mesh(torus(0.03, 0.008, 6, 12), mat(P.rattan, 'wood'), -0.25, 0.975, 0, { rx: Math.PI / 2 }));
  g.add(blob(2.0, 2.0));
  return g;
}

export function kitchenCounter(w = 2.4) {
  const g = group();
  g.add(mesh(rbox(w, 0.86, 0.6, 0.02), wood(P.white), 0, 0.43, 0));
  g.add(mesh(rbox(w + 0.04, 0.04, 0.64, 0.015), mat(P.offWhite, 'terrazzo'), 0, 0.88, 0));
  const n = Math.round(w / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    g.add(mesh(rbox(w / n - 0.03, 0.7, 0.02, 0.008), wood(P.sage), x, 0.42, 0.3));
    g.add(mesh(capsule(0.008, 0.1, 4), mat(P.mustard, 'metal'), x + (w / n) * 0.35, 0.66, 0.32, { rz: Math.PI / 2 }));
  }
  // sink
  g.add(mesh(rbox(0.5, 0.02, 0.38, 0.06), mat(P.metal, 'metal'), -w / 4, 0.905, 0.02));
  g.add(mesh(rbox(0.44, 0.03, 0.32, 0.05), mat(P.metalDark, 'metal'), -w / 4, 0.9, 0.02));
  g.add(mesh(torus(0.08, 0.012, 6, 16, Math.PI), mat(P.metal, 'metal'), -w / 4, 0.98, -0.2, { ry: Math.PI / 2 }));
  g.add(mesh(cyl(0.014, 0.014, 0.12, 8), mat(P.metal, 'metal'), -w / 4, 0.94, -0.25));
  // two-burner gas stove + wok
  const sx = w / 4;
  g.add(mesh(rbox(0.6, 0.08, 0.4, 0.02), mat(P.charcoal, 'metal'), sx, 0.94, 0));
  for (const dx of [-0.15, 0.15]) g.add(mesh(torus(0.06, 0.012, 6, 16), mat(P.metalDark, 'metal'), sx + dx, 0.99, 0, { rx: Math.PI / 2 }));
  g.add(mesh(lathe('wok', [[0.001, 0], [0.08, 0.005], [0.16, 0.06], [0.17, 0.07], [0.16, 0.07], [0.075, 0.015], [0.001, 0.012]], 20), mat(P.ink, 'metal', { side: THREE.DoubleSide }), sx - 0.15, 1.0, 0));
  g.add(mesh(lathe('pot', [[0.001, 0], [0.1, 0], [0.1, 0.14], [0.095, 0.14], [0.095, 0.01], [0.001, 0.01]], 18), mat(P.metal, 'metal', { side: THREE.DoubleSide }), sx + 0.15, 1.0, 0));
  // upper shelf with jars
  const sh = wallShelf(w * 0.6, P.oak); sh.position.set(-w * 0.15, 1.55, -0.2); g.add(sh);
  for (let i = 0; i < 5; i++) {
    g.add(mesh(lathe('jar', [[0.001, 0], [0.04, 0], [0.042, 0.12], [0.03, 0.14], [0.001, 0.14]], 12), mat(P.glass, 'glass', { opacity: 0.5 }), -w * 0.35 + i * 0.13, 1.565, -0.2, { shadow: false }));
    g.add(mesh(cyl(0.035, 0.035, 0.07, 10), mat([P.mustard, P.walnut, P.flowerRed, P.white, P.leafDeep][i], 'matte'), -w * 0.35 + i * 0.13, 1.6, -0.2));
  }
  g.add(blob(w + 0.3, 1.0));
  return g;
}

export function fridge(color: number = P.mint) {
  const g = group();
  const m = mat(color, 'gloss', { roughness: 0.3 });
  g.add(mesh(rbox(0.66, 1.7, 0.66, 0.06), m, 0, 0.87, 0));
  g.add(mesh(box(0.64, 0.01, 0.02), mat(P.greyWarm, 'matte'), 0, 1.25, 0.33));
  g.add(mesh(capsule(0.012, 0.2, 4), mat(P.metal, 'metal'), 0.27, 1.42, 0.35));
  g.add(mesh(capsule(0.012, 0.3, 4), mat(P.metal, 'metal'), 0.27, 0.95, 0.35));
  // magnets / note
  g.add(mesh(rbox(0.12, 0.16, 0.005, 0.002), mat(P.white, 'matte'), -0.12, 1.0, 0.335));
  g.add(mesh(cyl(0.015, 0.015, 0.01, 10), mat(P.flowerRed, 'gloss'), -0.12, 1.07, 0.34, { rx: Math.PI / 2 }));
  g.add(blob(0.9, 0.9));
  return g;
}

export function wallClock() {
  const tex = Tex.canvas('clockface', 128, 128, (ctx, W) => {
    ctx.fillStyle = '#f7f3ec'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#3a3532';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.fillRect(W / 2 + Math.cos(a) * 50 - 2, W / 2 + Math.sin(a) * 50 - 2, 4, 4); }
  });
  const g = group();
  g.add(mesh(cyl(0.17, 0.17, 0.04, 28), wood(P.walnut), 0, 0, 0, { rx: Math.PI / 2 }));
  g.add(mesh(new THREE.CircleGeometry(0.15, 28), pictureMat(tex), 0, 0, 0.021, { shadow: false }));
  const hh = mesh(box(0.012, 0.08, 0.004), mat(P.ink, 'matte'), 0, 0, 0.026, { shadow: false });
  hh.geometry = hh.geometry.clone().translate(0, 0.035, 0);
  const mm = mesh(box(0.008, 0.12, 0.004), mat(P.ink, 'matte'), 0, 0, 0.028, { shadow: false });
  mm.geometry = mm.geometry.clone().translate(0, 0.055, 0);
  g.add(hh, mm);
  g.userData.hands = { h: hh, m: mm };
  g.userData.dynamic = true;
  return g;
}

export function shoeRack() {
  const g = group();
  g.add(mesh(rbox(0.8, 0.04, 0.3, 0.01), wood(P.teak), 0, 0.3, 0));
  g.add(mesh(rbox(0.8, 0.04, 0.3, 0.01), wood(P.teak), 0, 0.08, 0));
  for (const x of [-0.38, 0.38]) g.add(mesh(rbox(0.04, 0.36, 0.3, 0.01), wood(P.teak), x, 0.18, 0));
  const shoeCols = [P.white, P.maroon, P.charcoal, P.blush];
  for (let i = 0; i < 4; i++) {
    for (const dx of [-0.04, 0.04]) g.add(mesh(rbox(0.07, 0.06, 0.2, 0.025), mat(shoeCols[i], 'matte'), -0.27 + i * 0.18 + dx, 0.35, 0));
  }
  g.add(blob(1, 0.6));
  return g;
}

export function catBed() {
  const g = group();
  g.add(mesh(torus(0.22, 0.07, 10, 24), fab(P.cream, 2), 0, 0.07, 0, { rx: Math.PI / 2 }));
  g.add(mesh(cyl(0.22, 0.22, 0.04, 24), fab(P.mustard, 2), 0, 0.03, 0));
  g.add(blob(0.7, 0.7));
  return g;
}

export function basket(color: number = P.rattan) {
  const g = group();
  g.add(mesh(lathe('basket', [[0.001, 0], [0.14, 0], [0.18, 0.24], [0.17, 0.24], [0.13, 0.01], [0.001, 0.01]], 16), mat(color, 'wood', { side: THREE.DoubleSide }), 0, 0, 0));
  g.add(mesh(cushion(0.28, 0.08, 0.28), fab(P.dustyBlue), 0, 0.22, 0, { rz: 0.2 }));
  return g;
}

export function phone(color: number = P.ink) {
  const g = group();
  g.add(mesh(rbox(0.075, 0.008, 0.155, 0.006), mat(color, 'gloss', { roughness: 0.2 }), 0, 0.004, 0));
  g.add(mesh(plane(0.065, 0.14), glow(0x7aa7c7, 0.25), 0, 0.0085, 0, { rx: -Math.PI / 2, shadow: false }));
  return g;
}

export function prayerMat() {
  const tex = Tex.canvas('sajadah', 96, 192, (ctx, W, H) => {
    ctx.fillStyle = '#7e2e36'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d9a845'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.beginPath(); ctx.moveTo(18, 60); ctx.quadraticCurveTo(W / 2, 10, W - 18, 60); ctx.lineTo(W - 18, H - 20); ctx.lineTo(18, H - 20); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#d9a845'; for (let i = 0; i < 6; i++) ctx.fillRect(10 + i * 14, H - 12, 6, 6);
  });
  return group(0, 0, 0, 0, mesh(rbox(0.65, 0.01, 1.15, 0.004), pictureMat(tex), 0, 0.006, 0, { shadow: false }));
}
