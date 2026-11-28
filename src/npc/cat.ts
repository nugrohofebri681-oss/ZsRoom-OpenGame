import * as THREE from 'three';
import { blob, capsule, cone, group, mesh, sphere } from '../rendering/geo';
import { mat } from '../rendering/materials';
import { P } from '../rendering/palette';
import type { CollisionWorld } from '../gameplay/collision';
import { lerpAngle } from '../gameplay/player';
import { skinify } from '../animation/skinify';

// Ambient cat with a small behaviour state machine:
// wander → sit/groom → sleep (curled) → follow player when petted.
// Procedural animation: diagonal-pair gait, spine flex, tail wave, breathing.

type CatState = 'wander' | 'sit' | 'sleep' | 'follow' | 'pet';

export class Cat {
  readonly root = group();
  private body = group();
  private head = group();
  private tail: THREE.Object3D[] = [];
  private legs: { hip: THREE.Object3D; knee: THREE.Object3D; phase: number; front: boolean }[] = [];
  pos = new THREE.Vector3();
  yaw = 0;
  state: CatState = 'sit';
  private t = 0;
  private stateT = 3;
  private target = new THREE.Vector3();
  private gait = 0;
  heartT = 0;
  private hearts: THREE.Mesh[] = [];

  constructor(public id: string, private col: CollisionWorld, private area: { x0: number; x1: number; z0: number; z1: number }, colors: { fur: number; accent: number; stripes?: boolean } = { fur: P.orange, accent: P.white }) {
    this.root.userData.dynamic = true;
    const fur = mat(colors.fur, 'fabric', { repeat: 2 });
    const acc = mat(colors.accent, 'fabric', { repeat: 2 });
    this.root.add(this.body);
    this.body.position.y = 0.2;
    // torso
    this.body.add(mesh(sphere(0.12, 16, 12), fur, 0, 0, 0, { sx: 0.82, sy: 0.78, sz: 1.55 }));
    this.body.add(mesh(sphere(0.09, 12, 10), acc, 0, -0.03, 0.08, { sx: 0.85, sy: 0.7, sz: 1.2 }));
    // tabby markings: soft darker saddle patches on the back only
    if (colors.stripes) for (let i = 0; i < 3; i++) this.body.add(mesh(sphere(0.06, 10, 6), mat(new THREE.Color(colors.fur).multiplyScalar(0.72).getHex(), 'fabric'), 0, 0.075, -0.1 + i * 0.09, { sx: 1.1, sy: 0.35, sz: 0.55 }));
    // head
    this.head.position.set(0, 0.09, 0.19);
    this.body.add(this.head);
    this.head.add(mesh(sphere(0.085, 16, 12), fur, 0, 0, 0, { sx: 1.08, sy: 0.92, sz: 0.95 }));
    this.head.add(mesh(sphere(0.045, 10, 8), acc, 0, -0.03, 0.055, { sx: 1.25, sy: 0.75, sz: 0.8 }));
    for (const sx of [1, -1]) {
      this.head.add(mesh(cone(0.032, 0.06, 4), fur, sx * 0.05, 0.075, -0.005, { rz: -sx * 0.25, sz: 0.5 }));
      this.head.add(mesh(cone(0.018, 0.035, 4), mat(P.blush, 'matte'), sx * 0.05, 0.072, 0.004, { rz: -sx * 0.25, sz: 0.3 }));
      this.head.add(mesh(sphere(0.014, 8, 6), mat(0x2b2a1f, 'gloss', { roughness: 0.15 }), sx * 0.034, 0.012, 0.075, { sy: 1.25, sz: 0.5 }));
    }
    this.head.add(mesh(sphere(0.009, 6, 5), mat(P.dustyRose, 'matte'), 0, -0.012, 0.09));
    // legs
    const legPos: [number, number, boolean, number][] = [[0.055, 0.12, true, 0], [-0.055, 0.12, true, Math.PI], [0.055, -0.12, false, Math.PI], [-0.055, -0.12, false, 0]];
    for (const [x, z, front, ph] of legPos) {
      const hip = group(x, -0.02, z);
      const knee = group(0, -0.09, 0);
      hip.add(mesh(capsule(0.026, 0.07, 4), fur, 0, -0.045, 0));
      knee.add(mesh(capsule(0.021, 0.06, 4), fur, 0, -0.035, 0));
      knee.add(mesh(sphere(0.026, 8, 6), acc, 0, -0.075, 0.012, { sy: 0.6, sz: 1.3 }));
      hip.add(knee);
      this.body.add(hip);
      this.legs.push({ hip, knee, phase: ph, front });
    }
    // tail chain
    let parent: THREE.Object3D = this.body;
    let pz = -0.17;
    for (let i = 0; i < 6; i++) {
      const seg = group(0, i === 0 ? 0.03 : 0, i === 0 ? pz : -0.055);
      seg.add(mesh(capsule(0.022 - i * 0.0018, 0.04, 4), i === 5 ? acc : fur, 0, 0, -0.03, { rx: Math.PI / 2 }));
      parent.add(seg);
      this.tail.push(seg);
      parent = seg;
      pz = 0;
    }
    this.root.add(blob(0.45, 0.55));
    // hearts (pet feedback)
    const hm = mat(0xe8607a, 'matte', { emissive: 0xe8607a, emissiveIntensity: 0.4 });
    for (let i = 0; i < 3; i++) {
      const h = mesh(sphere(0.03, 8, 6), hm, 0, 0, 0, { shadow: false });
      h.visible = false; this.root.add(h); this.hearts.push(h);
    }
    const joints: THREE.Object3D[] = [this.body, this.head, ...this.legs.flatMap((l) => [l.hip, l.knee]), ...this.tail];
    const hearts = new Set<THREE.Object3D>(this.hearts);
    skinify(this.root, joints, (m) => hearts.has(m));
    this.pickTarget();
  }

