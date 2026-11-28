import * as THREE from 'three';
import type { Character } from '../characters/character';
import type { CollisionWorld } from './collision';
import type { InputState } from '../core/input';
import { bus } from '../core/events';

// Camera-relative character controller with acceleration, smooth yaw,
// sliding collision and seat/lie states. Frame-rate independent.

export interface Seat {
  pos: THREE.Vector3; yaw: number;
  anim: 'sit' | 'sitDesk' | 'lie';
  exit: THREE.Vector3;
  height?: number; // root y while seated (lie on bed etc.)
}

export const PLAYER_RADIUS = 0.26;

export class PlayerController {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = 0;
  private yawTarget = 0;
  seat: Seat | null = null;
  private seatT = 0;
  private seatFrom = new THREE.Vector3();
  private stepAcc = 0;
  walkSpeed = 2.0;
  runSpeed = 4.2;
  locked = false; // during dialogue / menus
  surface = 'floor';
  /** distance travelled (for tests/telemetry) */
  travelled = 0;
  maxYawRate = 0;

  constructor(public char: Character, public col: CollisionWorld) {}

  place(x: number, z: number, yaw: number) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    this.yaw = this.yawTarget = yaw;
    this.seat = null;
    this.char.model.rotation.set(0, 0, 0);
    this.char.model.position.set(0, 0, 0);
    this.sync(0);
  }

  sitOn(seat: Seat) {
    this.seat = seat; this.seatT = 0;
    this.seatFrom.copy(this.pos);
    this.vel.set(0, 0, 0);
    this.char.play(seat.anim, 0.35);
    bus.emit('sfx', { name: 'cloth' });
  }

  standUp() {
    if (!this.seat) return;
    const s = this.seat;
    this.seat = null;
    this.char.model.rotation.set(0, 0, 0);
    this.char.model.position.set(0, 0, 0);
    this.pos.copy(s.exit); this.pos.y = 0;
    const r = this.col.resolve(this.pos.x, this.pos.z, PLAYER_RADIUS, 'player');
    this.pos.x = r.x; this.pos.z = r.z;
    this.char.play('idle', 0.3);
  }

  update(dt: number, input: InputState, basis: { fwd: THREE.Vector3; right: THREE.Vector3 }) {
    const wantMove = !this.locked && (Math.abs(input.moveX) > 0.05 || Math.abs(input.moveY) > 0.05);
    if (this.seat) {
      if (wantMove && this.seatT > 0.5) { this.standUp(); return; }
      this.seatT += dt;
      const k = Math.min(1, this.seatT / 0.35);
      const e = k * k * (3 - 2 * k);
      this.pos.lerpVectors(this.seatFrom, this.seat.pos, e);
      this.pos.y = (this.seat.height ?? 0) * e;
      this.yaw = lerpAngle(this.yaw, this.seat.yaw, 1 - Math.exp(-dt * 12));
      if (this.seat.anim === 'lie') {
        this.char.model.rotation.x = -Math.PI / 2 * e;
        this.char.model.position.set(0, 0.12 * e, 0);
      }
      this.sync(dt);
      return;
    }
    const dir = new THREE.Vector3();
    if (wantMove) {
      dir.addScaledVector(basis.right, input.moveX).addScaledVector(basis.fwd, input.moveY);
      const m = Math.min(1, dir.length());
      if (m > 0) dir.normalize().multiplyScalar(m);
    }
    const target = dir.multiplyScalar(input.run ? this.runSpeed : this.walkSpeed);
    const accel = wantMove ? 12 : 14;
    this.vel.lerp(target, 1 - Math.exp(-dt * accel));
    if (this.vel.lengthSq() < 1e-4 && !wantMove) this.vel.set(0, 0, 0);
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    const r = this.col.resolve(nx, nz, PLAYER_RADIUS, 'player');
    const moved = Math.hypot(r.x - this.pos.x, r.z - this.pos.z);
    // keep velocity consistent with what actually happened (sliding)
    if (dt > 0) { this.vel.x = (r.x - this.pos.x) / dt; this.vel.z = (r.z - this.pos.z) / dt; }
    this.pos.x = r.x; this.pos.z = r.z; this.pos.y = 0;
    this.travelled += moved;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (wantMove && target.lengthSq() > 0.01) this.yawTarget = Math.atan2(target.x, target.z);
    const prev = this.yaw;
    this.yaw = lerpAngle(this.yaw, this.yawTarget, 1 - Math.exp(-dt * 11));
    if (dt > 0) this.maxYawRate = Math.max(this.maxYawRate * 0.995, Math.abs(shortest(prev, this.yaw)) / dt);
    const turning = Math.abs(shortest(this.yaw, this.yawTarget)) > 0.5 && speed < 0.3;
    this.char.locomote(speed, turning);
    // footsteps synced to stride
    if (speed > 0.3) {
      this.stepAcc += moved;
      const stepLen = speed > 3 ? 1.0 : 0.72;
      if (this.stepAcc > stepLen) { this.stepAcc = 0; bus.emit('footstep', { surface: this.surface, run: speed > 3 }); }
    } else this.stepAcc = 0.5;
    this.sync(dt);
  }

  private sync(_dt: number) {
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.yaw;
  }

  facePoint(p: THREE.Vector3) {
    this.yawTarget = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
  }
}

export function shortest(a: number, b: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function lerpAngle(a: number, b: number, t: number) { return a + shortest(a, b) * t; }
