import * as THREE from 'three';

// Elevated three-quarter follow camera for cozy exploration.
// - critically damped follow of position and look target
// - adjustable zoom, optional yaw rotation (Q/R, right-drag, one-finger drag)
// - per-scene framing presets (interior vs exterior) and bounds clamping
// - portrait-aware FOV/distance

export interface Framing {
  distance: number; minDist: number; maxDist: number;
  pitch: number; // radians above horizon
  yaw: number;
  fov: number;
  /** Optional XZ clamp for the look target (keeps camera inside small rooms). */
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  lookHeight: number;
}

export class FollowCamera {
  readonly cam: THREE.PerspectiveCamera;
  framing: Framing;
  private target = new THREE.Vector3();
  private look = new THREE.Vector3();
  private dist: number;
  private yaw: number;
  private yawTarget: number;
  private distTarget: number;

  constructor(aspect: number) {
    this.cam = new THREE.PerspectiveCamera(40, aspect, 0.1, 220);
    this.framing = { distance: 9, minDist: 5, maxDist: 16, pitch: 0.85, yaw: 0, fov: 40, lookHeight: 0.9 };
    this.dist = this.distTarget = this.framing.distance;
    this.yaw = this.yawTarget = 0;
  }

  setFraming(f: Framing, focus: THREE.Vector3, snap = true) {
    this.framing = f;
    this.distTarget = f.distance;
    this.yawTarget = f.yaw;
    if (snap) {
      this.dist = this.distTarget; this.yaw = this.yawTarget;
      this.target.copy(this.clampTarget(focus));
      this.look.copy(this.target);
      this.apply();
    }
  }

  get yawAngle() { return this.yaw; }

  zoom(delta: number) {
    const f = this.framing;
    this.distTarget = THREE.MathUtils.clamp(this.distTarget + delta, f.minDist, f.maxDist);
  }
  rotate(delta: number) { this.yawTarget += delta; }
  setYaw(y: number) { this.yawTarget = y; }

  private clampTarget(p: THREE.Vector3) {
    const v = p.clone();
    v.y = this.framing.lookHeight;
    const b = this.framing.bounds;
    if (b) { v.x = THREE.MathUtils.clamp(v.x, b.minX, b.maxX); v.z = THREE.MathUtils.clamp(v.z, b.minZ, b.maxZ); }
    return v;
  }

  update(dt: number, focus: THREE.Vector3, aspect: number) {
    const desired = this.clampTarget(focus);
    const k = 1 - Math.exp(-dt * 5.5);
    this.target.lerp(desired, k);
    this.look.lerp(this.target, 1 - Math.exp(-dt * 9));
    this.dist += (this.distTarget - this.dist) * (1 - Math.exp(-dt * 6));
    this.yaw += (this.yawTarget - this.yaw) * (1 - Math.exp(-dt * 7));
    // Portrait: widen FOV and pull back so surroundings stay framed
    const portrait = aspect < 1;
    const fov = portrait ? this.framing.fov + 14 : this.framing.fov;
    if (Math.abs(this.cam.fov - fov) > 0.01 || this.cam.aspect !== aspect) {
      this.cam.fov = fov; this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
    }
    this.apply(portrait ? 1.15 : 1);
  }

  private apply(distMul = 1) {
    const d = this.dist * distMul, p = this.framing.pitch;
    const off = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(this.yaw) * Math.cos(p) * d);
    this.cam.position.copy(this.look).add(off);
    this.cam.lookAt(this.look);
    this.cam.updateMatrixWorld();
  }

  /** Camera-relative movement basis on the XZ plane. */
  basis() {
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return { fwd, right };
  }
}