  place(x: number, z: number, yaw = 0) { this.pos.set(x, 0, z); this.yaw = yaw; this.sync(); }

  pet() {
    this.state = 'pet'; this.stateT = 2.4; this.heartT = 1.6;
  }

  private pickTarget() {
    const a = this.area;
    for (let i = 0; i < 8; i++) {
      const x = a.x0 + Math.random() * (a.x1 - a.x0), z = a.z0 + Math.random() * (a.z1 - a.z0);
      if (!this.col.blocked(x, z, 0.2)) { this.target.set(x, 0, z); return; }
    }
    this.target.copy(this.pos);
  }

  update(dt: number, player: THREE.Vector3) {
    this.t += dt;
    this.stateT -= dt;
    let speed = 0;
    const pd = this.pos.distanceTo(player);
    if (this.stateT <= 0) {
      const r = Math.random();
      if (this.state === 'pet') { this.state = 'follow'; this.stateT = 8; }
      else if (this.state === 'follow') { this.state = 'sit'; this.stateT = 4; }
      else if (r < 0.45) { this.state = 'wander'; this.stateT = 6 + Math.random() * 4; this.pickTarget(); }
      else if (r < 0.75) { this.state = 'sit'; this.stateT = 4 + Math.random() * 5; }
      else { this.state = 'sleep'; this.stateT = 10 + Math.random() * 10; }
    }
    if (this.state === 'wander' || this.state === 'follow') {
      const goal = this.state === 'follow' ? player : this.target;
      const dx = goal.x - this.pos.x, dz = goal.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const stopAt = this.state === 'follow' ? 0.8 : 0.1;
      if (d > stopAt) {
        speed = this.state === 'follow' && d > 2 ? 1.4 : 0.6;
        const step = Math.min(d - stopAt, speed * dt);
        const r = this.col.resolve(this.pos.x + (dx / d) * step, this.pos.z + (dz / d) * step, 0.18, this.id);
        if (Math.hypot(r.x - this.pos.x, r.z - this.pos.z) < step * 0.3 && this.state === 'wander') this.pickTarget();
        this.pos.x = r.x; this.pos.z = r.z;
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 6));
      } else if (this.state === 'wander') { this.state = 'sit'; this.stateT = 3 + Math.random() * 3; }
    }
    if (this.state === 'pet' || (this.state === 'sit' && pd < 1.5)) {
      this.yaw = lerpAngle(this.yaw, Math.atan2(player.x - this.pos.x, player.z - this.pos.z), 1 - Math.exp(-dt * 3));
    }
    this.animate(dt, speed);
    this.sync();
  }

  private animate(dt: number, speed: number) {
    this.gait += dt * speed * 9;
    const moving = speed > 0.05;
    const sitting = this.state === 'sit' || this.state === 'pet';
    const sleeping = this.state === 'sleep';
    const k = 1 - Math.exp(-dt * 6);
    // body pose
    const by = sleeping ? 0.1 : sitting ? 0.2 : 0.2 + (moving ? Math.abs(Math.sin(this.gait)) * 0.012 : 0);
    const bx = sitting ? -0.55 : 0;
    this.body.position.y += (by - this.body.position.y) * k;
    this.body.position.z += ((sitting ? -0.05 : 0) - this.body.position.z) * k;
    this.body.rotation.x += (bx - this.body.rotation.x) * k;
    const breathe = Math.sin(this.t * (sleeping ? 1.5 : 3)) * 0.02;
    this.body.scale.set(1 + breathe * 0.5, 1 + breathe, 1);
    this.body.rotation.z += ((sleeping ? 0.9 : 0) - this.body.rotation.z) * k;
    // head look / groom
    this.head.rotation.x += ((sitting ? 0.5 : sleeping ? 0.3 : -0.05 + Math.sin(this.t * 0.7) * 0.05) - this.head.rotation.x) * k;
    this.head.rotation.y = Math.sin(this.t * 0.6) * (sleeping ? 0.05 : 0.25);
    // legs
    for (const l of this.legs) {
      let a = 0, kn = 0;
      if (moving) { a = Math.sin(this.gait + l.phase) * 0.55; kn = Math.max(0, -Math.cos(this.gait + l.phase)) * (l.front ? -0.5 : 0.7); }
      else if (sitting) { a = l.front ? 0.55 : -1.0; kn = l.front ? 0 : 1.6; }
      else if (sleeping) { a = l.front ? -1.2 : 1.1; kn = l.front ? 0.8 : -0.6; }
      l.hip.rotation.x += (a - l.hip.rotation.x) * (moving ? 1 : k);
      l.knee.rotation.x += (kn - l.knee.rotation.x) * (moving ? 1 : k);
    }
    // tail
    this.tail.forEach((s, i) => {
      const wave = Math.sin(this.t * (this.state === 'pet' ? 6 : 2) - i * 0.6) * (sleeping ? 0.05 : 0.25);
      s.rotation.y = wave;
      s.rotation.x = sleeping ? 0.1 : (i === 0 ? (sitting ? -0.2 : 0.7) : -0.12);
      if (sleeping) s.rotation.y = 0.45 + wave;
    });
    // hearts
    this.heartT = Math.max(0, this.heartT - dt);
    this.hearts.forEach((h, i) => {
      const life = (this.heartT * 1.2 + i * 0.33) % 1;
      h.visible = this.heartT > 0;
      h.position.set(Math.sin(i * 2 + life * 4) * 0.08, 0.45 + life * 0.35, 0.15);
      h.scale.setScalar(1 - life * 0.6);
    });
  }

  private sync() {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }
}
