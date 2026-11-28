import * as THREE from 'three';
import { clips, clipGroundSpeed, type Joint } from '../animation/clips';
import { mat } from '../rendering/materials';
import { skinify } from '../animation/skinify';
import { blob, capsule, lathe, rbox, sphere } from '../rendering/geo';
import { P } from '../rendering/palette';

// Original procedural stylised humanoid. A joint hierarchy (hips → spine →
// chest → neck → head, shoulders/elbows/wrists, thighs/knees/ankles) carries
// sculpted rounded parts; clothing, hair and hijab are modular so the wardrobe
// can swap outfits at runtime without rebuilding the rig or the animator.

export type HairStyle = 'long' | 'bun' | 'bob' | 'short' | 'buzz' | 'hijab';
export type Sleeve = 'short' | 'long' | 'none';
export type BottomStyle = 'pants' | 'wide' | 'shorts' | 'skirt';

export interface Appearance {
  gender: 'f' | 'm';
  height: number; // metres
  build?: number; // 0.9 slim … 1.15 broad
  skin: number;
  hair: HairStyle;
  hairColor: number;
  hijabColor?: number;
  top: { color: number; accent?: number; sleeve: Sleeve; length: number; pattern?: 'plain' | 'stripe' | 'apron' };
  bottom: { color: number; style: BottomStyle };
  shoes: number;
  glasses?: boolean;
  bag?: number;
}

const BASE_H = 1.6;
let charSerial = 0;

export class Character {
  readonly root = new THREE.Group();
  readonly model = new THREE.Group();
  readonly joints = {} as Record<Joint | 'hipsOffset', THREE.Object3D>;
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private currentName = '';
  private parts: THREE.Object3D[] = [];
  private skinned: THREE.SkinnedMesh[] = [];
  private eyes: THREE.Object3D[] = [];
  private blinkT = 2 + Math.random() * 3;
  private once: { name: string; then: string; t: number } | null = null;
  appearance: Appearance;
  readonly id: string;
  /** leg length in metres for stride → speed matching */
  legLength = 0.76;
  readonly shadow: THREE.Mesh;

  constructor(app: Appearance, id?: string) {
    this.id = id ?? `char${charSerial++}`;
    this.appearance = app;
    this.root.name = this.id;
    this.root.userData.dynamic = true;
    this.root.add(this.model);
    this.buildRig();
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const c of clips()) {
      const a = this.mixer.clipAction(c);
      if (c.name === 'interact') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
    this.setAppearance(app);
    this.shadow = blob(0.7, 0.55, 0, 0, 0.015);
    this.root.add(this.shadow);
    this.play('idle', 0);
  }

  private j(name: Joint | 'hipsOffset', parent: THREE.Object3D, x: number, y: number, z = 0) {
    const o = new THREE.Bone();
    o.name = name; o.position.set(x, y, z);
    parent.add(o);
    this.joints[name] = o;
    return o;
  }

  private buildRig() {
    const off = this.j('hipsOffset', this.model, 0, 0);
    const hips = this.j('hips', off, 0, 0.84);
    const spine = this.j('spine', hips, 0, 0.06);
    const chest = this.j('chest', spine, 0, 0.18);
    const neck = this.j('neck', chest, 0, 0.24);
    this.j('head', neck, 0, 0.06);
    for (const [s, sx] of [['L', 1], ['R', -1]] as const) {
      const sh = this.j(`shoulder${s}`, chest, 0.142 * sx, 0.195);
      const el = this.j(`elbow${s}`, sh, 0, -0.26);
      this.j(`wrist${s}`, el, 0, -0.24);
      const th = this.j(`thigh${s}`, hips, 0.085 * sx, -0.04);
      const kn = this.j(`knee${s}`, th, 0, -0.38);
      this.j(`ankle${s}`, kn, 0, -0.36);
    }
  }

