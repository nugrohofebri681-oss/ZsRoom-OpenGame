import * as THREE from 'three';
import { GameScene } from './base';
import { room, signBoard } from '../assets/architecture';
import * as F from '../assets/furniture';
import { group, mesh, rbox, cyl, lathe, plane, sphere } from '../rendering/geo';
import { mat, glow, pictureMat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { Tex } from '../rendering/textures';
import { NPC_LOOKS } from '../characters/presets';
import type { Framing } from '../gameplay/camera';

// Warkop Kupi Seulanga — an Acehnese coffee house. Counter with the long
// cloth-filter "tarik" station, marble-top tables, ceiling fans, TV, regulars.

export class WarkopScene extends GameScene {
  readonly id = 'warkop';
  readonly locKey = 'loc.warkop';
  ambience = 'cafe' as const;
  surface = 'tile';
  framing: Framing = { distance: 9.5, minDist: 5, maxDist: 12, pitch: 0.88, yaw: -0.3, fov: 40, lookHeight: 0.6, bounds: { minX: -2.8, maxX: 2.8, minZ: -1.6, maxZ: 1.6 } };

  protected build() {
    const g = this.game;
    const W = 10, D = 7;
    const { group: shell, cutaway } = room({
      w: W, d: D, h: 3.1,
      floor: { color: 0xe9dccb, surface: 'terrazzo', repeat: 4 },
      wall: 0xeadbc0, wainscot: 0x8c5a3c, trim: P.teakDark,
      openings: [
        { wall: 's', at: 0, width: 3.2, kind: 'door', height: 2.6 },
        { wall: 'w', at: -0.8, width: 1.4, kind: 'window', sill: 1.0, height: 1.1 },
      ],
      view: 'street',
    }, this.col);
    this.root.add(shell);
    this.cutaway = cutaway;
    this.col.bounds = { minX: -W / 2, maxX: W / 2, minZ: -D / 2, maxZ: D / 2 };

    // ---- counter & coffee station (north wall, east half) ----
    const cx = 2.4, cz = -2.5;
    const ct = group(cx, 0, cz);
    ct.add(mesh(rbox(4.2, 1.0, 0.7, 0.03), mat(P.teak, 'planks', { repeat: 2 }), 0, 0.5, 0));
    ct.add(mesh(rbox(4.3, 0.05, 0.8, 0.02), mat(P.white, 'terrazzo'), 0, 1.02, 0));
    // glass cake display with timphan & kue
    ct.add(mesh(rbox(1.0, 0.45, 0.5, 0.02), mat(0xd6eef4, 'glass', { opacity: 0.3 }), -1.4, 1.27, 0.05, { shadow: false }));
    for (let i = 0; i < 6; i++) ct.add(mesh(rbox(0.12, 0.05, 0.08, 0.02), mat(i % 2 ? P.leafDeep : P.mustard, 'matte'), -1.75 + i * 0.13, 1.08, 0.05 + (i % 2) * 0.1));
    // big kettles + cloth filter (tarik station)
    for (const [x, c] of [[0.6, P.metal], [1.2, P.metalDark]] as const) {
      ct.add(mesh(lathe('kettle', [[0.001, 0], [0.16, 0], [0.18, 0.2], [0.14, 0.34], [0.05, 0.38], [0.001, 0.4]], 18), mat(c, 'metal'), x, 1.05, -0.1));
      ct.add(mesh(cyl(0.02, 0.03, 0.2, 6), mat(c, 'metal'), x + 0.18, 1.3, -0.1, { rz: -0.9 }));
    }
    ct.add(mesh(cyl(0.012, 0.012, 1.4, 6), mat(P.metal, 'metal'), 0.2, 1.75, -0.25));
    ct.add(mesh(lathe('sock', [[0.001, -0.35], [0.03, -0.3], [0.08, -0.05], [0.09, 0], [0.001, 0.01]], 12), mat(0xc9a77a, 'fabric', { side: THREE.DoubleSide }), 0.2, 2.35, -0.25));
    // cups row
    for (let i = 0; i < 6; i++) { const cup = F.glassCup(i % 2 ? 0x6b3e22 : 0xc7956b, 0.09); cup.position.set(-0.6 + i * 0.12 - cx + cx, 1.045, 0.2); ct.add(cup); }
    this.root.add(ct);
    this.col.box(cx, cz, 4.3, 0.8);
    // back shelf with jars + menu board
    const sh = group(cx, 0, -D / 2 + 0.25);
    sh.add(mesh(rbox(3.6, 0.04, 0.3, 0.01), mat(P.teak, 'wood'), 0, 1.6, 0));
    for (let i = 0; i < 8; i++) sh.add(mesh(lathe('kjar', [[0.001, 0], [0.07, 0], [0.075, 0.2], [0.05, 0.24], [0.001, 0.24]], 12), mat(P.glass, 'glass', { opacity: 0.5 }), -1.6 + i * 0.45, 1.62, 0, { shadow: false }));
    for (let i = 0; i < 8; i++) sh.add(mesh(cyl(0.06, 0.06, 0.12, 10), mat([P.walnut, P.mustard, P.cream, P.teakDark][i % 4], 'matte'), -1.6 + i * 0.45, 1.69, 0));
    this.root.add(sh);
    const menuTex = Tex.canvas('warkopMenu', 384, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2f2a28'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9a845'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#f3e6cf'; ctx.font = '800 30px Nunito, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('KUPI SEULANGA', w / 2, 50);
      ctx.font = '700 22px Nunito, system-ui, sans-serif'; ctx.textAlign = 'left';
      const rows: [string, string][] = [['Kopi Sanger', '12K'], ['Kopi Hitam', '8K'], ['Timphan', '5K'], ['Roti Selai Srikaya', '10K']];
      rows.forEach(([a, b], i) => { ctx.fillStyle = '#f3e6cf'; ctx.fillText(a, 30, 96 + i * 38); ctx.fillStyle = '#d9a845'; ctx.textAlign = 'right'; ctx.fillText(b, w - 30, 96 + i * 38); ctx.textAlign = 'left'; });
    });
    const mb = group(0.0, 2.15, -D / 2 + 0.03);
    mb.add(mesh(rbox(1.55, 1.05, 0.04, 0.02), mat(P.teakDark, 'wood'), 0, 0, 0));
    mb.add(mesh(plane(1.45, 0.95), pictureMat(menuTex, 0.15), 0, 0, 0.025, { shadow: false }));
    this.root.add(mb);
    // TV on the west wall showing a football match (generic pitch graphic)
    const tvTex = Tex.canvas('tvMatch', 256, 144, (ctx, w, h) => {
      ctx.fillStyle = '#3f8f4a'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#3a8445' : '#44994f'; ctx.fillRect(i * 32, 0, 32, h); }
      ctx.strokeStyle = '#e8f2e0'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, w - 20, h - 20); ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 10); ctx.stroke(); ctx.beginPath(); ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#d2504a'; for (let i = 0; i < 5; i++) ctx.fillRect(40 + i * 30, 40 + (i % 3) * 25, 5, 9);
      ctx.fillStyle = '#f7f3ec'; for (let i = 0; i < 5; i++) ctx.fillRect(70 + i * 28, 60 + (i % 2) * 30, 5, 9);
    });
    const tv = group(-W / 2 + 0.06, 2.1, 1.3, Math.PI / 2);
    tv.add(mesh(rbox(1.2, 0.72, 0.06, 0.02), mat(P.ink, 'gloss'), 0, 0, 0));
    tv.add(mesh(plane(1.1, 0.62), pictureMat(tvTex, 0.7), 0, 0, 0.035, { shadow: false }));
    this.root.add(tv);
    // framed photo of the founder's first stall (abstract art)
    const ph = F.pictureFrame(0.6, 0.42, 'sunset', P.teakDark); ph.position.set(-2.0, 2.0, -D / 2 + 0.03); this.root.add(ph);
    const ph2 = F.pictureFrame(0.4, 0.5, 'mosque', P.teakDark); ph2.position.set(-3.2, 2.0, -D / 2 + 0.03); this.root.add(ph2);

    // ---- tables: marble tops, wooden chairs & plastic stools ----
    const tables: [number, number][] = [[-3.4, -1.6], [-3.4, 1.0], [-0.9, -0.2], [1.4, 0.8], [3.7, 0.8], [-0.9, 2.2]];
    const seats: { x: number; z: number; yaw: number }[] = [];
    tables.forEach(([x, z], ti) => {
      const tb = group(x, 0, z);
      tb.add(mesh(rbox(0.9, 0.04, 0.9, 0.02), mat(P.offWhite, 'terrazzo'), 0, 0.74, 0));
      tb.add(mesh(rbox(0.8, 0.06, 0.8, 0.015), mat(P.teakDark, 'wood'), 0, 0.69, 0));
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tb.add(mesh(cyl(0.025, 0.02, 0.68, 8), mat(P.teakDark, 'wood'), sx * 0.36, 0.34, sz * 0.36));
      // napkin box + sugar
      tb.add(mesh(rbox(0.12, 0.08, 0.08, 0.01), mat(P.mustard, 'gloss'), 0.25, 0.8, -0.25));
      tb.add(mesh(lathe('sugarjar', [[0.001, 0], [0.04, 0], [0.045, 0.1], [0.02, 0.12], [0.001, 0.12]], 10), mat(P.glass, 'glass', { opacity: 0.5 }), -0.25, 0.76, -0.25, { shadow: false }));
      this.root.add(tb);
      this.col.box(x, z, 0.9, 0.9);
      const chairs: [number, number, number][] = [[0, -0.7, 0], [0, 0.7, Math.PI], [-0.7, 0, Math.PI / 2], [0.7, 0, -Math.PI / 2]];
      chairs.forEach(([dx, dz, ry], ci) => {
        if (ci === 3 && ti % 2 === 0) return;
        const c = (ti + ci) % 3 === 0 ? F.plasticStool([P.terracotta, P.teal, P.mustard][ci % 3]) : F.chair(P.teak, P.cream);
        c.position.set(x + dx, 0, z + dz); c.rotation.y = ry; this.root.add(c);
        this.col.circle(x + dx, z + dz, 0.17);
        seats.push({ x: x + dx, z: z + dz, yaw: ry });
      });
    });
    // coffee glasses on some tables
    for (const [x, z] of [[-3.3, 1.1], [-0.8, -0.3], [1.5, 0.7], [-1.0, -0.1]]) { const c = F.glassCup(0xc7956b, 0.1); c.position.set(x, 0.76, z); this.root.add(c); }

    // ---- ceiling fans (animated) & warm pendant lights ----
    const fans: THREE.Object3D[] = [];
    for (const [x, z] of [[-2.2, -0.2], [2.2, 0.4]]) {
      const f = group(x, 2.85, z);
      f.add(mesh(cyl(0.02, 0.02, 0.25, 6), mat(P.charcoal, 'metal'), 0, 0.12, 0));
      f.add(mesh(sphere(0.09, 12, 8), mat(P.charcoal, 'metal'), 0, 0, 0, { sy: 0.6 }));
      const blades = group();
      for (let i = 0; i < 3; i++) blades.add(mesh(rbox(0.7, 0.012, 0.13, 0.005), mat(P.teak, 'wood'), Math.cos(i * 2.094) * 0.38, -0.02, Math.sin(i * 2.094) * 0.38, { ry: -i * 2.094 }));
      f.add(blades); blades.userData.dynamic = true;
      this.root.add(f);
      fans.push(blades);
    }
    const pendants = [[-3.4, -1.6], [-3.4, 1.0], [-0.9, -0.2], [1.4, 0.8], [3.7, 0.8]].map(([x, z]) => { const p = F.pendantLamp(P.cream, 1.2); p.position.set(x, 3.1, z); this.root.add(p); return p; });
    for (const p of pendants) this.rig.practicals.push({ material: p.userData.shade, dayEmissive: 0.6, nightEmissive: 2.2 });
    if (g.rc.preset.practicalLights) for (const [x, z] of [[-2.2, 0], [2.0, -0.6]]) {
      const l = new THREE.PointLight(0xffc98a, 0, 9, 1.5); l.position.set(x, 2.4, z); this.three.add(l);
      this.rig.practicals.push({ light: l, dayIntensity: 2.0, nightIntensity: 5 });
    }
    this.rig.sunScale = 0.55;
    // plants near the entrance
    for (const x of [-4.4, 4.4]) { const p = F.potPlant('snake', 1.2, P.terracotta); p.position.set(x, 0, 3.1); this.root.add(p); this.col.circle(x, 3.1, 0.22); }
    const sg = signBoard('Kupi Seulanga', 'Sejak 1998', 2.2, 0.6, P.maroon, P.cream, P.mustard);
    sg.position.set(-2.4, 2.7, -D / 2 + 0.06); this.root.add(sg);
    void glow;

    this.onUpdate((dt) => { for (const f of fans) f.rotation.y += dt * (g.settings.reducedMotion ? 0.8 : 4); });

    // ---- NPCs ----
    this.addNpc({ id: 'bangJi', nameKey: 'npc.bangJi', look: NPC_LOOKS.bangJi, dialogue: 'bangJi', radius: 2.2, schedule: { default: { kind: 'stand', at: [2.6, -3.15], yaw: 0, anim: 'pour', altAnim: 'talk' } } });
    this.addNpc({ id: 'dimas', nameKey: 'npc.dimas', look: NPC_LOOKS.dimas, dialogue: 'dimas', schedule: {
      default: { kind: 'sit', at: [-0.9, 0.5], yaw: Math.PI, anim: 'sitDesk' },
      night: { kind: 'hidden' },
    } });
    this.addNpc({ id: 'student1w', nameKey: 'npc.student1', look: NPC_LOOKS.student1, dialogue: 'student1', schedule: { default: { kind: 'sit', at: [1.4, 0.1], yaw: 0, anim: 'sitDesk' }, night: { kind: 'hidden' } } });
    this.addNpc({ id: 'customer1w', nameKey: 'npc.customer1', look: NPC_LOOKS.customer1, dialogue: 'customer', schedule: { default: { kind: 'sit', at: [-3.4, 1.7], yaw: Math.PI, anim: 'sit' } } });
    this.addNpc({ id: 'waiter', nameKey: 'npc.bangJi', look: { ...NPC_LOOKS.student2, top: { color: P.maroon, accent: P.cream, sleeve: 'short', length: 0.05, pattern: 'apron' } }, dialogue: 'bangJi', schedule: {
      default: { kind: 'patrol', points: [[0.4, -1.4], [4.2, -1.4]], loop: false, wait: [1.5, 3], speed: 1.0 },
    } });

    // ---- interactions ----
    const freeSeats = seats.filter((s) => !(Math.abs(s.x + 0.9) < 0.1 && Math.abs(s.z - 0.5) < 0.1) && !(Math.abs(s.x - 1.4) < 0.1 && Math.abs(s.z - 0.1) < 0.1) && !(Math.abs(s.x + 3.4) < 0.1 && Math.abs(s.z - 1.7) < 0.1));
    freeSeats.forEach((s, i) => {
      const back = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      this.seat(`seat${i}`, s.x - back.x * 0.45, s.z - back.z * 0.45, 0.55, 'act.sit', {
        pos: new THREE.Vector3(s.x, 0, s.z), yaw: s.yaw, anim: 'sitDesk', exit: new THREE.Vector3(s.x - back.x * 0.65, 0, s.z - back.z * 0.65),
      });
    });
    this.interact('menu', 0, -2.4, 1.2, () => g.tr('act.menu'), () => g.monologue('say.menu'));
    this.portal('exit', 0, 3.2, 'act.exitWarkop', 'street', 'warkop', 'door', 1.6);
    this.spawns = { fromStreet: { x: 0, z: 2.8, yaw: Math.PI }, start: { x: 0, z: 2.6, yaw: Math.PI } };
  }
}
