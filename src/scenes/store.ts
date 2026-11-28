import * as THREE from 'three';
import { GameScene } from './base';
import { room, signBoard } from '../assets/architecture';
import * as F from '../assets/furniture';
import { group, mesh, rbox, plane, cyl } from '../rendering/geo';
import { mat, glow } from '../rendering/materials';
import { P } from '../rendering/palette';
import { NPC_LOOKS } from '../characters/presets';
import type { Framing } from '../gameplay/camera';

// TokoKita 24 — fictional Indonesian convenience store (original branding).
// Gondola aisles of instanced products, a wall of drinks fridges, checkout.

const PRODUCT_COLORS = [P.flowerRed, P.mustard, P.tealLight, P.orange, P.dustyBlue, P.white, P.sage, P.maroon, 0xf2e15c, 0x5aa0d8, 0xe87fa8, P.leafLight];

export class StoreScene extends GameScene {
  readonly id = 'store';
  readonly locKey = 'loc.store';
  ambience = 'store' as const;
  surface = 'tile';
  framing: Framing = { distance: 10, minDist: 5.5, maxDist: 13, pitch: 0.9, yaw: 0.2, fov: 40, lookHeight: 0.6, bounds: { minX: -3.5, maxX: 3.5, minZ: -2.5, maxZ: 2.2 } };

  protected build() {
    const g = this.game;
    const W = 12, D = 9;
    const { group: shell, cutaway } = room({
      w: W, d: D, h: 3.2,
      floor: { color: 0xf1efe9, surface: 'tile', tile: 1.2 },
      wall: 0xf6f4ef, wainscot: P.teal, trim: P.orange,
      openings: [{ wall: 's', at: 0, width: 2.0, kind: 'door', height: 2.4 }],
      view: 'none',
    }, this.col);
    this.root.add(shell);
    this.cutaway = cutaway;
    this.col.bounds = { minX: -W / 2, maxX: W / 2, minZ: -D / 2, maxZ: D / 2 };

    // brand band along the back wall
    const band = signBoard('TokoKita 24', 'Belanja dekat, hemat, ramah', 3.6, 0.7, P.teal, P.white, P.orange);
    band.position.set(-2.0, 2.65, -D / 2 + 0.05); this.root.add(band);

    // ---- product instancing helpers ----
    const prodBox = new THREE.BoxGeometry(0.12, 0.2, 0.1);
    const prodBottle = new THREE.CylinderGeometry(0.035, 0.04, 0.24, 8);
    const prodBag = new THREE.SphereGeometry(0.09, 8, 6);
    const pmat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const items: { geo: THREE.BufferGeometry; m: THREE.Matrix4; c: THREE.Color }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const fillShelf = (x0: number, x1: number, y: number, z: number, ry: number, kind: 'box' | 'bottle' | 'bag', depth = 0.3) => {
      const geo = kind === 'box' ? prodBox : kind === 'bottle' ? prodBottle : prodBag;
      const step = kind === 'bag' ? 0.2 : kind === 'bottle' ? 0.09 : 0.14;
      const col = PRODUCT_COLORS[Math.floor(rnd() * PRODUCT_COLORS.length)];
      let run = 0, c = col;
      for (let x = x0; x < x1; x += step) {
        if (run-- <= 0) { c = PRODUCT_COLORS[Math.floor(rnd() * PRODUCT_COLORS.length)]; run = 2 + Math.floor(rnd() * 4); }
        for (let k = 0; k < (depth > 0.2 ? 2 : 1); k++) {
          const m = new THREE.Matrix4();
          const off = k * 0.12;
          const lx = x, lz = z + (ry === 0 ? -off : off);
          const yy = y + (kind === 'box' ? 0.1 : kind === 'bottle' ? 0.12 : 0.07);
          m.compose(new THREE.Vector3(lx, yy, lz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry + (rnd() - 0.5) * 0.15, 0)), new THREE.Vector3(1, kind === 'bag' ? 0.7 : 0.9 + rnd() * 0.25, 1));
          items.push({ geo, m, c: new THREE.Color(c) });
        }
      }
    };

