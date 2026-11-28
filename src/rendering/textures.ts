import * as THREE from 'three';

// Procedural detail textures (original, generated at runtime on a canvas).
// They are near-white "detail" maps: the material colour tints them, so one
// wood grain serves teak, oak and walnut while keeping the palette in charge.

type Painter = (ctx: CanvasRenderingContext2D, s: number, rnd: () => number) => void;

const cache = new Map<string, THREE.Texture>();
let maxAniso = 1;
let textureScale = 1;

export function setTextureOptions(opts: { anisotropy: number; scale: number }) {
  maxAniso = opts.anisotropy;
  textureScale = opts.scale;
}

function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function make(key: string, size: number, painter: Painter, repeat = 1, srgb = true): THREE.Texture {
  const k = `${key}:${repeat}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const s = Math.max(64, Math.round(size * textureScale));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  painter(ctx, s, mulberry(key.length * 977 + s));
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  cache.set(k, tex);
  return tex;
}

function grey(v: number, a = 1) {
  const c = Math.max(0, Math.min(255, Math.round(v * 255)));
  return `rgba(${c},${c},${c},${a})`;
}

function noise(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, amount: number, base = 0.94) {
  const img = ctx.getImageData(0, 0, s, s);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * amount * 255;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  void base;
}

export const Tex = {
  wood(repeat = 1) {
    return make('wood', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.93); ctx.fillRect(0, 0, s, s);
      // Long soft grain lines
      for (let i = 0; i < 70; i++) {
        const y = rnd() * s;
        ctx.strokeStyle = grey(0.78 + rnd() * 0.12, 0.25 + rnd() * 0.3);
        ctx.lineWidth = 0.6 + rnd() * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const amp = 1 + rnd() * 3;
        for (let x = 0; x <= s; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * amp);
        ctx.stroke();
      }
      // Occasional knots
      for (let i = 0; i < 3; i++) {
        const x = rnd() * s, y = rnd() * s;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 6 + rnd() * 6);
        g.addColorStop(0, grey(0.62, 0.6)); g.addColorStop(1, grey(0.9, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      }
      noise(ctx, s, rnd, 0.04);
    }, repeat);
  },
  planks(repeat = 1) {
    return make('planks', 512, (ctx, s, rnd) => {
      const rows = 6;
      const h = s / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * s * 0.5;
        while (x < s) {
          const w = s * (0.35 + rnd() * 0.4);
          const v = 0.84 + rnd() * 0.12;
          ctx.fillStyle = grey(v);
          ctx.fillRect(x, r * h, w, h);
          for (let i = 0; i < 9; i++) {
            const y = r * h + rnd() * h;
            ctx.strokeStyle = grey(v - 0.1 - rnd() * 0.06, 0.35);
            ctx.lineWidth = 0.8 + rnd();
            ctx.beginPath(); ctx.moveTo(x, y);
            for (let xx = x; xx < x + w; xx += 10) ctx.lineTo(xx, y + Math.sin(xx * 0.04 + i) * 1.4);
            ctx.stroke();
          }
          ctx.fillStyle = grey(0.55, 0.55);
          ctx.fillRect(x, r * h, 1.5, h);
          x += w;
        }
        ctx.fillStyle = grey(0.5, 0.6);
        ctx.fillRect(0, r * h, s, 1.5);
      }
      noise(ctx, s, rnd, 0.035);
    }, repeat);
  },
  fabric(repeat = 1) {
    return make('fabric', 128, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.95); ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) { ctx.fillStyle = grey(0.88, 0.5); ctx.fillRect(0, y, s, 1); }
      for (let x = 0; x < s; x += 2) { ctx.fillStyle = grey(0.9, 0.35); ctx.fillRect(x, 0, 1, s); }
      noise(ctx, s, rnd, 0.06);
    }, repeat);
  },
  knit(repeat = 1) {
    return make('knit', 128, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.9); ctx.fillRect(0, 0, s, s);
      const c = 8;
      for (let y = 0; y < s; y += c) for (let x = 0; x < s; x += c) {
        ctx.fillStyle = grey(0.97, 0.9);
        ctx.beginPath(); ctx.ellipse(x + c * 0.3, y + c * 0.5, c * 0.22, c * 0.45, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x + c * 0.7, y + c * 0.5, c * 0.22, c * 0.45, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      noise(ctx, s, rnd, 0.05);
    }, repeat);
  },
  plaster(repeat = 1) {
    return make('plaster', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.96); ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 220; i++) {
        const x = rnd() * s, y = rnd() * s, r = 6 + rnd() * 26;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const v = 0.9 + rnd() * 0.1;
        g.addColorStop(0, grey(v, 0.18)); g.addColorStop(1, grey(v, 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      noise(ctx, s, rnd, 0.03);
    }, repeat);
  },
  tile(repeat = 1) {
    // Ceramic floor tile (common in Indonesian homes), 2x2 per texture
    return make('tile', 256, (ctx, s, rnd) => {
      const n = 2, t = s / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = 0.93 + rnd() * 0.05;
        ctx.fillStyle = grey(v); ctx.fillRect(x * t, y * t, t, t);
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = grey(v - 0.06 - rnd() * 0.05, 0.25);
          ctx.beginPath(); ctx.arc(x * t + rnd() * t, y * t + rnd() * t, 1 + rnd() * 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = grey(0.72); ctx.lineWidth = 3;
        ctx.strokeRect(x * t + 1.5, y * t + 1.5, t - 3, t - 3);
      }
      noise(ctx, s, rnd, 0.02);
    }, repeat);
  },
  terrazzo(repeat = 1) {
    return make('terrazzo', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.94); ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = grey(0.55 + rnd() * 0.4, 0.5 + rnd() * 0.5);
        const x = rnd() * s, y = rnd() * s, r = 0.8 + rnd() * 3;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.5 + rnd()), rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
    }, repeat);
  },
  asphalt(repeat = 1) {
    return make('asphalt', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.9); ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 3000; i++) {
        ctx.fillStyle = grey(0.7 + rnd() * 0.35, 0.5);
        ctx.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
      }
      for (let i = 0; i < 12; i++) {
        const x = rnd() * s, y = rnd() * s, r = 10 + rnd() * 30;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, grey(0.8, 0.25)); g.addColorStop(1, grey(0.8, 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }, repeat);
  },
  paving(repeat = 1) {
    // Interlocking "paving block" sidewalk common in Indonesian towns
    return make('paving', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.62); ctx.fillRect(0, 0, s, s);
      const w = s / 4, h = s / 8;
      for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
        const off = r % 2 ? w / 2 : 0;
        const v = 0.86 + rnd() * 0.1;
        ctx.fillStyle = grey(v);
        const x = c * w + off + 2, y = r * h + 2;
        ctx.beginPath();
        ctx.roundRect(x, y, w - 4, h - 4, 4);
        ctx.fill();
      }
      noise(ctx, s, rnd, 0.05);
    }, repeat);
  },
  grass(repeat = 1) {
    return make('grass', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.9); ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 40; i++) {
        const x = rnd() * s, y = rnd() * s, r = 20 + rnd() * 50;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const v = 0.8 + rnd() * 0.25;
        g.addColorStop(0, grey(v, 0.35)); g.addColorStop(1, grey(v, 0));
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 1800; i++) {
        const x = rnd() * s, y = rnd() * s;
        ctx.strokeStyle = grey(0.7 + rnd() * 0.35, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); ctx.stroke();
      }
    }, repeat);
  },
  roofTile(repeat = 1) {
    return make('rooftile', 256, (ctx, s, rnd) => {
      const rows = 8, h = s / rows, cols = 6, w = s / cols;
      ctx.fillStyle = grey(0.6); ctx.fillRect(0, 0, s, s);
      for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
        const off = r % 2 ? w / 2 : 0;
        const x = c * w + off, y = r * h;
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        const v = 0.85 + rnd() * 0.12;
        g.addColorStop(0, grey(v * 0.82)); g.addColorStop(0.7, grey(v)); g.addColorStop(1, grey(v * 0.7));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(x + 1, y, w - 2, h + 2, [0, 0, w * 0.45, w * 0.45]); ctx.fill();
      }
      noise(ctx, s, rnd, 0.04);
    }, repeat);
  },
  brick(repeat = 1) {
    return make('brick', 256, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.75); ctx.fillRect(0, 0, s, s);
      const rows = 10, h = s / rows, w = s / 4;
      for (let r = 0; r < rows; r++) for (let c = -1; c < 5; c++) {
        const off = r % 2 ? w / 2 : 0;
        ctx.fillStyle = grey(0.86 + rnd() * 0.12);
        ctx.fillRect(c * w + off + 2, r * h + 2, w - 4, h - 4);
      }
      noise(ctx, s, rnd, 0.05);
    }, repeat);
  },
  leaf(repeat = 1) {
    return make('leaf', 128, (ctx, s, rnd) => {
      ctx.fillStyle = grey(0.88); ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 140; i++) {
        const x = rnd() * s, y = rnd() * s;
        ctx.fillStyle = grey(0.7 + rnd() * 0.35, 0.6);
        ctx.beginPath(); ctx.ellipse(x, y, 4 + rnd() * 5, 2 + rnd() * 2, rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
    }, repeat);
  },
  /** Soft round blob used for fake contact shadows under props & characters. */
  blobShadow() {
    return make('blob', 128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    }, 1, false);
  },
  /** Draw arbitrary 2D artwork (signs, posters, book spines, screens). Cached by key. */
  canvas(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
    const hit = cache.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d')!;
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.userData.shared = true;
    cache.set(key, tex);
    return tex;
  },
};