  setAppearance(app: Appearance) {
    this.appearance = app;
    for (const p of this.parts) p.parent?.remove(p);
    for (const m of this.skinned) { m.parent?.remove(m); m.geometry.dispose(); m.skeleton.dispose(); }
    this.parts = []; this.eyes = []; this.skinned = [];
    const s = app.height / BASE_H;
    this.model.scale.setScalar(s);
    this.legLength = 0.74 * s;
    const build = app.build ?? (app.gender === 'm' ? 1.08 : 0.96);
    const J = this.joints;
    const skin = mat(app.skin, 'skin');
    const topM = mat(app.top.color, 'fabric', { repeat: 2 });
    const accM = mat(app.top.accent ?? app.top.color, 'fabric', { repeat: 2 });
    const botM = mat(app.bottom.color, 'fabric', { repeat: 2 });
    const shoeM = mat(app.shoes, 'matte', { roughness: 0.55 });
    const hairM = mat(app.hairColor, 'matte', { roughness: 0.55 });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true; mesh.receiveShadow = false;
      parent.add(mesh); this.parts.push(mesh);
      return mesh;
    };
    const f = app.gender === 'f';
    const shoulderW = f ? 0.95 : 1.08;

    // ---------- Torso ----------
    const tLen = app.top.length; // tunic length below waist
    add(J.hips, sphere(0.125, 18, 12), app.bottom.style === 'skirt' ? botM : botM, 0, -0.01, 0, 1.0 * build, 0.72, 0.8);
    const abdomen = lathe(`abd${f}`, [[0.001, -0.09], [0.112, -0.08], [0.118, -0.02], f ? [0.1, 0.09] : [0.11, 0.09], [0.115, 0.2], [0.001, 0.21]], 20);
    add(J.spine, abdomen, topM, 0, 0, 0, build, 1, 0.74);
    const chestG = lathe(`chest${f}`, [[0.001, -0.05], [0.118, -0.04], f ? [0.13, 0.08] : [0.135, 0.06], f ? [0.138, 0.15] : [0.15, 0.15], [0.128 * shoulderW, 0.215], [0.07, 0.262], [0.001, 0.265]], 22);
    add(J.chest, chestG, topM, 0, 0, 0, build * shoulderW, 1, 0.72);
    if (app.top.pattern === 'stripe') {
      for (let i = 0; i < 3; i++) add(J.chest, lathe(`stripe${i}${f}`, [[0.142, 0.03 + i * 0.06], [0.146, 0.045 + i * 0.06]], 22), accM, 0, 0, 0, build * shoulderW, 1, 0.73);
    }
    if (app.top.pattern === 'apron') {
      add(J.chest, rbox(0.17, 0.2, 0.014, 0.006), accM, 0, 0.06, 0.098, 1, 1, 1, -0.08, 0, 0);
      add(J.spine, rbox(0.22, 0.3, 0.014, 0.006), accM, 0, -0.04, 0.088, 1, 1, 1, 0.04, 0, 0);
    }
    // Collar trim
    add(J.chest, lathe('collar', [[0.068, 0.248], [0.078, 0.236], [0.082, 0.25]], 18), accM, 0, 0, 0, build, 1, 0.85);
    if (tLen > 0) {
      // Tunic / long shirt flaring over the hips
      const r0 = 0.122, r1 = 0.15 + tLen * 0.18;
      const tunic = lathe(`tunic${tLen}`, [[r0, 0.08], [r0 + 0.008, 0.0], [r1 * 0.95, -tLen * 0.7], [r1, -tLen], [r1 - 0.012, -tLen - 0.012]], 24);
      const tm = add(J.hips, tunic, topM, 0, 0.0, 0, build, 1, 0.78);
      (tm.material as THREE.Material).side = THREE.DoubleSide;
    }

