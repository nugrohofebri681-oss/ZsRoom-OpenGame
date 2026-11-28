// 2D (XZ-plane) collision world. Static colliders are oriented boxes and
// circles; actors are circles. Resolution pushes along the contact normal so
// actors slide tangentially along walls instead of sticking.

export interface BoxCollider { kind: 'box'; x: number; z: number; hw: number; hd: number; rot: number; tag?: string }
export interface CircleCollider { kind: 'circle'; x: number; z: number; r: number; tag?: string }
export type Collider = BoxCollider | CircleCollider;

export class CollisionWorld {
  colliders: Collider[] = [];
  /** Dynamic circles (NPCs, cat) refreshed each frame. */
  dynamic: { x: number; z: number; r: number; id: string }[] = [];
  bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };

  clear() { this.colliders.length = 0; this.dynamic.length = 0; }

  box(x: number, z: number, w: number, d: number, rot = 0, tag?: string) {
    this.colliders.push({ kind: 'box', x, z, hw: w / 2, hd: d / 2, rot, tag });
  }
  circle(x: number, z: number, r: number, tag?: string) {
    this.colliders.push({ kind: 'circle', x, z, r, tag });
  }
  /** Thin wall segment from (x1,z1) to (x2,z2) with given thickness. */
  wall(x1: number, z1: number, x2: number, z2: number, t = 0.15) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    this.box((x1 + x2) / 2, (z1 + z2) / 2, len, t, -Math.atan2(dz, dx));
  }

  /** Resolve a circle at (x,z) radius r. Returns corrected position. */
  resolve(x: number, z: number, r: number, selfId?: string): { x: number; z: number; hit: boolean } {
    let hit = false;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const c of this.colliders) {
        if (c.kind === 'circle') {
          const dx = x - c.x, dz = z - c.z;
          const d = Math.hypot(dx, dz), min = r + c.r;
          if (d < min && d > 1e-6) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; moved = hit = true; }
        } else {
          // transform into box local space
          const cs = Math.cos(c.rot), sn = Math.sin(c.rot);
          const lx = (x - c.x) * cs - (z - c.z) * sn;
          const lz = (x - c.x) * sn + (z - c.z) * cs;
          const px = Math.max(-c.hw, Math.min(c.hw, lx));
          const pz = Math.max(-c.hd, Math.min(c.hd, lz));
          let dx = lx - px, dz = lz - pz;
          let d = Math.hypot(dx, dz);
          if (d < r) {
            let nlx: number, nlz: number;
            if (d < 1e-6) {
              // centre inside box: push out along the shallowest axis
              const ox = c.hw - Math.abs(lx), oz = c.hd - Math.abs(lz);
              if (ox < oz) { nlx = Math.sign(lx || 1) * (c.hw + r); nlz = lz; }
              else { nlx = lx; nlz = Math.sign(lz || 1) * (c.hd + r); }
            } else {
              nlx = px + (dx / d) * r; nlz = pz + (dz / d) * r;
            }
            // back to world
            x = c.x + nlx * cs + nlz * sn;
            z = c.z - nlx * sn + nlz * cs;
            moved = hit = true;
          }
          void dx; void dz; d = 0;
        }
      }
      for (const o of this.dynamic) {
        if (o.id === selfId) continue;
        const dx = x - o.x, dz = z - o.z;
        const d = Math.hypot(dx, dz), min = r + o.r;
        if (d < min && d > 1e-6) { x = o.x + (dx / d) * min; z = o.z + (dz / d) * min; moved = hit = true; }
      }
      if (!moved) break;
    }
    x = Math.max(this.bounds.minX + r, Math.min(this.bounds.maxX - r, x));
    z = Math.max(this.bounds.minZ + r, Math.min(this.bounds.maxZ - r, z));
    if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0, hit: true };
    return { x, z, hit };
  }

  /** True if a circle at (x,z) overlaps any static collider. */
  blocked(x: number, z: number, r: number) {
    const res = this.resolve(x, z, r, '__probe__');
    return Math.hypot(res.x - x, res.z - z) > 1e-3;
  }
}
