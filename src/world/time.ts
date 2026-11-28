import * as THREE from 'three';

// Environmental clock. 1 real second = MINUTES_PER_SECOND game minutes.
// Lighting keyframes are interpolated so transitions are always smooth.

export const MINUTES_PER_SECOND = 0.5; // full day ≈ 48 real minutes

export type Period = 'morning' | 'afternoon' | 'sunset' | 'evening' | 'night';

export function periodOf(min: number): Period {
  const h = min / 60;
  if (h >= 5 && h < 11) return 'morning';
  if (h >= 11 && h < 16.5) return 'afternoon';
  if (h >= 16.5 && h < 18.5) return 'sunset';
  if (h >= 18.5 && h < 21.5) return 'evening';
  return 'night';
}

export interface LightKey {
  h: number;
  skyTop: number; skyHorizon: number; ground: number;
  sun: number; sunI: number; hemiI: number; fog: number;
  /** 0 day … 1 full night: drives lamps, windows, street lights */
  night: number;
  exposure: number;
}

// Tuned by eye against the art bible: warm mornings, golden sunsets,
// blue-violet (never black) nights.
const KEYS: LightKey[] = [
  { h: 0, skyTop: 0x1c2442, skyHorizon: 0x3c4670, ground: 0x2a2a3a, sun: 0x8fa2d8, sunI: 0.35, hemiI: 0.55, fog: 0x2e3656, night: 1, exposure: 1.15 },
  { h: 5, skyTop: 0x2a3560, skyHorizon: 0x7b6f8f, ground: 0x3a3440, sun: 0xb7a6c9, sunI: 0.4, hemiI: 0.6, fog: 0x5d5a78, night: 0.85, exposure: 1.1 },
  { h: 6.3, skyTop: 0x7fa6cf, skyHorizon: 0xf2c6a0, ground: 0x7a6a58, sun: 0xffc792, sunI: 1.6, hemiI: 0.75, fog: 0xe6c6aa, night: 0.25, exposure: 1.0 },
  { h: 8.5, skyTop: 0x79aee0, skyHorizon: 0xd9e8ef, ground: 0x8a7a62, sun: 0xfff0d8, sunI: 2.5, hemiI: 0.85, fog: 0xd8e4e6, night: 0, exposure: 1.0 },
  { h: 12.5, skyTop: 0x6aa8e2, skyHorizon: 0xdcebf0, ground: 0x8c7d66, sun: 0xfff6e8, sunI: 2.8, hemiI: 0.9, fog: 0xdbe7ea, night: 0, exposure: 0.95 },
  { h: 15.5, skyTop: 0x75a9da, skyHorizon: 0xeee2c8, ground: 0x8c7a60, sun: 0xffe2b0, sunI: 2.5, hemiI: 0.85, fog: 0xe7dcc6, night: 0, exposure: 1.0 },
  { h: 17.4, skyTop: 0x6d86b8, skyHorizon: 0xf6a76d, ground: 0x7d5e48, sun: 0xffa45c, sunI: 2.1, hemiI: 0.72, fog: 0xe9a87c, night: 0.2, exposure: 1.05 },
  { h: 18.3, skyTop: 0x4a4f86, skyHorizon: 0xd8796a, ground: 0x5a4448, sun: 0xff8a5c, sunI: 0.9, hemiI: 0.62, fog: 0xa86e72, night: 0.6, exposure: 1.1 },
  { h: 19.5, skyTop: 0x242c58, skyHorizon: 0x55508a, ground: 0x34303e, sun: 0x9aa8e0, sunI: 0.4, hemiI: 0.58, fog: 0x3e4068, night: 0.95, exposure: 1.15 },
  { h: 24, skyTop: 0x1c2442, skyHorizon: 0x3c4670, ground: 0x2a2a3a, sun: 0x8fa2d8, sunI: 0.35, hemiI: 0.55, fog: 0x2e3656, night: 1, exposure: 1.15 },
];

const ca = new THREE.Color(), cb = new THREE.Color();
function lerpHex(a: number, b: number, t: number) { return ca.setHex(a).lerp(cb.setHex(b), t).getHex(); }

export function sampleLight(min: number): LightKey {
  const h = ((min / 60) % 24 + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t0 = (h - a.h) / (b.h - a.h);
  const t = t0 * t0 * (3 - 2 * t0);
  return {
    h,
    skyTop: lerpHex(a.skyTop, b.skyTop, t), skyHorizon: lerpHex(a.skyHorizon, b.skyHorizon, t), ground: lerpHex(a.ground, b.ground, t),
    sun: lerpHex(a.sun, b.sun, t), sunI: a.sunI + (b.sunI - a.sunI) * t, hemiI: a.hemiI + (b.hemiI - a.hemiI) * t,
    fog: lerpHex(a.fog, b.fog, t), night: a.night + (b.night - a.night) * t, exposure: a.exposure + (b.exposure - a.exposure) * t,
  };
}

/** Sun direction (unit vector toward the sun). Night uses a soft "moon" direction. */
export function sunDirection(min: number, out = new THREE.Vector3()) {
  const h = min / 60;
  const dayT = (h - 6) / 12; // 0 sunrise, 1 sunset
  if (dayT >= -0.05 && dayT <= 1.05) {
    const a = Math.PI * THREE.MathUtils.clamp(dayT, 0.04, 0.96);
    out.set(Math.cos(a) * 0.9, Math.sin(a) * 0.85 + 0.15, 0.45).normalize();
  } else {
    out.set(-0.35, 0.8, 0.5).normalize();
  }
  return out;
}

export function formatClock(min: number) {
  const m = Math.floor(((min % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
