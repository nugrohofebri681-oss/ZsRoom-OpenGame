import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Converts a hierarchy of rigid parts parented to joints into SkinnedMeshes:
// every part's vertices are rigidly bound (weight 1) to the joint it hung
// from, then all parts sharing a material are merged into ONE skinned draw
// call. Animation keeps driving the joints exactly as before.

export function skinify(owner: THREE.Object3D, joints: THREE.Object3D[], keep: (m: THREE.Mesh) => boolean = () => false) {
  owner.updateMatrixWorld(true);
  const ownerInv = new THREE.Matrix4().copy(owner.matrixWorld).invert();
  const index = new Map<THREE.Object3D, number>();
  joints.forEach((j, i) => index.set(j, i));
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const removed: THREE.Mesh[] = [];
  const m4 = new THREE.Matrix4();

  owner.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || keep(mesh) || Array.isArray(mesh.material)) return;
    // nearest joint ancestor
    let p: THREE.Object3D | null = mesh.parent;
    while (p && !index.has(p)) p = p.parent;
    if (!p) return;
    const ji = index.get(p)!;
    let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    m4.multiplyMatrices(ownerInv, mesh.matrixWorld);
    g.applyMatrix4(m4);
    if (m4.determinant() < 0) {
      // flip winding for mirrored parts
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i += 3) {
        for (const attr of [g.attributes.position, g.attributes.normal, g.attributes.uv] as THREE.BufferAttribute[]) {
          const s = attr.itemSize;
          for (let c = 0; c < s; c++) { const a = attr.array[(i + 1) * s + c]; (attr.array as Float32Array)[(i + 1) * s + c] = attr.array[(i + 2) * s + c]; (attr.array as Float32Array)[(i + 2) * s + c] = a; }
        }
      }
    }
    const n = g.attributes.position.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = ji; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const mat = mesh.material as THREE.Material;
    let b = buckets.get(mat);
    if (!b) { b = []; buckets.set(mat, b); }
    b.push(g);
    removed.push(mesh);
  });
  for (const m of removed) m.parent?.remove(m);

  const skeleton = new THREE.Skeleton(joints as THREE.Bone[]);
  const out: THREE.SkinnedMesh[] = [];
  for (const [mat, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const sm = new THREE.SkinnedMesh(merged, mat);
    sm.castShadow = true; sm.receiveShadow = false;
    sm.frustumCulled = false;
    owner.add(sm);
    sm.updateMatrixWorld(true);
    sm.bind(skeleton, sm.matrixWorld);
    out.push(sm);
  }
  return out;
}
