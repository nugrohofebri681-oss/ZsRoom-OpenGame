import * as THREE from 'three';
import { Tex } from './textures';

// Shared material library. Materials are cached by a descriptive key so the
// whole game uses a small set of material instances (cheap state changes and
// lets the static batcher merge geometry per material).

export type Surface =
  | 'matte' | 'wood' | 'planks' | 'fabric' | 'knit' | 'plaster' | 'tile' | 'terrazzo'
  | 'asphalt' | 'paving' | 'grass' | 'roof' | 'brick' | 'leaf' | 'metal' | 'gloss' | 'glass' | 'skin';

interface MatOpts {
  repeat?: number;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
}

const cache = new Map<string, THREE.Material>();

function texFor(surface: Surface, repeat: number): THREE.Texture | null {
  switch (surface) {
    case 'wood': return Tex.wood(repeat);
    case 'planks': return Tex.planks(repeat);
    case 'fabric': return Tex.fabric(repeat);
    case 'knit': return Tex.knit(repeat);
    case 'plaster': return Tex.plaster(repeat);
    case 'tile': return Tex.tile(repeat);
    case 'terrazzo': return Tex.terrazzo(repeat);
    case 'asphalt': return Tex.asphalt(repeat);
    case 'paving': return Tex.paving(repeat);
    case 'grass': return Tex.grass(repeat);
    case 'roof': return Tex.roofTile(repeat);
    case 'brick': return Tex.brick(repeat);
    case 'leaf': return Tex.leaf(repeat);
    default: return null;
  }
}

const ROUGH: Record<Surface, number> = {
  matte: 0.85, wood: 0.62, planks: 0.68, fabric: 0.95, knit: 0.98, plaster: 0.92, tile: 0.35,
  terrazzo: 0.4, asphalt: 0.95, paving: 0.9, grass: 1, roof: 0.8, brick: 0.9, leaf: 0.8,
  metal: 0.35, gloss: 0.25, glass: 0.08, skin: 0.7,
};

export function mat(color: number, surface: Surface = 'matte', o: MatOpts = {}): THREE.MeshStandardMaterial {
  const repeat = o.repeat ?? 1;
  const key = [color, surface, repeat, o.roughness, o.metalness, o.emissive, o.emissiveIntensity, o.transparent, o.opacity, o.side, o.flat].join('|');
  const hit = cache.get(key);
  if (hit) return hit as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.roughness ?? ROUGH[surface],
    metalness: o.metalness ?? (surface === 'metal' ? 0.75 : 0),
    map: texFor(surface, repeat),
    flatShading: o.flat ?? false,
  });
  if (o.emissive !== undefined) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 1;
  }
  if (surface === 'glass') {
    m.transparent = true;
    m.opacity = o.opacity ?? 0.28;
    m.depthWrite = false;
  }
  if (o.transparent) { m.transparent = true; m.opacity = o.opacity ?? 1; }
  if (o.side !== undefined) m.side = o.side;
  m.name = key;
  m.userData.shared = true;
  cache.set(key, m);
  return m;
}

/** Unlit material for emissive panels (screens, signage, lamp shades, windows at night). */
export function glow(color: number, intensity = 1): THREE.MeshStandardMaterial {
  return mat(color, 'matte', { emissive: color, emissiveIntensity: intensity, roughness: 1 });
}

/** Material showing a canvas texture (posters, signs, book spines). */
export function pictureMat(tex: THREE.Texture, emissive = 0): THREE.MeshStandardMaterial {
  const key = `pic|${tex.uuid}|${emissive}`;
  const hit = cache.get(key);
  if (hit) return hit as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  if (emissive > 0) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = tex; m.emissiveIntensity = emissive; }
  m.userData.shared = true;
  cache.set(key, m);
  return m;
}

let blobMat: THREE.MeshBasicMaterial | null = null;
export function blobShadowMat() {
  if (!blobMat) { blobMat = new THREE.MeshBasicMaterial({ map: Tex.blobShadow(), transparent: true, depthWrite: false, opacity: 0.55 }); blobMat.userData.shared = true; }
  return blobMat;
}