    // ---------- Neck & head ----------
    const neckM = app.hair === 'hijab' ? mat(app.hijabColor ?? P.dustyRose, 'fabric', { repeat: 2 }) : skin;
    add(J.neck, capsule(app.hair === 'hijab' ? 0.058 : 0.045, 0.06, 6), neckM, 0, 0.03, 0);
    const head = J.head;
    const hc = new THREE.Vector3(0, 0.095, 0.005);
    add(head, sphere(0.118, 28, 20), skin, hc.x, hc.y, hc.z, 0.93, 1.04, 1.0);
    // jaw/cheek softness
    add(head, sphere(0.09, 20, 14), skin, 0, 0.06, 0.0, 1.0, 0.85, 0.98);
    // ears
    if (app.hair === 'short' || app.hair === 'buzz' || app.hair === 'bun') {
      for (const sx of [1, -1]) add(head, sphere(0.024, 10, 8), skin, 0.106 * sx, 0.085, 0.0, 0.5, 1, 0.8);
    }
    // eyes: dark glossy ovals with a catch-light
    const eyeM = mat(0x2a1c17, 'gloss', { roughness: 0.2 });
    const lightM = mat(0xffffff, 'matte', { emissive: 0xffffff, emissiveIntensity: 0.6 });
    for (const sx of [1, -1]) {
      const eg = new THREE.Group();
      eg.position.set(0.041 * sx, 0.093, 0.11);
      eg.rotation.y = 0.32 * sx;
      head.add(eg); this.parts.push(eg); this.eyes.push(eg);
      const e = new THREE.Mesh(sphere(0.021, 14, 10), eyeM); e.scale.set(0.9, f ? 1.3 : 1.12, 0.42); eg.add(e);
      const l = new THREE.Mesh(sphere(0.006, 8, 6), lightM); l.position.set(0.006, 0.01, 0.008); eg.add(l);
      // brow
      const brow = add(head, capsule(0.0045, 0.03, 4), hairM, 0.043 * sx, 0.136, 0.106, 1, 1, 0.7, 0, 0, Math.PI / 2 + (f ? 0.12 : 0.05) * sx);
      brow.rotation.y = 0.3 * sx;
      if (f) {
        // lashes hint
        add(head, capsule(0.003, 0.016, 3), eyeM, 0.061 * sx, 0.115, 0.102, 1, 1, 1, 0, 0.4 * sx, Math.PI / 2 - 0.5 * sx);
      }
    }
    // nose & mouth
    add(head, sphere(0.012, 10, 8), skin, 0, 0.07, 0.118, 1, 0.9, 0.9);
    const mouthM = mat(f ? 0xb5615f : 0x96584c, 'matte');
    const mouth = add(head, new THREE.TorusGeometry(0.014, 0.0032, 6, 12, Math.PI), mouthM, 0, 0.048, 0.106, 1, 0.8, 1, 0, 0, Math.PI);
    mouth.rotation.x = -0.25;
    // blush
    const blushM = mat(0xf0a3a0, 'matte', { transparent: true, opacity: 0.38 });
    if (f) for (const sx of [1, -1]) {
      const b = add(head, new THREE.CircleGeometry(0.015, 12), blushM, 0.07 * sx, 0.07, 0.094, 1.25, 0.75, 1);
      b.rotation.y = 0.62 * sx; b.castShadow = false;
    }
    if (app.glasses) {
      const gm = mat(P.charcoal, 'metal', { roughness: 0.4 });
      for (const sx of [1, -1]) {
        const ring = add(head, new THREE.TorusGeometry(0.024, 0.003, 6, 18), gm, 0.042 * sx, 0.095, 0.118);
        ring.rotation.y = 0.25 * sx;
      }
      add(head, capsule(0.0025, 0.022, 3), gm, 0, 0.098, 0.122, 1, 1, 1, 0, 0, Math.PI / 2);
    }
    this.buildHair(app, hairM, hc, add);

