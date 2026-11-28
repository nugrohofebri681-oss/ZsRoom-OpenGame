// Procedural audio: generative lo-fi music, layered ambience beds and
// synthesized SFX. Original, file-free, and unlocked on the first user
// gesture to respect mobile autoplay policies.

export type AmbienceKind = 'indoor' | 'outdoor' | 'store' | 'cafe' | 'none';

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noiseBuf!: AudioBuffer;
  private ambNodes: AudioNode[] = [];
  private ambKind: AmbienceKind = 'none';
  private musicTimer = 0;
  private nextBar = 0;
  private bar = 0;
  night = 0;
  private birdTimer = 0;
  private vols = { master: 0.8, music: 0.55, sfx: 0.8, ambience: 0.6 };
  unlocked = false;

  unlock() {
    if (this.unlocked) { this.ctx?.resume(); return; }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    } catch { return; }
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3;
    this.master = c.createGain(); this.master.connect(comp); comp.connect(c.destination);
    this.music = c.createGain(); this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2.5; }
    this.unlocked = true;
    this.applyVolumes();
    this.nextBar = c.currentTime + 0.3;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 200);
    const pending = this.ambKind; this.ambKind = 'none'; this.setAmbience(pending);
  }

  setVolumes(v: { master: number; music: number; sfx: number; ambience: number }) { this.vols = { ...v }; this.applyVolumes(); }
  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vols.master, t, 0.1);
    this.music.gain.setTargetAtTime(this.vols.music * 0.5, t, 0.3);
    this.sfx.gain.setTargetAtTime(this.vols.sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(this.vols.ambience * 0.7, t, 0.3);
  }

  // ------------------------------------------------------------------ music
  private scheduleMusic() {
    const c = this.ctx; if (!c) return;
    const bpm = 68, beat = 60 / bpm, barLen = beat * 4;
    while (this.nextBar < c.currentTime + 1.2) {
      this.playBar(this.nextBar, beat);
      this.nextBar += barLen;
      this.bar++;
    }
  }

  private playBar(t: number, beat: number) {
    // Day: Fmaj7 Em7 Dm7 Cmaj7 · Night: Dm9 Bbmaj7 Fmaj7 C6 (softer, lower)
    const day = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
    const night = [[50, 53, 57, 64], [46, 50, 53, 57], [41, 45, 48, 52], [48, 52, 55, 57]];
    const prog = this.night > 0.5 ? night : day;
    const ch = prog[this.bar % 4];
    const vel = this.night > 0.5 ? 0.6 : 0.8;
    // e-piano chord: gentle strum
    ch.forEach((n, i) => this.epiano(NOTE(n), t + i * 0.03, beat * 3.6, 0.05 * vel));
    // bass
    this.tone(NOTE(ch[0] - 12), t, beat * 1.8, 0.09 * vel, 'sine', 400);
    this.tone(NOTE(ch[0] - 12), t + beat * 2, beat * 1.6, 0.07 * vel, 'sine', 400);
    // sparse pentatonic melody
    const scale = this.night > 0.5 ? [62, 65, 67, 69, 72] : [67, 69, 72, 74, 76, 79];
    const seed = (this.bar * 7919) % 97;
    for (let s = 0; s < 4; s++) {
      if (((seed + s * 13) % 10) < 4) {
        const n = scale[(seed + s * 3) % scale.length];
        this.pluck(NOTE(n), t + s * beat + (s % 2 ? beat * 0.5 : 0), 0.045 * vel);
      }
    }
    // soft brushed hat
    if (this.night < 0.5) for (let s = 0; s < 8; s++) this.noiseHit(t + s * beat * 0.5, 0.012 * (s % 2 ? 0.6 : 1), 7000, 0.05, this.music);
  }

  private epiano(f: number, t: number, dur: number, g: number) {
    const c = this.ctx!;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sine'; o2.type = 'triangle';
    o1.frequency.value = f; o2.frequency.value = f * 2.001;
    const env = c.createGain(); const g2 = c.createGain(); g2.gain.value = 0.18;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    o1.connect(env); o2.connect(g2); g2.connect(env); env.connect(lp); lp.connect(this.music);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(g, t + 0.015);
    env.gain.exponentialRampToValueAtTime(g * 0.35, t + 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  private pluck(f: number, t: number, g: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const env = c.createGain(); const lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3500, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.6);
    o.connect(lp); lp.connect(env); env.connect(this.music);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + 0.008); env.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.start(t); o.stop(t + 1.3);
  }
  private tone(f: number, t: number, dur: number, g: number, type: OscillatorType, lpf: number, dest?: AudioNode) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = type; o.frequency.value = f;
    const env = c.createGain(); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpf;
    o.connect(lp); lp.connect(env); env.connect(dest ?? this.music);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + 0.02); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  private noiseHit(t: number, g: number, freq: number, dur: number, dest: AudioNode, type: BiquadFilterType = 'highpass', q = 0.7) {
    const c = this.ctx!;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const env = c.createGain();
    s.connect(f); f.connect(env); env.connect(dest);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + 0.004); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------------ ambience
  setAmbience(kind: AmbienceKind) {
    if (kind === this.ambKind) return;
    this.ambKind = kind;
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    for (const n of this.ambNodes) {
      if (n instanceof GainNode) n.gain.setTargetAtTime(0, t, 0.4);
      setTimeout(() => { try { (n as AudioScheduledSourceNode).stop?.(); n.disconnect(); } catch { /* */ } }, 2000);
    }
    this.ambNodes = [];
    const bed = (freq: number, type: BiquadFilterType, g: number, q = 0.5) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const gn = c.createGain(); gn.gain.value = 0; gn.gain.setTargetAtTime(g, t, 0.8);
      s.connect(f); f.connect(gn); gn.connect(this.amb); s.start();
      this.ambNodes.push(s, gn);
    };
    const hum = (f: number, g: number) => {
      const o = c.createOscillator(); o.frequency.value = f; o.type = 'sine';
      const gn = c.createGain(); gn.gain.value = 0; gn.gain.setTargetAtTime(g, t, 0.8);
      o.connect(gn); gn.connect(this.amb); o.start();
      this.ambNodes.push(o, gn);
    };
    if (kind === 'outdoor') { bed(500, 'lowpass', 0.05); bed(2600, 'bandpass', 0.008, 0.6); }
    if (kind === 'indoor') { bed(300, 'lowpass', 0.025); }
    if (kind === 'store') { bed(250, 'lowpass', 0.03); hum(100, 0.012); hum(120, 0.006); bed(1200, 'bandpass', 0.006, 1.5); }
    if (kind === 'cafe') { bed(900, 'bandpass', 0.022, 0.9); bed(300, 'lowpass', 0.03); }
  }

  /** Called every frame: sporadic birds / crickets / chatter / cups. */
  tick(dt: number) {
    if (!this.ctx) return;
    this.birdTimer -= dt;
    if (this.birdTimer > 0) return;
    this.birdTimer = 0.6 + Math.random() * 2.2;
    const t = this.ctx.currentTime;
    if (this.ambKind === 'outdoor' || this.ambKind === 'indoor') {
      const vol = this.ambKind === 'indoor' ? 0.35 : 1;
      if (this.night < 0.5) { if (Math.random() < 0.7) this.bird(t, vol); }
      else this.crickets(t, vol);
      if (this.ambKind === 'outdoor' && Math.random() < 0.08) this.motorbikePass(t);
    } else if (this.ambKind === 'cafe') {
      if (Math.random() < 0.5) this.clink(t);
      if (Math.random() < 0.6) this.murmur(t);
    } else if (this.ambKind === 'store') {
      if (Math.random() < 0.25) this.murmur(t);
    }
  }

  private bird(t: number, vol: number) {
    const c = this.ctx!;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2400 + Math.random() * 1800;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(); o.type = 'sine';
      const st = t + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base, st);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), st + 0.05);
      o.frequency.exponentialRampToValueAtTime(base * 0.8, st + 0.09);
      const g = c.createGain(); g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.02 * vol, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.1);
      const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8;
      o.connect(g); g.connect(p); p.connect(this.amb); o.start(st); o.stop(st + 0.12);
    }
  }
  private crickets(t: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.frequency.value = 4200 + Math.random() * 600;
    const am = c.createOscillator(); am.frequency.value = 28; const amg = c.createGain(); amg.gain.value = 0.5;
    const g = c.createGain(); g.gain.value = 0;
    am.connect(amg); amg.connect(g.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.006 * vol, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.6);
    o.connect(g); g.connect(this.amb); o.start(t); am.start(t); o.stop(t + 0.7); am.stop(t + 0.7);
  }
  private motorbikePass(t: number) {
    const c = this.ctx!;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + 2); o.frequency.linearRampToValueAtTime(60, t + 4);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 2); g.gain.linearRampToValueAtTime(0, t + 4);
    const p = c.createStereoPanner(); p.pan.setValueAtTime(-0.9, t); p.pan.linearRampToValueAtTime(0.9, t + 4);
    o.connect(lp); lp.connect(g); g.connect(p); p.connect(this.amb); o.start(t); o.stop(t + 4.1);
  }
  private clink(t: number) {
    for (let i = 0; i < 2; i++) this.tone(2600 + Math.random() * 1500, t + i * 0.07, 0.25, 0.012, 'sine', 9000, this.amb);
  }
  private murmur(t: number) {
    this.noiseHit(t, 0.02, 600 + Math.random() * 500, 0.35 + Math.random() * 0.4, this.amb, 'bandpass', 3);
  }

  // ------------------------------------------------------------------ sfx
  play(name: string) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    switch (name) {
      case 'step-floor': this.noiseHit(t, 0.06, 900, 0.07, this.sfx, 'bandpass', 1.2); break;
      case 'step-tile': this.noiseHit(t, 0.06, 2200, 0.05, this.sfx, 'bandpass', 1.5); break;
      case 'step-outdoor': this.noiseHit(t, 0.07, 1400, 0.09, this.sfx, 'bandpass', 0.8); break;
      case 'step-run': this.noiseHit(t, 0.08, 1100, 0.08, this.sfx, 'bandpass', 1); break;
      case 'click': this.tone(880, t, 0.08, 0.05, 'triangle', 4000, this.sfx); break;
      case 'ui': this.tone(660, t, 0.12, 0.04, 'sine', 3000, this.sfx); this.tone(990, t + 0.05, 0.14, 0.03, 'sine', 3000, this.sfx); break;
      case 'switch': this.noiseHit(t, 0.12, 3000, 0.03, this.sfx, 'highpass'); break;
      case 'door':
        this.tone(90, t, 0.25, 0.12, 'sine', 300, this.sfx);
        this.noiseHit(t, 0.05, 400, 0.2, this.sfx, 'lowpass');
        { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(320, t + 0.05); o.frequency.linearRampToValueAtTime(240, t + 0.45);
          const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.008, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 0.5);
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 4;
          o.connect(bp); bp.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.55); }
        break;
      case 'chime': // store door bell
        [1318, 1046].forEach((f, i) => this.tone(f, t + i * 0.18, 0.9, 0.05, 'sine', 6000, this.sfx));
        break;
      case 'coin': [1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.08, 0.35, 0.05, 'square', 5000, this.sfx)); break;
      case 'cloth': this.noiseHit(t, 0.05, 1800, 0.35, this.sfx, 'bandpass', 0.6); break;
      case 'curtain': this.noiseHit(t, 0.06, 2400, 0.6, this.sfx, 'bandpass', 0.5); break;
      case 'purr': {
        const s = c.createBufferSource(); s.buffer = this.noiseBuf;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
        const am = c.createOscillator(); am.frequency.value = 24; const amg = c.createGain(); amg.gain.value = 0.15;
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 2.2);
        am.connect(amg); amg.connect(g.gain); s.connect(lp); lp.connect(g); g.connect(this.sfx); s.start(t); am.start(t); s.stop(t + 2.3); am.stop(t + 2.3);
        // meow
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(500, t); o.frequency.linearRampToValueAtTime(750, t + 0.15); o.frequency.linearRampToValueAtTime(420, t + 0.45);
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 2;
        const mg = c.createGain(); mg.gain.setValueAtTime(0, t); mg.gain.linearRampToValueAtTime(0.03, t + 0.05); mg.gain.linearRampToValueAtTime(0, t + 0.5);
        o.connect(bp); bp.connect(mg); mg.connect(this.sfx); o.start(t); o.stop(t + 0.55);
        break;
      }
      case 'pour': this.noiseHit(t, 0.05, 1500, 1.2, this.sfx, 'bandpass', 2); break;
      case 'pickup': this.tone(523, t, 0.15, 0.05, 'triangle', 4000, this.sfx); this.tone(784, t + 0.08, 0.2, 0.05, 'triangle', 4000, this.sfx); break;
      case 'quest': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.09, 0.5, 0.045, 'triangle', 5000, this.sfx)); break;
      case 'talk': this.tone(420 + Math.random() * 120, t, 0.06, 0.02, 'triangle', 2000, this.sfx); break;
    }
  }

  dispose() { clearInterval(this.musicTimer); this.ctx?.close(); }
}

export const audio = new AudioEngine();