    // ---- gondola aisles (run along Z) ----
    const gondola = (x: number, z: number, len: number) => {
      const gp = group(x, 0, z, Math.PI / 2);
      gp.add(mesh(rbox(len, 0.12, 0.9, 0.02), mat(P.charcoal, 'matte'), 0, 0.06, 0));
      gp.add(mesh(rbox(len, 1.55, 0.08, 0.02), mat(P.offWhite, 'gloss'), 0, 0.85, 0));
      for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) gp.add(mesh(rbox(len, 0.03, 0.38, 0.008), mat(P.white, 'gloss'), 0, 0.18 + i * 0.4, sz * 0.24));
      for (const sx of [-1, 1]) gp.add(mesh(rbox(0.06, 1.7, 0.9, 0.015), mat(P.teal, 'gloss'), sx * len / 2, 0.85, 0));
      // end-cap promo sign
      gp.add(mesh(rbox(0.5, 0.35, 0.03, 0.01), mat(P.orange, 'gloss'), len / 2 + 0.03, 1.85, 0, { ry: Math.PI / 2 }));
      this.root.add(gp);
      this.col.box(x, z, 0.95, len + 0.05);
      // products on both faces (world coords: aisle runs along z)
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
        const kinds: ('box' | 'bottle' | 'bag')[] = ['bag', 'box', 'box', 'bottle'];
        const y = 0.195 + i * 0.4;
        const half = len / 2 - 0.1;
        // place along z by swapping axes: generate along x then rotate positions
        const before = items.length;
        fillShelf(-half, half, y, 0, 0, kinds[i], 0.3);
        for (let k = before; k < items.length; k++) {
          const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
          items[k].m.decompose(p, q, sc);
          const wp = new THREE.Vector3(x + sx * (0.24 + (p.z) * -1), p.y, z + p.x);
          q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sx * Math.PI / 2));
          items[k].m.compose(wp, q, sc);
        }
      }
    };
    gondola(-0.6, -0.6, 4.2);
    gondola(1.8, -0.6, 4.2);
    gondola(4.2, -0.6, 4.2);

    // ---- drinks fridges along the back wall ----
    const fr = group(-2.2, 0, -D / 2 + 0.45);
    const nF = 4;
    for (let i = 0; i < nF; i++) {
      const fx = -3 + i * 1.0;
      fr.add(mesh(rbox(0.96, 2.2, 0.75, 0.03), mat(P.white, 'gloss'), fx, 1.1, 0));
      fr.add(mesh(plane(0.84, 1.8), glow(0xe8f4f8, 0.55), fx, 1.15, 0.2));
      for (let s = 0; s < 5; s++) {
        fr.add(mesh(rbox(0.84, 0.02, 0.5, 0.005), mat(P.metal, 'metal'), fx, 0.35 + s * 0.38, 0.05));
      }
      fr.add(mesh(plane(0.88, 1.9), mat(0xd6eef4, 'glass', { opacity: 0.25 }), fx, 1.15, 0.38, { shadow: false }));
      fr.add(mesh(rbox(0.03, 0.5, 0.03, 0.01), mat(P.metal, 'metal'), fx + 0.38, 1.2, 0.41));
    }
    fr.add(mesh(rbox(nF * 1.0, 0.25, 0.78, 0.02), mat(P.teal, 'gloss'), -1.5, 2.33, 0));
    this.root.add(fr);
    this.col.box(-3.7, -D / 2 + 0.45, nF * 1.0, 0.8);
    for (let i = 0; i < nF; i++) for (let s = 0; s < 4; s++) fillShelf(-2.2 - 3 + i - 0.38, -2.2 - 3 + i + 0.38, 0.36 + s * 0.38, -D / 2 + 0.55, 0, 'bottle', 0.1);
    // ---- wall shelving (east wall) ----
    const ws = group(W / 2 - 0.35, 0, -0.5, -Math.PI / 2);
    ws.add(mesh(rbox(5, 2.0, 0.5, 0.02), mat(P.offWhite, 'gloss'), 0, 1.0, 0));
    for (let i = 0; i < 5; i++) ws.add(mesh(rbox(5, 0.03, 0.5, 0.008), mat(P.white, 'gloss'), 0, 0.2 + i * 0.42, 0.02));
    this.root.add(ws);
    this.col.box(W / 2 - 0.35, -0.5, 0.55, 5);
    for (let i = 0; i < 4; i++) {
      const before = items.length;
      fillShelf(-2.4, 2.4, 0.215 + i * 0.42, 0, 0, i % 2 ? 'box' : 'bag', 0.3);
      for (let k = before; k < items.length; k++) {
        const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
        items[k].m.decompose(p, q, sc);
        q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
        items[k].m.compose(new THREE.Vector3(W / 2 - 0.35 + 0.08 - p.z, p.y, -0.5 - p.x), q, sc);
      }
    }
    // ---- checkout counter (west, near the entrance) ----
    const ck = group(-3.8, 0, 2.6, Math.PI / 2);
    ck.add(mesh(rbox(2.6, 1.0, 0.7, 0.04), mat(P.teal, 'gloss'), 0, 0.5, 0));
    ck.add(mesh(rbox(2.7, 0.05, 0.8, 0.02), mat(P.white, 'terrazzo'), 0, 1.02, 0));
    ck.add(mesh(rbox(0.4, 0.25, 0.35, 0.03), mat(P.charcoal, 'gloss'), -0.6, 1.17, 0));
    ck.add(mesh(rbox(0.32, 0.22, 0.03, 0.01), glow(0x9fd0c8, 0.6), -0.6, 1.4, -0.08, { rx: -0.2 }));
    ck.add(mesh(rbox(0.25, 0.1, 0.18, 0.02), mat(P.charcoal, 'matte'), 0.2, 1.1, 0.05));
    // impulse rack (candies)
    ck.add(mesh(rbox(0.6, 0.6, 0.3, 0.02), mat(P.white, 'gloss'), 0.9, 1.35, 0.15));
    this.root.add(ck);
    this.col.box(-3.8, 2.6, 0.75, 2.7);
    fillShelf(-3.9, -3.5, 1.08, 1.7, Math.PI / 2, 'bag', 0.1);
    // cigarette-free back shelf behind the cashier → household goods
    const bs = group(-W / 2 + 0.3, 0, 2.6, Math.PI / 2);
    bs.add(mesh(rbox(2.4, 1.8, 0.4, 0.02), mat(P.offWhite, 'gloss'), 0, 0.9, 0));
    this.root.add(bs);
    this.col.box(-W / 2 + 0.3, 2.6, 0.45, 2.4);
    for (let i = 0; i < 3; i++) fillShelf(-W / 2 + 0.25, -W / 2 + 0.4, 0.3 + i * 0.5, 2.6, 0, 'box', 0.1);
    // baskets stack near the door
    for (let i = 0; i < 3; i++) { const b = group(1.6, i * 0.12, 3.8); b.add(mesh(rbox(0.5, 0.25, 0.35, 0.04), mat(P.orange, 'gloss'), 0, 0.13, 0)); this.root.add(b); }
    this.col.box(1.6, 3.8, 0.55, 0.4);
    // ceiling light panels
    const panelM = F.lampGlow(0xf4fbff);
    // light troffers sit on the (cut-away) ceiling line: only the end ones near the back wall are shown
    for (let x = -4; x <= 4; x += 2.6) this.root.add(mesh(rbox(1.4, 0.04, 0.3, 0.01), panelM, x, 3.16, -4.1, { shadow: false }));
    this.rig.practicals.push({ material: panelM, dayEmissive: 1.3, nightEmissive: 1.8 });
    if (g.rc.preset.practicalLights) for (const [x, z] of [[-2, -1], [2.5, 0.5]]) {
      const l = new THREE.PointLight(0xf4fbff, 0, 10, 1.4); l.position.set(x, 2.9, z); this.three.add(l);
      this.rig.practicals.push({ light: l, dayIntensity: 4, nightIntensity: 6 });
    }
    this.rig.sunScale = 0.4;
    // door mat & glass doors
    this.root.add(mesh(rbox(2.0, 0.015, 1.0, 0.005), mat(P.charcoal, 'fabric'), 0, 0.008, 3.9, { shadow: false }));
    this.root.add(mesh(plane(1.9, 2.3), mat(0xcfe3e8, 'glass', { opacity: 0.3 }), 0, 1.15, D / 2 + 0.02, { shadow: false }));

    // ---- build product instances (one InstancedMesh per geometry) ----
    const byGeo = new Map<THREE.BufferGeometry, typeof items>();
    for (const it of items) { const a = byGeo.get(it.geo) ?? []; a.push(it); byGeo.set(it.geo, a); }
    for (const [geo, list] of byGeo) {
      const im = new THREE.InstancedMesh(geo, pmat, list.length);
      list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
      im.castShadow = false; im.receiveShadow = true;
      im.userData.noMerge = true;
      this.root.add(im);
    }
    void cyl;

    // ---- NPCs ----
    this.addNpc({ id: 'kakNisa', nameKey: 'npc.kakNisa', look: NPC_LOOKS.kakNisa, dialogue: 'kakNisa', radius: 2.3, schedule: { default: { kind: 'stand', at: [-4.7, 2.6], yaw: Math.PI / 2, anim: 'idle', altAnim: 'interact' } } });
    this.addNpc({ id: 'customer1', nameKey: 'npc.customer1', look: NPC_LOOKS.customer1, dialogue: 'customer', schedule: {
      default: { kind: 'patrol', points: [[0.6, 2.0], [0.6, -3.1], [3.0, -3.1], [3.0, 2.0]], wait: [1.5, 4], speed: 0.9 },
    } });
    this.addNpc({ id: 'customer2', nameKey: 'npc.customer2', look: NPC_LOOKS.customer2, dialogue: 'customer', schedule: {
      default: { kind: 'stand', at: [-2.6, -3.3], yaw: Math.PI, anim: 'idle', altAnim: 'interact' },
      night: { kind: 'hidden' },
    } });

    // ---- interactions ----
    this.interact('shelf', 0.6, 0.6, 0.9, () => g.tr('act.shelf'), () => { g.playerChar.playOnce('interact'); return g.monologue('say.shelf'); });
    this.interact('shelf2', 3.0, -1.8, 0.9, () => g.tr('act.shelf'), () => { g.playerChar.playOnce('interact'); return g.monologue('say.shelf'); });
    this.interact('drinks', -4.2, -3.5, 1.1, () => g.tr('act.drinks'), () => { g.playerChar.playOnce('interact'); g.sfx('door'); return g.monologue('say.drinks'); });
    this.portal('exit', 0, 4.0, 'act.exitStore', 'street', 'store', 'chime');

    this.spawns = { fromStreet: { x: 0, z: 3.6, yaw: Math.PI }, start: { x: 0, z: 3.0, yaw: Math.PI } };
  }
}
