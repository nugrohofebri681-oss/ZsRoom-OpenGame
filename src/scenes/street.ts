import * as THREE from 'three';
import { GameScene } from './base';
import { house, fenceLine, pillar, slidingGate, signBoard, hipRoof, windowGlowMat, facadeWindow, doorLeaf } from '../assets/architecture';
import * as E from '../assets/environment';
import * as F from '../assets/furniture';
import { group, mesh, rbox, plane, cyl, blob, slab, box as _b } from '../rendering/geo';
import { mat, glow } from '../rendering/materials';
import { P } from '../rendering/palette';
import { NPC_LOOKS } from '../characters/presets';
import type { Framing } from '../gameplay/camera';
void _b;

// Batuphat neighbourhood — Jalan Mesjid. Road runs along X (z∈[-3,3]).
// North: Zila's house (x≈-8), neighbours, the meunasah landmark.
// South: TokoKita 24 convenience store (x≈-8) and Warkop Kupi Seulanga (x≈10).

const ROAD_HALF = 3;

export class StreetScene extends GameScene {
  readonly id = 'street';
  readonly locKey = 'loc.street';
  interior = false;
  ambience = 'outdoor' as const;
  surface = 'outdoor';
  framing: Framing = { distance: 14, minDist: 7, maxDist: 20, pitch: 0.7, yaw: 0, fov: 42, lookHeight: 1.0 };
  private occluders: { obj: THREE.Object3D; mats: THREE.MeshStandardMaterial[]; center: THREE.Vector3; r: number; a: number }[] = [];
  private southSide = false;