    // ---------- Arms ----------
    const longSleeve = app.top.sleeve === 'long';
    for (const [s, sx] of [['L', 1], ['R', -1]] as const) {
      const sh = J[`shoulder${s}`], el = J[`elbow${s}`], wr = J[`wrist${s}`];
      add(sh, sphere(0.058, 16, 12), app.top.sleeve === 'none' ? skin : topM, -0.012 * sx, -0.012, 0, 1.15, 0.92, 0.86);
      const upper = lathe(`uarm${f}`, [[0.001, 0.02], [0.046, 0.0], [0.044, -0.13], [0.037, -0.25], [0.001, -0.27]], 14);
      add(sh, upper, app.top.sleeve === 'none' ? skin : (longSleeve ? topM : skin), 0, 0, 0, build * 0.95, 1, build * 0.95);
      if (app.top.sleeve === 'short') add(sh, lathe('sleeveS', [[0.05, 0.02], [0.053, -0.06], [0.05, -0.12], [0.044, -0.125]], 14), topM, 0, 0, 0, build, 1, build);
      if (longSleeve) add(el, sphere(0.033, 12, 8), topM, 0, 0, 0);
      const fore = lathe(`farm${f}`, [[0.001, 0.01], [0.037, 0.0], [0.035, -0.08], [0.027, -0.22], [0.001, -0.235]], 14);
      add(el, fore, longSleeve ? topM : skin, 0, 0, 0);
      if (longSleeve) add(el, lathe('cuff', [[0.034, -0.17], [0.037, -0.19], [0.033, -0.205]], 14), accM, 0, 0, 0);
      // hand: palm + thumb + finger mitt (rounded, readable at distance)
      add(wr, sphere(0.04, 12, 10), skin, 0, -0.04, 0.004, 0.68, 1.15, 0.48);
      add(wr, capsule(0.012, 0.026, 4), skin, 0.022 * sx * -1 + 0.0, -0.035, 0.022, 1, 1, 1, 0.5, 0, -0.5 * sx);
    }

