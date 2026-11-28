import * as THREE from 'three';
import { sampleLight, sunDirection, type LightKey } from './time';

// Per-scene light rig driven by the clock: sun (shadow caster), hemisphere
// fill, gradient sky dome, fog and tone-mapping exposure. Scenes register
// "practical" lights/emissives that respond to the night factor.

const skyVert = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const skyFrag = /* glsl */`
uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunCol; uniform float night;
varying vec3 vDir;
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55));
  c = mix(c, ground, clamp(-h * 4.0, 0.0, 1.0));
  float s = max(0.0, dot(d, normalize(sunDir)));
  c += sunCol * (pow(s, 64.0) * 0.9 + pow(s, 6.0) * 0.18) * (1.0 - night * 0.7);
  // sparse stars at night
  vec3 q = floor(d * 180.0);
  float st = step(0.9975, hash(q)) * clamp(h * 3.0, 0.0, 1.0) * night;
  c += vec3(st) * 0.8;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export interface Practical {
  /** light intensity at full night (and dayIntensity during the day) */
  light?: THREE.Light; nightIntensity?: number; dayIntensity?: number;
  /** emissive material whose intensity follows the night factor */
  material?: THREE.MeshStandardMaterial; nightEmissive?: number; dayEmissive?: number;
  /** manually toggled (e.g. bedroom light switch) */
  on?: () => boolean;
}

export class LightRig {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  practicals: Practical[] = [];
  /** interior scenes dim the sun and use it as window light */
  interior = false;
  sunScale = 1;
  envBase = 0.25;
  current!: LightKey;
  private fog: THREE.Fog;

  constructor(private scene: THREE.Scene, shadowSize: number, private shadowExtent = 18) {
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = shadowSize > 0;
    if (shadowSize > 0) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      const c = this.sun.shadow.camera;
      c.left = -shadowExtent; c.right = shadowExtent; c.top = shadowExtent; c.bottom = -shadowExtent;
      c.near = 1; c.far = 90;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.03;
      this.sun.shadow.radius = 3;
    }
    this.group.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 0.8);
    this.group.add(this.hemi);
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, night: { value: 0 },
      },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 12), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);
    this.fog = new THREE.Fog(0xdde6ea, 45, 160);
    scene.fog = this.fog;
    scene.add(this.group);
  }

  get night() { return this.current?.night ?? 0; }

  update(minutes: number, focus: THREE.Vector3, renderer: THREE.WebGLRenderer) {
    const k = (this.current = sampleLight(minutes));
    const dir = sunDirection(minutes);
    const u = this.skyMat.uniforms;
    (u.top.value as THREE.Color).setHex(k.skyTop);
    (u.horizon.value as THREE.Color).setHex(k.skyHorizon);
    (u.ground.value as THREE.Color).setHex(k.ground);
    (u.sunDir.value as THREE.Vector3).copy(dir);
    (u.sunCol.value as THREE.Color).setHex(k.sun);
    u.night.value = k.night;
    this.sky.position.copy(focus);

    this.sun.color.setHex(k.sun);
    this.sun.intensity = k.sunI * this.sunScale * (this.interior ? 0.9 : 1);
    this.sun.position.copy(focus).addScaledVector(dir, 40);
    this.sun.target.position.copy(focus);
    // Snap shadow camera to texel grid to avoid shimmering while walking.
    if (this.sun.castShadow) {
      const texel = (this.shadowExtent * 2) / this.sun.shadow.mapSize.x;
      this.sun.target.position.x = Math.round(focus.x / texel) * texel;
      this.sun.target.position.z = Math.round(focus.z / texel) * texel;
      this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 40);
    }
    this.hemi.color.setHex(k.skyTop).lerp(new THREE.Color(0xffffff), 0.45 - 0.3 * k.night);
    this.hemi.groundColor.setHex(k.ground);
    this.hemi.intensity = k.hemiI * (this.interior ? 1.05 : 1);
    this.fog.color.setHex(k.fog);
    renderer.toneMappingExposure = k.exposure;
    // image-based fill follows the daylight so nights stay night
    this.scene.environmentIntensity = this.envBase * (1 - 0.8 * k.night);

    for (const p of this.practicals) {
      const on = p.on ? p.on() : true;
      const n = on ? k.night : 0;
      if (p.light) p.light.intensity = on ? THREE.MathUtils.lerp(p.dayIntensity ?? 0, p.nightIntensity ?? 1, k.night) : 0;
      if (p.material) p.material.emissiveIntensity = on ? THREE.MathUtils.lerp(p.dayEmissive ?? 0.15, p.nightEmissive ?? 1.4, n) : 0.02;
    }
  }

  setFogRange(near: number, far: number) { this.fog.near = near; this.fog.far = far; }

  dispose() {
    this.scene.remove(this.group);
    this.sun.shadow.map?.dispose();
    this.sky.geometry.dispose();
    this.skyMat.dispose();
  }
}
