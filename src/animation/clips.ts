import * as THREE from 'three';

// Authored humanoid animation clips. Each clip is sampled from an analytic
// pose function into real QuaternionKeyframeTracks, so playback goes through
// THREE.AnimationMixer with proper cross-fades (no 1-frame joint snaps).
//
// Joint convention: character faces +Z, its left side is +X.
//   X rotation: negative = swing limb forward (thigh/arm), positive knee = flex.
//   Z rotation on shoulders: + raises left arm outward, - raises right arm.

export const JOINTS = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR',
  'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR',
] as const;
export type Joint = (typeof JOINTS)[number];

type Pose = Partial<Record<Joint, [number, number, number]>> & { hipsY?: number; hipsZ?: number };

const D = Math.PI / 180;
const e = new THREE.Euler();
const q = new THREE.Quaternion();

function sampleClip(name: string, duration: number, fps: number, fn: (t: number, ph: number) => Pose, loop = true) {
  const n = Math.max(2, Math.round(duration * fps));
  const times: number[] = [];
  const rot: Record<string, number[]> = {};
  const pos: number[] = [];
  for (const j of JOINTS) rot[j] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * duration;
    // Loops: the last key equals the first so the cycle is seamless.
    const ph = loop ? ((i % n) / n) * Math.PI * 2 : (i / n) * Math.PI * 2;
    times.push(t);
    const p = fn(t, ph);
    for (const j of JOINTS) {
      const r = p[j] ?? [0, 0, 0];
      e.set(r[0] * D, r[1] * D, r[2] * D, 'XYZ');
      q.setFromEuler(e);
      rot[j].push(q.x, q.y, q.z, q.w);
    }
    pos.push(0, p.hipsY ?? 0, p.hipsZ ?? 0);
  }
  const tracks: THREE.KeyframeTrack[] = JOINTS.map((j) => new THREE.QuaternionKeyframeTrack(`${j}.quaternion`, times, rot[j]));
  // Hip offset is applied on a dedicated "hipsOffset" node so the rest height
  // (which differs per character) is preserved.
  tracks.push(new THREE.VectorKeyframeTrack('hipsOffset.position', times, pos));
  return new THREE.AnimationClip(name, duration, tracks);
}

const relaxedArms = (ph = 0, amp = 0): Pose => ({
  shoulderL: [Math.sin(ph) * amp, 0, 7], elbowL: [-12, 0, 0], wristL: [0, 0, 0],
  shoulderR: [-Math.sin(ph) * amp, 0, -7], elbowR: [-12, 0, 0], wristR: [0, 0, 0],
});

function walkPose(ph: number, k: { stride: number; knee: number; arm: number; elbow: number; bob: number; lean: number; twist: number }): Pose {
  const s = Math.sin(ph), c = Math.cos(ph);
  const legL = -s * k.stride, legR = s * k.stride;
  // Knee flexion peaks mid-swing (thigh passing vertical while moving forward)
  const kneeL = 4 + k.knee * Math.pow(Math.max(0, c), 1.6) + 6 * Math.max(0, -c);
  const kneeR = 4 + k.knee * Math.pow(Math.max(0, -c), 1.6) + 6 * Math.max(0, c);
  return {
    hipsY: k.bob * 0.4 - k.bob * s * s,
    hips: [k.lean * 0.3, s * k.twist, -c * 2],
    spine: [k.lean * 0.4, -s * k.twist * 0.6, c * 1.2],
    chest: [k.lean * 0.5 + 1, -s * k.twist * 0.8, 0],
    neck: [-k.lean * 0.5, s * k.twist * 0.5, 0],
    head: [-k.lean * 0.4 + Math.sin(ph * 2) * 1.2, s * k.twist * 0.4, 0],
    thighL: [legL, 0, 1.5], kneeL: [kneeL, 0, 0], ankleL: [-(legL + kneeL) * 0.75 + 4, 0, 0],
    thighR: [legR, 0, -1.5], kneeR: [kneeR, 0, 0], ankleR: [-(legR + kneeR) * 0.75 + 4, 0, 0],
    shoulderL: [s * k.arm, 0, 8], elbowL: [-k.elbow - Math.max(0, -s) * k.elbow * 0.6, 0, 0],
    shoulderR: [-s * k.arm, 0, -8], elbowR: [-k.elbow - Math.max(0, s) * k.elbow * 0.6, 0, 0],
    wristL: [0, 0, 0], wristR: [0, 0, 0],
  };
}

