import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CollisionWorld } from '../gameplay/collision';
import type { Framing } from '../gameplay/camera';
import type { Seat } from '../gameplay/player';
import { LightRig } from '../world/lighting';
import { batchStatic } from '../rendering/geo';
import { updateCutaway, type CutawayWall } from '../assets/architecture';
import { Npc, type NpcDef } from '../npc/npc';
import { Cat } from '../npc/cat';
import type { AmbienceKind } from '../audio/audio';
import type { Game } from '../core/game';
import { setFoliageDetail } from '../assets/environment';
import { periodOf, type Period } from '../world/time';

// Scene framework. Each location subclasses GameScene and implements build().
// Interiors are separate scenes loaded on demand (and fully released on exit).

export interface Interactable {
  id: string;
  pos: THREE.Vector3;
  radius: number;
  label: () => string;
  action: () => void | Promise<void>;
  enabled?: () => boolean;
  /** larger = preferred when several are in range */
  priority?: number;
}

export interface Spawn { x: number; z: number; yaw: number }

export abstract class GameScene {
  abstract readonly id: string;
  abstract readonly locKey: string;
  readonly three = new THREE.Scene();
  readonly col = new CollisionWorld();
  readonly root = new THREE.Group();
  interactables: Interactable[] = [];
  spawns: Record<string, Spawn> = {};
  npcs: Npc[] = [];
  cats: Cat[] = [];
  cutaway: CutawayWall[] = [];
  rig!: LightRig;
  abstract framing: Framing;
  ambience: AmbienceKind = 'indoor';
  surface = 'floor';
  interior = true;
  roomCenter = new THREE.Vector3();
  private period: Period | null = null;
  protected updaters: ((dt: number, t: number) => void)[] = [];
  private time = 0;

  constructor(protected game: Game) {}

  /** Optional pose for the main-menu backdrop. */
  menuPose?(): void;

  protected abstract build(): void;

  init() {
    const pr = this.game.rc.preset;
    setFoliageDetail(pr.density < 0.7 ? 1 : 2);
    this.rig = new LightRig(this.three, pr.shadowMap, this.interior ? 8 : 22);
    this.rig.interior = this.interior;
    if (this.interior) {
      // Diorama presentation: rooms float on a soft dark stage, no sky/fog.
      this.rig.sky.visible = false;
      this.three.fog = null;
      this.three.background = new THREE.Color(0x2b2326);
    }
    // Soft image-based fill so gloss, glass and metal (mirrors, kettles) read correctly.
    // (skipped on Low: PMREM generation is costly on weak GPUs; hemisphere fill covers it)
    if (pr.density >= 0.7) this.three.environment = envMap(this.game.rc.renderer);
    this.rig.envBase = this.interior ? 0.32 : 0.22;
    this.three.add(this.root);
    this.build();
    batchStatic(this.root);
    for (const n of this.npcs) this.three.add(n.char.root);
    for (const c of this.cats) this.three.add(c.root);
    this.refreshSchedules(true);
  }

  // ---------------------------------------------------------------- helpers
  addNpc(def: NpcDef) {
    const n = new Npc(def, this.col);
    this.npcs.push(n);
    this.interactables.push({
      id: `npc:${def.id}`, pos: n.pos, radius: def.radius ?? 1.6, priority: 2,
      label: () => this.game.tr('act.talk', { name: this.game.tr(def.nameKey) }),
      enabled: () => n.visible,
      action: () => this.game.talkTo(n),
    });
    return n;
  }

  addCat(id: string, x: number, z: number, area: { x0: number; x1: number; z0: number; z1: number }, colors?: ConstructorParameters<typeof Cat>[3], labelKey = 'act.cat', sayKey = 'say.cat') {
    const c = new Cat(id, this.col, area, colors);
    c.place(x, z, Math.random() * 6);
    this.cats.push(c);
    this.interactables.push({
      id: `cat:${id}`, pos: c.pos, radius: 0.85, priority: 1,
      label: () => this.game.tr(labelKey),
      action: async () => {
        this.game.player.facePoint(c.pos);
        this.game.playerChar.playOnce('interact');
        c.pet();
        this.game.sfx('purr');
        this.game.flags[`pet_${id}`] = Number(this.game.flags[`pet_${id}`] ?? 0) + 1;
        await this.game.monologue(sayKey);
      },
    });
    return c;
  }

  interact(id: string, x: number, z: number, radius: number, label: () => string, action: () => void | Promise<void>, enabled?: () => boolean, priority = 1) {
    this.interactables.push({ id, pos: new THREE.Vector3(x, 0, z), radius, label, action, enabled, priority });
  }

  seat(id: string, x: number, z: number, radius: number, labelKey: string, seat: Seat, priority = 1) {
    this.interact(id, x, z, radius, () => this.game.tr(labelKey), () => this.game.player.sitOn(seat), () => !this.game.player.seat, priority);
  }

  portal(id: string, x: number, z: number, labelKey: string, to: string, spawn: string, sound = 'door', radius = 1.2) {
    this.interact(id, x, z, radius, () => this.game.tr(labelKey), () => this.game.goTo(to, spawn, sound), undefined, 4);
  }

  onUpdate(f: (dt: number, t: number) => void) { this.updaters.push(f); }

  refreshSchedules(snap = false) {
    const p = periodOf(this.game.state.minutes);
    if (p === this.period && !snap) return;
    this.period = p;
    for (const n of this.npcs) n.setPeriod(p, snap);
  }

  update(dt: number) {
    this.time += dt;
    this.refreshSchedules();
    const pp = this.game.player.pos;
    this.col.dynamic.length = 0;
    for (const n of this.npcs) if (n.visible) this.col.dynamic.push({ x: n.pos.x, z: n.pos.z, r: 0.26, id: n.def.id });
    for (const c of this.cats) this.col.dynamic.push({ x: c.pos.x, z: c.pos.z, r: 0.16, id: c.id });
    for (const n of this.npcs) n.update(dt, pp);
    for (const c of this.cats) c.update(dt, pp);
    for (const f of this.updaters) f(dt, this.time);
    if (this.cutaway.length) updateCutaway(this.cutaway, this.game.camera.cam, this.roomCenter, dt);
  }

  /** Release every GPU resource owned by this scene. Shared (cached) geometry,
   *  materials and textures carry userData.shared and are kept for reuse. */
  dispose() {
    this.rig.dispose();
    for (const n of this.npcs) n.char.dispose();
    const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
    this.three.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (!m.geometry.userData.shared) geos.add(m.geometry);
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
        if (mt.userData.shared) continue;
        mats.add(mt);
        for (const v of Object.values(mt)) if ((v as THREE.Texture)?.isTexture && !(v as THREE.Texture).userData.shared) texs.add(v as THREE.Texture);
      }
    });
    geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texs.forEach((t) => t.dispose());
    this.three.clear();
  }
}

let envTex: THREE.Texture | null = null;
function envMap(r: THREE.WebGLRenderer) {
  if (!envTex) {
    const pm = new THREE.PMREMGenerator(r);
    envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    envTex.userData.shared = true;
    pm.dispose();
  }
  return envTex;
}
