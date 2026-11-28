import * as THREE from 'three';
import { Character, type Appearance } from '../characters/character';
import type { CollisionWorld } from '../gameplay/collision';
import { lerpAngle, shortest } from '../gameplay/player';
import type { Period } from '../world/time';

// Lightweight NPC simulation: schedule-driven behaviours (patrol a route,
// stand/work at a spot, sit at a seat), local avoidance against the player
// and other actors, and a "react" state when the player talks to them.

export type Behaviour =
  | { kind: 'patrol'; points: [number, number][]; wait?: [number, number]; speed?: number; loop?: boolean }
  | { kind: 'stand'; at: [number, number]; yaw: number; anim?: string; altAnim?: string }
  | { kind: 'sit'; at: [number, number]; yaw: number; height?: number; anim?: 'sit' | 'sitDesk' }
  | { kind: 'hidden' };

export interface NpcDef {
  id: string;
  nameKey: string;
  look: Appearance;
  /** behaviour per time period; falls back to `default` */
  schedule: Partial<Record<Period | 'default', Behaviour>>;
  dialogue: string; // dialogue id
  /** interaction (talk) radius — larger for staff behind counters */
  radius?: number;
}

export class Npc {
  readonly char: Character;
  pos = new THREE.Vector3();
  yaw = 0;
  private behaviour: Behaviour = { kind: 'hidden' };
  private wp = 0;
  private wait = 0;
  private talkingTo: THREE.Vector3 | null = null;
  private altT = 6 + Math.random() * 6;
  visible = true;
  private dir = 1;

  constructor(public def: NpcDef, private col: CollisionWorld) {
    this.char = new Character(def.look, def.id);
  }

  setPeriod(p: Period, snap: boolean) {
    const b = this.def.schedule[p] ?? this.def.schedule.default ?? { kind: 'hidden' };
    if (b === this.behaviour) return;
    this.behaviour = b;
    this.wp = 0; this.wait = 0;
    this.visible = b.kind !== 'hidden';
    this.char.root.visible = this.visible;
    if (snap || b.kind !== 'patrol') {
      if (b.kind === 'patrol') this.pos.set(b.points[0][0], 0, b.points[0][1]);
      if (b.kind === 'stand' || b.kind === 'sit') { this.pos.set(b.at[0], 0, b.at[1]); this.yaw = b.yaw; }
    }
    if (b.kind === 'sit') this.char.play(b.anim ?? 'sit', 0.3);
    else if (b.kind === 'stand') this.char.play(b.anim ?? 'idle', 0.3);
    this.sync();
  }

  get interactable() { return this.visible; }

  talk(playerPos: THREE.Vector3) {
    this.talkingTo = playerPos.clone();
    if (this.behaviour.kind !== 'sit') this.char.play('talk', 0.25);
  }
  endTalk() {
    this.talkingTo = null;
    const b = this.behaviour;
    if (b.kind === 'sit') this.char.play(b.anim ?? 'sit', 0.3);
    else if (b.kind === 'stand') this.char.play(b.anim ?? 'idle', 0.3);
    else this.char.play('idle', 0.3);
  }
  wave() { if (this.behaviour.kind !== 'sit' && !this.talkingTo) this.char.playOnce('wave', 'idle'); }

  update(dt: number, playerPos: THREE.Vector3) {
    if (!this.visible) return;
    const b = this.behaviour;
    if (this.talkingTo) {
      const ty = Math.atan2(this.talkingTo.x - this.pos.x, this.talkingTo.z - this.pos.z);
      if (b.kind !== 'sit') this.yaw = lerpAngle(this.yaw, ty, 1 - Math.exp(-dt * 6));
    } else if (b.kind === 'patrol') {
      if (this.wait > 0) {
        this.wait -= dt;
        this.char.locomote(0);
      } else {
        const tgt = b.points[this.wp];
        const dx = tgt[0] - this.pos.x, dz = tgt[1] - this.pos.z;
        const d = Math.hypot(dx, dz);
        // yield to the player when they stand in the way
        const pd = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
        const blocked = pd < 0.9 && ((playerPos.x - this.pos.x) * dx + (playerPos.z - this.pos.z) * dz) > 0;
        if (d < 0.15) {
          if (b.loop === false) {
            if (this.wp === b.points.length - 1 || (this.wp === 0 && this.dir < 0)) this.dir *= -1;
            this.wp += this.dir;
          } else this.wp = (this.wp + 1) % b.points.length;
          const w = b.wait ?? [0.5, 2];
          this.wait = w[0] + Math.random() * (w[1] - w[0]);
        } else if (blocked) {
          this.char.locomote(0);
          this.yaw = lerpAngle(this.yaw, Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z), 1 - Math.exp(-dt * 4));
        } else {
          const sp = b.speed ?? 1.25;
          const step = Math.min(d, sp * dt);
          let nx = this.pos.x + (dx / d) * step, nz = this.pos.z + (dz / d) * step;
          const r = this.col.resolve(nx, nz, 0.25, this.def.id);
          nx = r.x; nz = r.z;
          this.pos.x = nx; this.pos.z = nz;
          this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 7));
          this.char.locomote(sp, false);
        }
      }
    } else if (b.kind === 'stand') {
      // face the player when they come close, otherwise idle variety
      const pd = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);
      const ty = pd < 2.2 ? Math.atan2(playerPos.x - this.pos.x, playerPos.z - this.pos.z) : b.yaw;
      const lim = 1.2;
      const want = Math.abs(shortest(b.yaw, ty)) < lim ? ty : b.yaw;
      this.yaw = lerpAngle(this.yaw, want, 1 - Math.exp(-dt * 3));
      if (b.altAnim) {
        this.altT -= dt;
        if (this.altT <= 0) { this.altT = 8 + Math.random() * 8; this.char.playOnce(b.altAnim, b.anim ?? 'idle'); }
      }
    }
    this.char.update(dt);
    this.sync();
    if (this.behaviour.kind === 'sit') {
      this.char.root.position.y = 0;
    }
  }

  private sync() {
    if (!Number.isFinite(this.pos.x) || !Number.isFinite(this.pos.z)) this.pos.set(0, 0, 0);
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.yaw;
  }
}