const SIT_BASE = (): Pose => ({
  hipsY: -0.36, hipsZ: -0.06,
  hips: [0, 0, 0], spine: [-4, 0, 0], chest: [4, 0, 0], neck: [2, 0, 0], head: [4, 0, 0],
  thighL: [-86, 0, 4], kneeL: [84, 0, 0], ankleL: [2, 0, 0],
  thighR: [-86, 0, -4], kneeR: [84, 0, 0], ankleR: [2, 0, 0],
  shoulderL: [-26, 0, 10], elbowL: [-52, 0, 0], wristL: [0, 0, 0],
  shoulderR: [-26, 0, -10], elbowR: [-52, 0, 0], wristR: [0, 0, 0],
});

export function buildClips(): THREE.AnimationClip[] {
  const clips: THREE.AnimationClip[] = [];

  clips.push(sampleClip('idle', 4, 12, (_t, ph) => {
    const b = Math.sin(ph), sway = Math.sin(ph * 0.5 + 0.6);
    return {
      hipsY: b * 0.004, hips: [0, 0, sway * 1.4],
      spine: [b * 0.8, 0, -sway * 0.8], chest: [b * 1.6, 0, -sway * 0.6],
      neck: [0, Math.sin(ph * 0.5) * 3, 0], head: [-b * 0.8, Math.sin(ph * 0.5) * 4, sway * 1.2],
      thighL: [0, 0, 1.8 + sway * 0.6], kneeL: [2 + Math.max(0, sway) * 3, 0, 0], ankleL: [-1, 0, -1.5],
      thighR: [0, 0, -1.8 + sway * 0.6], kneeR: [2 + Math.max(0, -sway) * 3, 0, 0], ankleR: [-1, 0, 1.5],
      ...relaxedArms(),
      shoulderL: [b * 1.5, 0, 7 + b * 0.8], shoulderR: [b * 1.5, 0, -7 - b * 0.8],
    };
  }));

  clips.push(sampleClip('walk', 1.0, 24, (_t, ph) => walkPose(ph, { stride: 28, knee: 46, arm: 18, elbow: 14, bob: 0.028, lean: 3, twist: 5 })));
  clips.push(sampleClip('run', 0.62, 30, (_t, ph) => walkPose(ph, { stride: 40, knee: 82, arm: 38, elbow: 70, bob: 0.05, lean: 12, twist: 9 })));

  clips.push(sampleClip('turn', 0.6, 20, (_t, ph) => {
    const s = Math.sin(ph);
    return {
      ...relaxedArms(ph, 6),
      hipsY: -0.008 * Math.abs(s),
      thighL: [-Math.max(0, s) * 12, 0, 2], kneeL: [Math.max(0, s) * 22, 0, 0], ankleL: [-Math.max(0, s) * 8, 0, 0],
      thighR: [-Math.max(0, -s) * 12, 0, -2], kneeR: [Math.max(0, -s) * 22, 0, 0], ankleR: [-Math.max(0, -s) * 8, 0, 0],
    };
  }));

  clips.push(sampleClip('sit', 4, 10, (_t, ph) => {
    const p = SIT_BASE();
    const b = Math.sin(ph);
    p.chest = [4 + b * 1.4, 0, 0];
    p.head = [4 - b, Math.sin(ph * 0.5) * 5, 0];
    return p;
  }));

  // Sitting at a desk / table: forearms forward on the surface
  clips.push(sampleClip('sitDesk', 4, 10, (_t, ph) => {
    const p = SIT_BASE();
    const b = Math.sin(ph);
    p.chest = [10 + b, 0, 0]; p.head = [10, Math.sin(ph) * 6, 0];
    p.shoulderL = [-52, 0, 12]; p.elbowL = [-58 + b * 4, 0, 0];
    p.shoulderR = [-52, 0, -12]; p.elbowR = [-58 - b * 4, 0, 0];
    return p;
  }));

  // Lying on the bed (character root is laid down by the gameplay code)
  clips.push(sampleClip('lie', 5, 8, (_t, ph) => ({
    chest: [Math.sin(ph) * 1.6, 0, 0], head: [-6, 12, 0],
    shoulderL: [0, 0, 16], elbowL: [-30, 0, 0], shoulderR: [-30, 0, -18], elbowR: [-70, 0, 0],
    thighL: [-4, 0, 3], kneeL: [8, 0, 0], thighR: [-12, 0, -2], kneeR: [22, 0, 0], ankleL: [20, 0, 0], ankleR: [20, 0, 0],
  })));

  clips.push(sampleClip('wave', 1.2, 24, (_t, ph) => ({
    ...relaxedArms(),
    chest: [0, -6, 2], head: [0, -8, 4],
    shoulderR: [-18, 0, -142], elbowR: [-24 + Math.sin(ph * 2) * 22, 0, 0], wristR: [0, 0, Math.sin(ph * 2) * 10],
    thighL: [0, 0, 2], thighR: [0, 0, -2],
  })));

  clips.push(sampleClip('talk', 3, 16, (_t, ph) => {
    const a = Math.sin(ph * 2), b = Math.sin(ph * 3 + 1);
    return {
      chest: [2 + a, Math.sin(ph) * 4, 0], neck: [Math.max(0, b) * 4, 0, 0], head: [a * 3, Math.sin(ph) * 6, Math.sin(ph * 2) * 2],
      shoulderL: [-14 - Math.max(0, b) * 10, 0, 10], elbowL: [-48 - b * 16, 0, 0], wristL: [0, 0, 0],
      shoulderR: [-14 - Math.max(0, -b) * 12, 0, -10], elbowR: [-52 + a * 14, 0, 0], wristR: [0, 0, 0],
      thighL: [0, 0, 2], thighR: [0, 0, -2], kneeL: [3, 0, 0], kneeR: [3, 0, 0],
    };
  }));

  // One-shot reach (pick up / press / touch)
  clips.push(sampleClip('interact', 1.0, 24, (t) => {
    const k = Math.sin(Math.min(1, t / 1.0) * Math.PI);
    return {
      ...relaxedArms(),
      hipsY: -0.04 * k,
      spine: [10 * k, 0, 0], chest: [10 * k, 0, 0], head: [8 * k, 0, 0],
      shoulderR: [-70 * k, 0, -7 - 6 * k], elbowR: [-12 - 18 * k, 0, 0],
      thighL: [-6 * k, 0, 2], kneeL: [10 * k, 0, 0], thighR: [-6 * k, 0, -2], kneeR: [10 * k, 0, 0],
      ankleL: [-4 * k, 0, 0], ankleR: [-4 * k, 0, 0],
    };
  }, false));

  // Barista "tarik kopi": pouring coffee through a long cloth filter (Aceh style)
  clips.push(sampleClip('pour', 2.2, 20, (_t, ph) => {
    const s = (Math.sin(ph) + 1) / 2;
    return {
      chest: [4, 0, 0], head: [10, 0, 0],
      shoulderR: [-40 - 70 * s, 0, -14], elbowR: [-60 + 40 * s, 0, 0],
      shoulderL: [-40, 0, 14], elbowL: [-70, 0, 0],
      thighL: [0, 0, 2], thighR: [0, 0, -2],
    };
  }));

  // Ambient phone use (NPC idle variety)
  clips.push(sampleClip('phone', 4, 10, (_t, ph) => ({
    ...relaxedArms(),
    head: [16, Math.sin(ph) * 3, 0], neck: [8, 0, 0],
    shoulderR: [-38, 0, -6], elbowR: [-98, 0, 0], wristR: [-10, 0, 0],
    shoulderL: [-30, 0, 8], elbowL: [-92, 0, 0],
    thighL: [0, 0, 2], thighR: [0, 0, -2],
  })));

  return clips;
}

let shared: THREE.AnimationClip[] | null = null;
export function clips() { return (shared ??= buildClips()); }

/** Ground speed (m/s) at timeScale 1 for a leg of given length: two steps per cycle. */
export function clipGroundSpeed(clip: 'walk' | 'run', legLength: number) {
  const stride = clip === 'walk' ? 28 : 40;
  const dur = clip === 'walk' ? 1.0 : 0.62;
  return (4 * legLength * Math.sin(stride * D)) / dur;
}