  protected build() {
    const g = this.game;
    const dens = g.rc.preset.density;
    this.col.bounds = { minX: -38, maxX: 38, minZ: -19, maxZ: 17 };
    const winGlow = windowGlowMat();
    this.rig.practicals.push({ material: winGlow, dayEmissive: 0.0, nightEmissive: 1.4 });
    this.rig.setFogRange(40, 120);

    // ---------------- ground ----------------
    const ground = mesh(plane(160, 120), mat(P.grass, 'grass', { repeat: 40 }), 0, -0.02, 0, { rx: -Math.PI / 2, shadow: false });
    this.root.add(ground);
    this.root.add(mesh(slab(84, 0.05, ROAD_HALF * 2, 4), mat(P.asphalt, 'asphalt'), 0, 0.0, 0, { shadow: false }));
    // road markings
    const lineM = mat(P.offWhite, 'matte', { roughness: 0.6 });
    for (let x = -40; x < 40; x += 4) this.root.add(mesh(plane(2, 0.14), lineM, x + 1, 0.03, 0, { rx: -Math.PI / 2, shadow: false }));
    for (const z of [-ROAD_HALF + 0.25, ROAD_HALF - 0.25]) this.root.add(mesh(plane(84, 0.1), lineM, 0, 0.03, z, { rx: -Math.PI / 2, shadow: false }));
    // gutters + sidewalks both sides (raised paving, black-white kerb)
    for (const sz of [-1, 1]) {
      const gz = sz * (ROAD_HALF + 0.3);
      const gt = E.gutterSlab(84); gt.position.set(0, 0, gz); this.root.add(gt);
      this.root.add(mesh(slab(84, 0.12, 1.4, 2), mat(P.paving, 'paving'), 0, 0.06, sz * (ROAD_HALF + 1.3), { shadow: false }));
      for (let x = -42; x < 42; x += 1) this.root.add(mesh(rbox(1, 0.16, 0.12, 0.02, 1), mat(x % 2 === 0 ? P.white : P.charcoal, 'matte'), x + 0.5, 0.08, sz * (ROAD_HALF + 0.62)));
    }

    // ---------------- Zila's house lot (north, x∈[-15,-1]) ----------------
    const hx = -8, hz = -12.5;
    const yardM = mat(P.paving, 'paving');
    this.root.add(mesh(slab(5.2, 0.06, 7.4, 2), yardM, -5.6, 0.03, -8.6, { shadow: false })); // carport/driveway
    const home = house({ w: 8, d: 7, wall: 0xf3e4cc, accent: P.sage, roof: P.roofClay, door: P.teak, doorX: 1.4, windows: [-2.2], nightGlow: winGlow, sideWindows: true, plinth: 0.3 });
    home.position.set(hx, 0, hz); this.root.add(home);
    this.registerOccluder(home.userData.roof as THREE.Object3D, new THREE.Vector3(hx, 4, hz + 1), 6);
    this.col.box(hx, hz, 8.3, 7.3);
    this.col.box(hx + 1.4, hz + 4.4, 5.0, 1.75); // porch slab
    // fence + gate + pillars
    const fz = -5.4;
    for (const [x0, x1] of [[-15, -7.8], [-3.4, -1]] as const) {
      const f = fenceLine(x1 - x0); f.position.set((x0 + x1) / 2, 0, fz); this.root.add(f);
      this.col.box((x0 + x1) / 2, fz, x1 - x0, 0.3);
      const bg = E.bougainvillea(Math.min(4, x1 - x0) * 0.9, Math.round(x0)); bg.position.set((x0 + x1) / 2, 0.55, fz - 0.15); this.root.add(bg);
    }
    for (const x of [-7.8, -3.4]) { const p = pillar(1.55, 0xf3e4cc); p.position.set(x, 0, fz); this.root.add(p); this.col.box(x, fz, 0.4, 0.4); }
    const gate = slidingGate(4.2); gate.position.set(-9.9, 0, fz - 0.25); this.root.add(gate);
    // side walls of the lot
    for (const x of [-15, -1]) { const f = fenceLine(7.4, P.charcoal, 0xf3e4cc); f.position.set(x, 0, -9.1); f.rotation.y = Math.PI / 2; this.root.add(f); this.col.box(x, -9.1, 0.3, 7.4); }
    // garden
    const mango = E.tropicalTree(3, 1.05); mango.position.set(-13.2, 0, -7.4); this.root.add(mango); this.col.circle(-13.2, -7.4, 0.35);
    this.registerOccluder(mango, new THREE.Vector3(-13.2, 4, -7.4), 2.6);
    for (const [x, z, c] of [[-11, -7.0, P.flowerRed], [-10.0, -6.4, P.flowerPink], [-12.2, -9.3, P.flowerYellow], [-2.2, -7.0, P.flowerWhite]] as const) {
      const fp = E.flowerPot(c); fp.position.set(x, 0, z); this.root.add(fp); this.col.circle(x, z, 0.2);
    }
    const bushL = E.bush(5, 1.1, P.flowerPink); bushL.position.set(-11.7, 0, -6.2); this.root.add(bushL); this.col.circle(-11.7, -6.2, 0.6);
    const scoot = E.scooter(P.maroon); scoot.position.set(-2.4, 0, -8.3); scoot.rotation.y = 0.2; this.root.add(scoot); this.col.box(-2.4, -8.3, 0.6, 1.8, 0.2);
    const tank = E.waterTankStand(); tank.position.set(-13.5, 0, -15.6); this.root.add(tank);
    const homeBench = E.bench(1.4, P.teak); homeBench.position.set(-11.3, 0, -8.4); this.root.add(homeBench); this.col.box(-11.3, -8.4, 1.4, 0.5);
    const cs = F.potPlant('fern', 1.2); cs.position.set(-9.9, 0, -6.9); this.root.add(cs); this.col.circle(-9.9, -6.9, 0.3);

    // ---------------- neighbours (north) ----------------
    const n1 = house({ w: 7, d: 6.5, wall: 0xdfe8e4, accent: P.dustyBlue, roof: P.roofDark, windows: [-1.8, 1.8], nightGlow: winGlow, plinth: 0.3 });
    n1.position.set(-24, 0, -12.5); this.root.add(n1); this.col.box(-24, -12.5, 7.3, 6.8); this.col.box(-24, -8.5, 4.4, 1.9);
    this.registerOccluder(n1.userData.roof, new THREE.Vector3(-24, 4, -11.5), 5.5);
    const fn1 = fenceLine(10, P.charcoal, 0xdfe8e4); fn1.position.set(-24, 0, fz); this.root.add(fn1); this.col.box(-24, fz, 10, 0.3);
    const n2 = house({ w: 7.5, d: 6.5, wall: 0xf2dcc8, accent: P.terracotta, roof: P.roofClay, windows: [-2, 2], nightGlow: winGlow, plinth: 0.3 });
    n2.position.set(8, 0, -12.5); this.root.add(n2); this.col.box(8, -12.5, 7.8, 6.8); this.col.box(8, -8.5, 4.6, 1.9);
    this.registerOccluder(n2.userData.roof, new THREE.Vector3(8, 4, -11.5), 5.5);
    for (const [x0, x1] of [[1.5, 6.5], [9.5, 14.5]] as const) { const f = fenceLine(x1 - x0, P.charcoal, 0xf2dcc8); f.position.set((x0 + x1) / 2, 0, fz); this.root.add(f); this.col.box((x0 + x1) / 2, fz, x1 - x0, 0.3); }
    const bros = E.bush(9, 1.2, 0xf2c94c); bros.position.set(5.0, 0, -6.6); this.root.add(bros); this.col.circle(5.0, -6.6, 0.6);
    // meunasah (neighbourhood prayer hall) — the street's landmark
    this.buildMeunasah(23, -12);
    // neighbour west-south
    const n3 = house({ w: 7, d: 6, wall: 0xe9e1cf, accent: P.sageDeep, roof: P.roofClay, windows: [-1.7, 1.7], nightGlow: winGlow, plinth: 0.3 });
    n3.position.set(-26, 0, 12); n3.rotation.y = Math.PI; this.root.add(n3); this.col.box(-26, 12, 7.3, 6.3); this.col.box(-26, 8.2, 4.4, 1.9);
    this.registerOccluder(n3.userData.roof, new THREE.Vector3(-26, 4, 11), 5.5);

    // ---------------- TokoKita 24 (south, x≈-8) ----------------
    this.buildStore(-8, 13.5);
    // ---------------- Warkop Kupi Seulanga (south, x≈10) ----------------
    this.buildWarkop(10, 12.5);
    // ---------------- shophouse (laundry), south-east ----------------
    this.buildRuko(26, 12.5);

    // ---------------- street furniture ----------------
    const poles: THREE.Vector3[] = [];
    for (let x = -36; x <= 36; x += 12) {
      const up = E.utilityPole(); up.position.set(x, 0, -ROAD_HALF - 1.9); this.root.add(up); this.col.circle(x, -ROAD_HALF - 1.9, 0.18);
      poles.push(new THREE.Vector3(x, 0, -ROAD_HALF - 1.9));
    }
    for (let i = 0; i < poles.length - 1; i++) for (const dx of [-0.6, 0, 0.6]) {
      this.root.add(E.cable(poles[i].clone().add(new THREE.Vector3(dx, 7.12, 0)), poles[i + 1].clone().add(new THREE.Vector3(dx, 7.12, 0)), 0.55));
    }
    const lamps: THREE.Vector3[] = [];
    for (let x = -30; x <= 30; x += 15) {
      const sl = E.streetLight(); sl.position.set(x + 2, 0, ROAD_HALF + 1.9); sl.rotation.y = Math.PI; this.root.add(sl); this.col.circle(x + 2, ROAD_HALF + 1.9, 0.18);
      this.rig.practicals.push({ material: sl.userData.glow, dayEmissive: 0, nightEmissive: 2.2 });
      lamps.push(new THREE.Vector3(x + 2, 5.2, ROAD_HALF + 0.55));
    }
    if (g.rc.preset.practicalLights) {
      // A few real lights (only the most visible ones) — cheap on mobile.
      for (const p of [lamps[1], lamps[2], lamps[3]]) {
        if (!p) continue;
        const l = new THREE.PointLight(0xffc98a, 0, 18, 1.1); l.position.copy(p); this.three.add(l);
        this.rig.practicals.push({ light: l, dayIntensity: 0, nightIntensity: 55 });
      }
    }
    // benches, bins, parked scooters
    const bn = E.bench(1.6); bn.position.set(1.5, 0, 5.7); bn.rotation.y = Math.PI; this.root.add(bn); this.col.box(1.5, 5.7, 1.6, 0.5);
    for (const [x, z] of [[-1.2, 5.5], [16.5, 5.5], [-16.5, -5.6]]) { const b = E.trashBin(); b.position.set(x, 0, z); this.root.add(b); this.col.circle(x, z, 0.25); }
    const s2 = E.scooter(P.dustyBlue); s2.position.set(-4.2, 0, 7.2); s2.rotation.y = Math.PI / 2 + 0.15; this.root.add(s2); this.col.box(-4.2, 7.2, 1.8, 0.6, -0.15);
    const s3 = E.scooter(P.cream); s3.position.set(-3.0, 0, 7.4); s3.rotation.y = Math.PI / 2 - 0.1; this.root.add(s3); this.col.box(-3.0, 7.4, 1.8, 0.6, 0.1);
    const s4 = E.scooter(P.mustard); s4.position.set(5.4, 0, 6.8); s4.rotation.y = -Math.PI / 2; this.root.add(s4); this.col.box(5.4, 6.8, 1.8, 0.6);

    // ---------------- vegetation ----------------
    const R = mulberry(7);
    const trees: [number, number, 'tree' | 'palm' | 'banana'][] = [
      [-18, -7, 'palm'], [-31, -7.5, 'tree'], [3, -7.5, 'palm'], [15.5, -7, 'tree'], [31, -7.2, 'palm'], [-35, 7.5, 'tree'],
      [-19, 7.6, 'palm'], [1.5, 8.6, 'banana'], [18.6, 7.4, 'palm'], [33, 7.5, 'tree'], [-20.5, -16, 'tree'], [17, -16.5, 'banana'], [-1, -15.8, 'tree'],
    ];
    for (const [x, z, k] of trees) {
      if (R() > dens + 0.25) continue;
      const t = k === 'palm' ? E.palm(Math.round(x * 7), 1) : k === 'banana' ? E.banana(Math.round(x)) : E.tropicalTree(Math.round(x * 3 + z), 1);
      t.position.set(x, 0, z); this.root.add(t);
      this.col.circle(x, z, (t.userData.radius as number) ?? 0.3);
      if (k === 'tree') this.registerOccluder(t, new THREE.Vector3(x, 4, z), 2.5);
    }
    // distant tree line to close the world
    for (let i = 0; i < 26 * dens; i++) {
      const side = i % 2 ? 1 : -1;
      const x = -44 + (i / (26 * dens)) * 88;
      const t = E.tropicalTree(i + 40, 1.3 + R() * 0.4); t.position.set(x + R() * 2, 0, side * (21 + R() * 5)); this.root.add(t);
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
      const t = i % 2 ? E.palm(i + 9, 1.2) : E.tropicalTree(i + 70, 1.3);
      t.position.set(sx * (41 + R() * 3), 0, -16 + i * 8); this.root.add(t);
    }
    // road-end notes: the rest of Lhokseumawe arrives in later chapters
    for (const sx of [-1, 1]) {
      const sg = signBoard(sx < 0 ? '← Batuphat Barat' : 'Kota Lhokseumawe 4 km →', sx < 0 ? 'Bab berikutnya' : 'Kampus · Pantai · Kota', 2.6, 0.9, P.teal, P.white, P.mustard);
      sg.position.set(sx * 36.2, 2.2, -ROAD_HALF - 1.6); sg.rotation.y = -sx * 0.5; this.root.add(sg);
      const post = mesh(cyl(0.05, 0.05, 2.2, 8), mat(P.greyWarm, 'metal'), sx * 36.2, 1.1, -ROAD_HALF - 1.6); this.root.add(post);
      for (let k = 0; k < 3; k++) { const bar = group(sx * 37.4, 0, -2 + k * 2); bar.add(mesh(rbox(0.3, 0.9, 1.6, 0.05), mat(k % 2 ? P.white : P.flowerRed, 'gloss'), 0, 0.45, 0)); this.root.add(bar); }
      this.interact(`sign${sx}`, sx * 35.5, -ROAD_HALF - 0.9, 1.6, () => g.tr('act.sign'), () => g.monologue('say.sign'));
    }
    // grass tufts (instanced)
    const tufts = E.grassTufts(Math.round(900 * dens), { x0: -40, x1: 40, z0: -19, z1: 19 }, 3, (x, z) => Math.abs(z) < 5.2 || (x > -15 && x < -1 && z > -16 && z < -5.2) || (z > 5 && ((x > -16 && x < 0) || (x > 3 && x < 17) || (x > 21 && x < 31))) || (x > -28 && x < -20 && z < -5 && z > -16) || (x > 4 && x < 12 && z < -5 && z > -16) || (x > 18 && x < 28 && z < -5 && z > -17) || (x > -30 && x < -22 && z > 5 && z < 16));
    this.root.add(tufts);

    // ---------------- NPCs & animals ----------------
    this.addNpc({ id: 'pakRT', nameKey: 'npc.pakRT', look: NPC_LOOKS.pakRT, dialogue: 'pakRT', schedule: {
      default: { kind: 'patrol', points: [[-30, -4.4], [30, -4.4]], loop: false, wait: [2, 5], speed: 1.1 },
      night: { kind: 'stand', at: [21, -6.5], yaw: 0 },
    } });
    this.addNpc({ id: 'bukRos', nameKey: 'npc.bukRos', look: NPC_LOOKS.bukRos, dialogue: 'bukRos', schedule: {
      default: { kind: 'stand', at: [6.2, -7.0], yaw: Math.PI * 0.1, anim: 'idle', altAnim: 'interact' },
      night: { kind: 'hidden' },
    } });
    this.addNpc({ id: 'student1', nameKey: 'npc.student1', look: NPC_LOOKS.student1, dialogue: 'student1', schedule: {
      default: { kind: 'patrol', points: [[-34, 4.4], [34, 4.4]], loop: false, wait: [1, 3], speed: 1.2 }, night: { kind: 'hidden' },
    } });
    this.addNpc({ id: 'student2', nameKey: 'npc.student2', look: NPC_LOOKS.student2, dialogue: 'student2', schedule: {
      default: { kind: 'stand', at: [7.6, 6.2], yaw: Math.PI * 0.85, anim: 'phone' },
      night: { kind: 'patrol', points: [[7.6, 6.0], [-6, 6.0]], loop: false, wait: [3, 6] },
    } });
    this.addNpc({ id: 'elder', nameKey: 'npc.elder', look: NPC_LOOKS.elder, dialogue: 'elder', schedule: {
      default: { kind: 'sit', at: [12.92, 8.15], yaw: -Math.PI / 2, anim: 'sitDesk' },
    } });
    this.addCat('belang', 2.5, 6.0, { x0: -2, x1: 8, z0: 5.4, z1: 8.5 }, { fur: 0x9b958c, accent: P.white, stripes: true }, 'act.catStreet', 'say.catStreet');

    // ---------------- interactions ----------------
    this.portal('homeDoor', hx + 1.4, hz + 6.3, 'act.goHome', 'house', 'fromStreet', 'door', 1.3);
    this.portal('storeDoor', -8, 9.0, 'act.enterStore', 'store', 'fromStreet', 'chime', 1.3);
    this.portal('warkopDoor', 10, 8.4, 'act.enterWarkop', 'warkop', 'fromStreet', 'door', 1.4);
    this.interact('scooter', -2.4, -7.1, 1.0, () => g.tr('act.scooter'), () => g.monologue('say.scooter'));
    this.seat('bench', 1.5, 4.9, 1.0, 'act.bench', { pos: new THREE.Vector3(1.5, 0, 5.62), yaw: Math.PI, anim: 'sit', exit: new THREE.Vector3(1.5, 0, 4.8) });
    this.seat('homeBench', -11.3, -7.7, 0.9, 'act.bench', { pos: new THREE.Vector3(-11.3, 0, -8.35), yaw: 0, anim: 'sit', exit: new THREE.Vector3(-11.3, 0, -7.6) });
    this.interact('menuBoard', 13.5, 7.3, 1.0, () => g.tr('act.menu'), () => g.monologue('say.menu'));

    this.spawns = {
      home: { x: hx + 1.4, z: hz + 5.9, yaw: 0 },
      store: { x: -8, z: 8.4, yaw: Math.PI },
      warkop: { x: 10, z: 7.6, yaw: Math.PI },
      start: { x: 0, z: 0, yaw: 0 },
    };

    // context-sensitive framing: look south when the player is on the shop side
    this.onUpdate((dt) => {
      const pz = g.player.pos.z;
      const south = this.southSide ? pz > 3.2 : pz > 4.4;
      if (south !== this.southSide) { this.southSide = south; g.camera.setYaw(south ? Math.PI : 0); }
      this.updateOccluders(dt);
    });
  }

