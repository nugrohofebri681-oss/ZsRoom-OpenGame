import * as THREE from 'three';
import { setTextureOptions } from './textures';

export type Quality = 'low' | 'medium' | 'high';

export interface QualityPreset {
  pixelRatioCap: number;
  shadowMap: number; // 0 = off
  antialias: boolean;
  practicalLights: boolean; // point lights for lamps
  density: number; // 0..1 environmental prop density
  textureScale: number;
  anisotropy: number;
}

export const PRESETS: Record<Quality, QualityPreset> = {
  low: { pixelRatioCap: 1, shadowMap: 0, antialias: false, practicalLights: false, density: 0.55, textureScale: 0.5, anisotropy: 1 },
  medium: { pixelRatioCap: 1.5, shadowMap: 1024, antialias: true, practicalLights: true, density: 0.8, textureScale: 1, anisotropy: 4 },
  high: { pixelRatioCap: 2, shadowMap: 2048, antialias: true, practicalLights: true, density: 1, textureScale: 1, anisotropy: 8 },
};

/** Low-spec heuristic for the default preset on first run. */
export function detectQuality(): Quality {
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (mobile || mem <= 3 || cores <= 2) return 'low';
  if (mem >= 8 && cores >= 8) return 'high';
  return 'medium';
}

export class RenderContext {
  readonly renderer: THREE.WebGLRenderer;
  preset: QualityPreset;
  quality: Quality;
  /** adaptive resolution multiplier (0.6..1) */
  dynScale = 1;
  private fpsAcc = 0;
  private fpsFrames = 0;
  fps = 60;

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.quality = quality;
    this.preset = PRESETS[quality];
    setTextureOptions({ anisotropy: this.preset.anisotropy, scale: this.preset.textureScale });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.preset.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = this.preset.shadowMap > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.resize();
  }

  /** Apply a new preset. Antialiasing changes need a reload (WebGL limitation). */
  setQuality(q: Quality) {
    this.quality = q;
    this.preset = PRESETS[q];
    this.renderer.shadowMap.enabled = this.preset.shadowMap > 0;
    this.dynScale = 1;
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    const pr = Math.min(devicePixelRatio || 1, this.preset.pixelRatioCap) * this.dynScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
  }

  /** Adaptive pixel ratio: back off when sustained FPS drops below ~30. */
  private lastT = performance.now();
  /** Measures real wall-clock frame time (not the clamped simulation dt). */
  trackFrame(_dt: number) {
    const now = performance.now();
    const dt = (now - this.lastT) / 1000;
    this.lastT = now;
    if (dt > 1) return; // tab was hidden / paused
    this.fpsAcc += dt; this.fpsFrames++;
    if (this.fpsAcc >= 2) {
      this.fps = this.fpsFrames / this.fpsAcc;
      this.fpsAcc = 0; this.fpsFrames = 0;
      if (document.hidden) return;
      if (this.fps < 28 && this.dynScale > 0.6) { this.dynScale = Math.max(0.6, this.dynScale - 0.1); this.resize(); }
      else if (this.fps > 55 && this.dynScale < 1) { this.dynScale = Math.min(1, this.dynScale + 0.05); this.resize(); }
    }
  }
}