    // ---------- Legs ----------
    const wide = app.bottom.style === 'wide' || app.bottom.style === 'skirt';
    const shorts = app.bottom.style === 'shorts';
    for (const s of ['L', 'R'] as const) {
      const th = J[`thigh${s}`], kn = J[`knee${s}`], an = J[`ankle${s}`];
      const thigh = lathe(`thigh${wide}`, [[0.001, 0.04], [0.074, 0.02], [wide ? 0.08 : 0.07, -0.14], [wide ? 0.075 : 0.054, -0.37], [0.001, -0.39]], 16);
      add(th, thigh, botM, 0, 0, 0, build, 1, build);
      add(kn, sphere(wide ? 0.068 : 0.05, 12, 8), shorts ? skin : botM, 0, 0.005, 0, build * 0.98, 1, build * 0.98);
      const shin = lathe(`shin${wide}${shorts}`, wide
        ? [[0.001, 0.02], [0.072, 0.0], [0.08, -0.18], [0.088, -0.33], [0.001, -0.335]]
        : [[0.001, 0.02], [0.05, 0.0], [0.055, -0.1], [0.04, -0.3], [0.036, -0.34], [0.001, -0.35]], 16);
      add(kn, shin, shorts ? skin : botM, 0, 0, 0, build, 1, build);
      if (shorts) add(th, lathe('shortsHem', [[0.078, -0.2], [0.08, -0.25], [0.074, -0.26]], 16), botM, 0, 0, 0, build, 1, build);
      // shoe: rounded body + sole
      add(an, rbox(0.084, 0.08, 0.17, 0.036), shoeM, 0, -0.022, 0.035);
      add(an, sphere(0.045, 12, 8), shoeM, 0, -0.03, 0.1, 0.95, 0.75, 0.9);
      add(an, rbox(0.088, 0.018, 0.19, 0.008), mat(new THREE.Color(app.shoes).multiplyScalar(0.72).getHex(), 'matte'), 0, -0.056, 0.045);
    }
    if (app.bag !== undefined) {
      const bm = mat(app.bag, 'fabric', { repeat: 1 });
      add(J.chest, rbox(0.02, 0.36, 0.03, 0.008), bm, 0.09, 0.08, 0.0, 1, 1, 1, 0, 0, 0.62);
      add(J.hips, rbox(0.06, 0.22, 0.2, 0.03), bm, -0.16 * build, 0.0, 0.0);
    }
    // Merge all rigid parts into skinned meshes (one draw call per material).
    const eyeSet = new Set<THREE.Object3D>(this.eyes);
    const keep = (m: THREE.Mesh) => {
      let p: THREE.Object3D | null = m;
      while (p) { if (eyeSet.has(p)) return true; p = p.parent; }
      return (m.material as THREE.Material).transparent;
    };
    const jointList = Object.values(this.joints);
    this.skinned = skinify(this.model, jointList, keep);
    this.parts = this.parts.filter((p) => p.parent);
  }

  private buildHair(app: Appearance, hairM: THREE.Material, hc: THREE.Vector3, add: (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, rx?: number, ry?: number, rz?: number) => THREE.Mesh) {
    const head = this.joints.head;
    const chest = this.joints.chest;
    const H = (k: string, r: number, ps: number, pl: number, ts: number, tl: number) => {
      const key = `hair${k}`;
      return cachedSphere(key, r, ps, pl, ts, tl);
    };
    switch (app.hair) {
      case 'hijab': {
        const hm = mat(app.hijabColor ?? P.dustyRose, 'fabric', { repeat: 3 });
        const trim = mat(new THREE.Color(app.hijabColor ?? P.dustyRose).multiplyScalar(0.82).getHex(), 'fabric', { repeat: 3 });
        const cap = add(head, H('hijCap', 0.131, 0, Math.PI * 2, 0, 1.08), hm, hc.x, hc.y + 0.006, hc.z - 0.004, 0.96, 1.06, 1.02);
        (cap.material as THREE.Material).side = THREE.DoubleSide;
        add(head, H('hijWrap', 0.133, Math.PI / 2 + 0.74, Math.PI * 2 - 1.48, 0.95, 1.5), hm, hc.x, hc.y + 0.004, hc.z - 0.004, 0.97, 1.08, 1.03);
        // soft face-framing rim
        const rim = add(head, new THREE.TorusGeometry(0.1, 0.012, 8, 28, Math.PI * 1.25), trim, 0, hc.y + 0.0, 0.07, 0.92, 1.12, 1, 0, 0, -Math.PI * 0.125);
        rim.rotation.x = -0.25;
        // draped shawl over shoulders and chest
        const drape = add(chest, lathe('hijDrape', [[0.066, 0.33], [0.09, 0.3], [0.135, 0.245], [0.17, 0.17], [0.188, 0.09], [0.19, 0.045], [0.18, 0.035]], 28), hm, 0, 0, 0.0, 1.12 * (app.build ?? 1), 1, 0.8);
        (drape.material as THREE.Material).side = THREE.DoubleSide;
        // lower chin wrap closing the neck under the face opening
        add(head, sphere(0.07, 16, 10), hm, 0, 0.0, 0.035, 1.2, 0.8, 1.0);
        break;
      }
      case 'long':
      case 'bob':
      case 'bun': {
        add(head, H('fCap', 0.127, 0, Math.PI * 2, 0, 1.22), hairM, hc.x, hc.y + 0.004, hc.z - 0.006, 0.95, 1.05, 1.03);
        add(head, H('fBack', 0.128, Math.PI * 0.82, Math.PI * 1.36, 0.5, app.hair === 'bun' ? 1.5 : 1.95), hairM, hc.x, hc.y, hc.z - 0.008, 0.98, 1.06, 1.04);
        // side-swept fringe
        for (let i = 0; i < 4; i++) {
          const x = -0.06 + i * 0.038;
          add(head, sphere(0.04, 12, 8), hairM, x, hc.y + 0.075 - Math.abs(x) * 0.25, 0.088, 1.0, 0.55, 0.45, 0.35, 0, -0.5 + i * 0.15);
        }
        if (app.hair === 'long') {
          add(chest, rbox(0.22, 0.34, 0.07, 0.034), hairM, 0, 0.17, -0.105, 1, 1, 1, 0.06, 0, 0);
          for (const sx of [1, -1]) add(head, capsule(0.03, 0.12, 6), hairM, 0.1 * sx, hc.y - 0.08, -0.02, 1, 1, 0.8, 0, 0, 0.08 * sx);
        } else if (app.hair === 'bob') {
          for (const sx of [1, -1]) add(head, capsule(0.034, 0.06, 6), hairM, 0.103 * sx, hc.y - 0.05, -0.01, 1, 1, 0.9, 0, 0, 0.12 * sx);
        } else {
          add(head, sphere(0.058, 14, 10), hairM, 0, hc.y + 0.1, -0.075, 1, 0.9, 1);
          add(head, new THREE.TorusGeometry(0.04, 0.009, 6, 16), mat(P.mustard, 'matte'), 0, hc.y + 0.075, -0.06, 1, 1, 1, 1.1, 0, 0);
        }
        break;
      }
      case 'short':
      case 'buzz': {
        add(head, H('mCap', 0.125, 0, Math.PI * 2, 0, app.hair === 'buzz' ? 1.02 : 1.08), hairM, hc.x, hc.y + 0.01, hc.z - 0.012, 0.96, 1.05, 1.04);
        add(head, H('mBack', 0.127, Math.PI * 0.86, Math.PI * 1.28, 0.6, 1.72), hairM, hc.x, hc.y, hc.z - 0.008, 0.97, 1.04, 1.04);
        if (app.hair === 'short') {
          // textured quiff tufts
          const tufts: [number, number, number, number][] = [[-0.05, 0.11, 0.07, -0.4], [0.0, 0.125, 0.075, 0.1], [0.05, 0.115, 0.065, 0.5], [-0.025, 0.14, 0.02, 0], [0.03, 0.14, 0.0, 0.3]];
          for (const [x, y, z, rz] of tufts) add(head, sphere(0.045, 12, 8), hairM, x, hc.y + y - 0.06, z, 1.1, 0.6, 0.9, 0.4, 0, rz);
        }
        break;
      }
    }
  }

  // ---------- Animation ----------
  play(name: string, fade = 0.25, timeScale = 1) {
    const a = this.actions.get(name);
    if (!a) return;
    a.timeScale = timeScale;
    if (this.current === a) return;
    a.enabled = true;
    a.reset();
    a.setEffectiveWeight(1);
    if (this.current && fade > 0) a.crossFadeFrom(this.current, fade, true);
    else if (this.current) this.current.stop();
    a.play();
    this.current = a;
    this.currentName = name;
  }

  playOnce(name: string, then = 'idle', fade = 0.2) {
    this.play(name, fade);
    const clip = this.actions.get(name)?.getClip();
    this.once = { name, then, t: clip ? clip.duration * 0.92 : 0.8 };
  }

  get anim() { return this.currentName; }
  get busy() { return this.once !== null; }

  /** Pick idle / turn / walk / run from ground speed with stride-matched playback. */
  locomote(speed: number, turning = false) {
    if (this.once) return;
    const walkRef = clipGroundSpeed('walk', this.legLength);
    const runRef = clipGroundSpeed('run', this.legLength);
    if (speed < 0.12) {
      if (turning) this.play('turn', 0.2); else this.play('idle', 0.3);
    } else if (speed < walkRef * 1.55) {
      this.play('walk', 0.22);
      if (this.current) this.current.timeScale = THREE.MathUtils.clamp(speed / walkRef, 0.55, 1.7);
    } else {
      this.play('run', 0.22);
      if (this.current) this.current.timeScale = THREE.MathUtils.clamp(speed / runRef, 0.7, 1.5);
    }
  }

  update(dt: number) {
    this.mixer.update(dt);
    if (this.once) {
      this.once.t -= dt;
      if (this.once.t <= 0) { const n = this.once.then; this.once = null; this.play(n, 0.3); }
    }
    // blink
    this.blinkT -= dt;
    const closing = this.blinkT < 0.12 && this.blinkT > 0;
    for (const e of this.eyes) e.scale.y = closing ? 0.12 : 1;
    if (this.blinkT <= 0) this.blinkT = 2.2 + Math.random() * 3.5;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
    for (const m of this.skinned) { m.geometry.dispose(); m.skeleton.dispose(); }
    this.skinned = [];
    this.root.parent?.remove(this.root);
  }
}

const sphereCache = new Map<string, THREE.SphereGeometry>();
function cachedSphere(key: string, r: number, ps: number, pl: number, ts: number, tl: number) {
  let g = sphereCache.get(key);
  if (!g) { g = new THREE.SphereGeometry(r, 28, 18, ps, pl, ts, tl); g.userData.shared = true; sphereCache.set(key, g); }
  return g;
}