  // ---- occlusion fading for roofs and canopies between camera and player ----
  private registerOccluder(obj: THREE.Object3D, center: THREE.Vector3, r: number) {
    obj.userData.dynamic = true;
    const mats: THREE.MeshStandardMaterial[] = [];
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m.material as THREE.Material).transparent) {
        const c = (m.material as THREE.MeshStandardMaterial).clone();
        c.transparent = true; c.opacity = 1;
        m.material = c; mats.push(c);
      }
    });
    this.occluders.push({ obj, mats, center, r, a: 1 });
  }
  private updateOccluders(dt: number) {
    const cam = this.game.camera.cam.position, p = this.game.player.pos.clone().setY(1);
    const seg = new THREE.Vector3().subVectors(cam, p);
    const len = seg.length(); seg.normalize();
    const camObj = this.game.camera.cam;
    const ndc = new THREE.Vector3();
    for (const o of this.occluders) {
      const v = new THREE.Vector3().subVectors(o.center, p);
      const tt = THREE.MathUtils.clamp(v.dot(seg), 0, len);
      const d = v.sub(seg.clone().multiplyScalar(tt)).length();
      // also fade tall things looming in the lower foreground (between camera and player depth)
      ndc.copy(o.center).project(camObj);
      const foreground = ndc.z < 1 && ndc.y < -0.25 && Math.abs(ndc.x) < 1.3 && o.center.distanceTo(cam) < len;
      const target = d < o.r || foreground ? 0.22 : 1;
      o.a += (target - o.a) * (1 - Math.exp(-dt * 6));
      for (const m of o.mats) { m.opacity = o.a; m.depthWrite = o.a > 0.95; }
    }
  }

  private buildMeunasah(x: number, z: number) {
    const gp = group(x, 0, z);
    gp.add(mesh(rbox(9, 0.5, 8, 0.04), mat(P.white, 'tile', { repeat: 4 }), 0, 0.25, 0));
    for (let i = 0; i < 5; i++) for (const sz of [-1, 1]) gp.add(mesh(cyl(0.14, 0.16, 3.2, 12), mat(P.white, 'plaster'), -3.6 + i * 1.8, 2.1, sz * 3.4));
    gp.add(mesh(rbox(8.2, 2.6, 6, 0.04), mat(0xf4efe6, 'plaster', { repeat: 3 }), 0, 1.8, -0.4));
    for (let i = 0; i < 4; i++) gp.add(facadeWindow(0.9, 1.4).translateX(-3 + i * 2).translateY(0.9).translateZ(2.61));
    // tiered roof (Acehnese meunasah style: stacked hip roofs)
    const r1 = hipRoof(10, 9, 1.6, P.teal); r1.position.y = 3.7; gp.add(r1);
    const r2 = hipRoof(5, 4.5, 1.4, P.teal); r2.position.y = 5.0; gp.add(r2);
    gp.add(mesh(rbox(5.2, 0.9, 4.7, 0.03), mat(P.white, 'plaster'), 0, 4.7, 0));
    gp.add(mesh(cyl(0.05, 0.05, 1.1, 8), mat(P.mustard, 'metal'), 0, 6.9, 0));
    gp.add(mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(P.mustard, 'metal'), 0, 7.45, 0));
    const door = doorLeaf(1.1, 2.1, P.teak, true); door.position.set(0, 0.5, 2.62); gp.add(door);
    this.root.add(gp);
    this.registerOccluder(r1, new THREE.Vector3(x, 5, z), 6);
    this.registerOccluder(r2, new THREE.Vector3(x, 6, z), 4);
    this.col.box(x, z, 9.1, 8.1);
    const bd = E.bush(31, 1.2, P.flowerWhite); bd.position.set(x - 5.6, 0, z + 4.4); this.root.add(bd); this.col.circle(x - 5.6, z + 4.4, 0.6);
    const bd2 = E.bush(32, 1.2, P.flowerWhite); bd2.position.set(x + 5.6, 0, z + 4.4); this.root.add(bd2); this.col.circle(x + 5.6, z + 4.4, 0.6);
    const sg = signBoard('Meunasah Al-Ikhlas', 'Batuphat', 2.6, 0.8, P.white, P.teal); sg.position.set(x, 1.0, z + 5.2); this.root.add(sg);
    this.col.box(x, z + 5.2, 2.7, 0.3);
  }

  private buildStore(x: number, z: number) {
    const w = 12, d = 7.5, H = 4.2;
    const gp = group(x, 0, z, Math.PI); // front faces -Z (toward the road)
    // parking apron
    this.root.add(mesh(slab(16, 0.08, 6.2, 2.4), mat(P.concrete, 'paving'), x, 0.04, 7.8, { shadow: false }));
    for (let i = 0; i < 5; i++) this.root.add(mesh(plane(0.1, 2.8), mat(P.white, 'matte'), x - 6 + i * 2.6, 0.09, 8.2, { rx: -Math.PI / 2, shadow: false }));
    gp.add(mesh(rbox(w, 0.25, d, 0.03), mat(P.concrete, 'tile'), 0, 0.125, 0));
    gp.add(mesh(rbox(w, H, d, 0.05, 2), mat(0xf4f1ea, 'plaster', { repeat: 3 }), 0, H / 2 + 0.2, -0.2));
    // glass storefront
    const glass = mat(0x9fc3cf, 'glass', { opacity: 0.5 });
    gp.add(mesh(plane(w - 1.2, 2.5), glow(0xfff6e0, 0.6), 0, 1.6, d / 2 - 0.15));
    gp.add(mesh(plane(w - 1.2, 2.5), glass, 0, 1.6, d / 2 - 0.1, { shadow: false }));
    for (let i = 0; i <= 6; i++) gp.add(mesh(rbox(0.08, 2.6, 0.12, 0.02), mat(P.metalDark, 'metal'), -(w - 1.2) / 2 + i * ((w - 1.2) / 6), 1.6, d / 2 - 0.05));
    // shelves silhouettes visible through glass
    for (let i = 0; i < 4; i++) gp.add(mesh(rbox(0.8, 1.6, 3, 0.03), mat([P.flowerRed, P.mustard, P.tealLight, P.orange][i], 'matte'), -3.6 + i * 2.4, 1.0, 1.2));
    // fascia: teal band + orange stripe + sign
    gp.add(mesh(rbox(w + 0.4, 1.1, 0.4, 0.04), mat(P.teal, 'gloss', { roughness: 0.4 }), 0, H - 0.2, d / 2 + 0.1));
    gp.add(mesh(rbox(w + 0.42, 0.18, 0.42, 0.02), mat(P.orange, 'gloss'), 0, H - 0.82, d / 2 + 0.1));
    const sign = signBoard('TokoKita 24', 'Serba ada · 24 jam', 4.2, 0.9, P.teal, P.white, P.orange);
    sign.position.set(0, H - 0.2, d / 2 + 0.33); gp.add(sign);
    this.rig.practicals.push({ material: sign.userData.signMat, dayEmissive: 0.25, nightEmissive: 1.2 });
    gp.add(mesh(rbox(w + 1, 0.12, 1.6, 0.02), mat(P.white, 'matte'), 0, 2.95, d / 2 + 0.7));
    // ATM-like kiosk and freezer outside
    gp.add(mesh(rbox(0.8, 1.9, 0.7, 0.06), mat(P.dustyBlue, 'gloss'), w / 2 - 0.9, 1.15, d / 2 + 0.45));
    gp.add(mesh(rbox(1.3, 0.9, 0.7, 0.06), mat(P.white, 'gloss'), -w / 2 + 1.2, 0.65, d / 2 + 0.45));
    gp.add(mesh(rbox(1.2, 0.04, 0.6, 0.01), glass, -w / 2 + 1.2, 1.11, d / 2 + 0.45, { shadow: false }));
    // automatic double doors
    gp.add(mesh(rbox(1.9, 2.4, 0.08, 0.02), mat(P.metalDark, 'metal'), 0, 1.45, d / 2 + 0.0));
    gp.add(mesh(plane(1.7, 2.2), mat(0xcfe3e8, 'glass', { opacity: 0.4 }), 0, 1.45, d / 2 + 0.05, { shadow: false }));
    const roofSlab = mesh(rbox(w + 0.3, 0.3, d + 0.3, 0.04), mat(P.greyWarm, 'matte'), 0, H + 0.35, -0.2);
    gp.add(roofSlab);
    this.root.add(gp);
    this.col.box(x, z, w + 0.2, d + 0.2);
    for (const sx of [-1, 1]) this.col.box(x + sx * (w / 2 - 1.0), z - d / 2 - 0.45, 1.4, 0.8);
    const tc = E.trashBin(P.teal); tc.position.set(x + 3.2, 0, z - d / 2 - 0.5); this.root.add(tc); this.col.circle(x + 3.2, z - d / 2 - 0.5, 0.25);
  }

  private buildWarkop(x: number, z: number) {
    const w = 10, d = 6.5, H = 3.4;
    const gp = group(x, 0, z, Math.PI);
    gp.add(mesh(slab(w + 2, 0.05, d + 3, 1.2), mat(P.terracotta, 'tile'), 0, 0.025, 1.0, { shadow: false }));
    // back & side walls, open front
    const wm = mat(0xe8d6b8, 'plaster', { repeat: 3 });
    gp.add(mesh(rbox(w, H, 0.25, 0.03), wm, 0, H / 2, -d / 2));
    for (const sx of [-1, 1]) gp.add(mesh(rbox(0.25, H, d, 0.03), wm, sx * w / 2, H / 2, 0));
    for (const sx of [-1, 1]) gp.add(mesh(rbox(3.4, 0.9, 0.2, 0.02), mat(P.teakDark, 'wood'), sx * 3.3, 0.45, d / 2 - 0.1));
    for (const sx of [-1, 1]) gp.add(mesh(rbox(0.3, H, 0.3, 0.03), mat(P.teak, 'wood'), sx * 3.2, H / 2, d / 2));
    // corrugated awning roof sloping toward the street
    const aw = mesh(rbox(w + 2.2, 0.08, d + 3.2, 0.02), mat(P.roofDark, 'roof', { repeat: 4 }), 0, H + 0.35, 1.2, { rx: -0.1 });
    gp.add(aw);
    for (const sx of [-1, 0, 1]) gp.add(mesh(cyl(0.07, 0.07, H - 0.3, 8), mat(P.teak, 'wood'), sx * 5.4, (H - 0.3) / 2, d / 2 + 2.6));
    // interior hints (counter + warm light)
    gp.add(mesh(rbox(4, 1.0, 0.7, 0.03), mat(P.teak, 'wood'), 1.5, 0.6, -d / 2 + 0.8));
    gp.add(mesh(plane(w - 0.4, H - 0.4), glow(0xffe2b8, 0.15), 0, H / 2, -d / 2 + 0.13));
    // sign
    const sign = signBoard('Kupi Seulanga', 'Warung Kopi · Sejak 1998', 3.8, 1.0, P.maroon, P.cream, P.mustard);
    sign.position.set(0, H + 0.2, d / 2 + 2.5); sign.rotation.x = -0.1; gp.add(sign);
    this.rig.practicals.push({ material: sign.userData.signMat, dayEmissive: 0.2, nightEmissive: 1.0 });
    // string lights under the awning
    const bulb = F.lampGlow(0xffcf8a);
    for (let i = 0; i < 16; i++) gp.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), bulb, -5 + i * 0.66, H - 0.1 - Math.sin((i % 8) / 7 * Math.PI) * 0.2, d / 2 + 2.3, { shadow: false }));
    this.rig.practicals.push({ material: bulb, dayEmissive: 0.3, nightEmissive: 2.4 });
    this.root.add(gp);
    this.registerOccluder(aw, new THREE.Vector3(x, 3.5, z - 1.5), 7.5);
    this.col.box(x, z + d / 2, w + 0.3, 0.4);
    for (const sx of [-1, 1]) this.col.box(x + sx * w / 2, z, 0.4, d);
    this.col.box(x + 1.5 * -1, z + d / 2 - 0.8, 4, 0.8);
    for (const sx of [-1, 0, 1]) this.col.circle(x - sx * 5.4, z - d / 2 - 2.6, 0.15);
    // outdoor tables with plastic stools
    const tables: [number, number][] = [[x - 2.2, z - d / 2 - 1.1], [x + 2.2, z - d / 2 - 1.1]];
    for (const [tx, tz] of tables) {
      const tb = group(tx, 0.03, tz);
      tb.add(mesh(rbox(1.0, 0.04, 0.7, 0.015), mat(P.white, 'gloss'), 0, 0.72, 0));
      tb.add(mesh(cyl(0.04, 0.04, 0.7, 8), mat(P.metal, 'metal'), 0, 0.36, 0));
      tb.add(mesh(cyl(0.3, 0.3, 0.03, 16), mat(P.metal, 'metal'), 0, 0.02, 0));
      for (const [sx, sz] of [[-0.7, 0], [0.7, 0], [0, 0.6]]) { const st = F.plasticStool([P.terracotta, P.teal, P.mustard][Math.abs(sx * 10 + sz * 3) % 3 | 0]); st.position.set(sx, 0, sz); tb.add(st); }
      const cup = F.glassCup(0xc7956b); cup.position.set(0.2, 0.74, 0.1); tb.add(cup);
      this.root.add(tb);
      this.col.box(tx, tz, 1.0, 0.7);
    }
    // menu board on a stand
    const mb = signBoard('MENU', 'Sanger · Kopi · Timphan', 1.0, 1.2, P.charcoal, P.cream);
    mb.position.set(x + 3.6, 1.0, z - d / 2 - 2.2); mb.rotation.y = Math.PI - 0.3; this.root.add(mb);
    this.col.box(x + 3.6, z - d / 2 - 2.2, 1.0, 0.3);
  }

  private buildRuko(x: number, z: number) {
    const w = 8, d = 7, H = 6.5;
    const gp = group(x, 0, z, Math.PI);
    gp.add(mesh(rbox(w, H, d, 0.05, 2), mat(0xe7e3d8, 'plaster', { repeat: 3 }), 0, H / 2, 0));
    gp.add(mesh(rbox(w + 0.2, 0.25, d + 0.2, 0.03), mat(P.white, 'matte'), 0, H + 0.12, 0));
    // rolling shutters
    for (const sx of [-1, 1]) {
      const sh = Tex.shutter();
      gp.add(mesh(plane(3.3, 2.8), sh, sx * 1.9, 1.5, d / 2 + 0.02));
    }
    gp.add(mesh(rbox(w + 0.4, 0.12, 1.4, 0.02), mat(P.dustyBlue, 'matte'), 0, 3.15, d / 2 + 0.6));
    for (let i = 0; i < 3; i++) gp.add(facadeWindow(1.4, 1.4, undefined).translateX(-2.5 + i * 2.5).translateY(3.9).translateZ(d / 2));
    const sign = signBoard('Laundry Bunda', 'Cuci · Setrika · Kilat', 3.2, 0.8, P.dustyBlue, P.white);
    sign.position.set(0, 2.85, d / 2 + 1.3); gp.add(sign);
    this.root.add(gp);
    this.col.box(x, z, w + 0.2, d + 0.2);
    const p = F.potPlant('snake', 1.3, P.dustyBlue); p.position.set(x - 3.6, 0, z - d / 2 - 0.4); this.root.add(p); this.col.circle(x - 3.6, z - d / 2 - 0.4, 0.25);
    void blob;
  }
}

function mulberry(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

// local texture helper for shutters (kept here to avoid widening the shared lib)
const Tex = {
  shutter() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d')!;
    for (let y = 0; y < 128; y += 8) { ctx.fillStyle = y % 16 ? '#a9a59d' : '#bcb8b0'; ctx.fillRect(0, y, 128, 8); ctx.fillStyle = '#8f8b84'; ctx.fillRect(0, y + 7, 128, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.3 });
  },
};
