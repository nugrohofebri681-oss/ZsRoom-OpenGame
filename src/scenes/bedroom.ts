import * as THREE from 'three';
import { GameScene } from './base';
import { room } from '../assets/architecture';
import * as F from '../assets/furniture';
import { blob, group, mesh, rbox, plane, cyl } from '../rendering/geo';
import { mat, pictureMat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { Tex } from '../rendering/textures';
import type { Framing } from '../gameplay/camera';

// HERO ENVIRONMENT — Zila's bedroom (the art benchmark for the project).
// Layout (x→east, z→south/camera): window+desk on the north wall, bed with
// headboard on the west wall, wardrobe and door on the east wall, vanity on
// the north-west, rug, cat bed and plants in the open floor.

export class BedroomScene extends GameScene {
  readonly id = 'bedroom';
  readonly locKey = 'loc.bedroom';
  framing: Framing = { distance: 7.2, minDist: 4.2, maxDist: 9.5, pitch: 0.84, yaw: 0.62, fov: 40, lookHeight: 0.75, bounds: { minX: -1.3, maxX: 1.3, minZ: -0.9, maxZ: 1.0 } };
  private curtainOpen = true;

  protected build() {
    const g = this.game;
    const W = 4.6, D = 4.0;
    const { group: shell, cutaway, windows } = room({
      w: W, d: D, h: 2.75,
      floor: { color: P.oak, surface: 'planks', repeat: 3 },
      wall: 0xf1e4d6, wainscot: 0xe7cfc4, trim: P.white,
      openings: [
        { wall: 'n', at: 0.9, width: 1.5, kind: 'window', sill: 0.86, height: 1.35 },
        { wall: 'e', at: 1.3, width: 0.95, kind: 'door', leaf: 0xead8c4 },
      ],
    }, this.col);
    this.root.add(shell);
    this.cutaway = cutaway;
    this.col.bounds = { minX: -W / 2, maxX: W / 2, minZ: -D / 2, maxZ: D / 2 };
    const viewMat = windows[0].userData.viewMat as THREE.MeshBasicMaterial;

    // --- Bed (west wall) ---
    const bed = F.bed(1.45, 2.0, { frame: P.oak, sheet: P.white, duvet: P.blush, accent: P.sage, throwC: P.maroon });
    bed.position.set(-1.28, 0, 0.25); bed.rotation.y = Math.PI / 2;
    this.root.add(bed);
    this.col.box(-1.28, 0.25, 2.06, 1.5);
    const ns = F.nightstand(); ns.position.set(-2.0, 0, -0.85); ns.rotation.y = Math.PI / 2; this.root.add(ns);
    this.col.box(-2.0, -0.85, 0.42, 0.48);
    const lamp = F.tableLamp(0xf6e1c0); lamp.position.set(-2.02, 0.57, -0.95); this.root.add(lamp);
    const phone = F.phone(P.maroon); phone.position.set(-1.92, 0.575, -0.7); phone.rotation.y = 0.4; this.root.add(phone);
    const sb = F.bookStack(2, 5); sb.position.set(-2.0, 0.57, -0.72); sb.scale.setScalar(0.8); this.root.add(sb);

    // wall shelf + frames above the bed
    const shelf = F.wallShelf(1.1); shelf.position.set(-2.2, 1.85, 0.25); shelf.rotation.y = Math.PI / 2; this.root.add(shelf);
    const br = F.bookRow(7, 11, 0.42); br.position.set(-2.22, 1.865, 0.0); br.rotation.y = Math.PI / 2; this.root.add(br);
    const suc = F.potPlant('succulent'); suc.position.set(-2.2, 1.865, 0.55); this.root.add(suc);
    const fr1 = F.pictureFrame(0.42, 0.32, 'sunset', P.oak); fr1.position.set(-2.285, 1.42, -0.15); fr1.rotation.y = Math.PI / 2; this.root.add(fr1);
    const fr2 = F.pictureFrame(0.3, 0.38, 'leaf', P.white); fr2.position.set(-2.285, 1.42, 0.55); fr2.rotation.y = Math.PI / 2; this.root.add(fr2);
    // fairy-light garland along the headboard wall (warm emissive beads)
    const bulbM = F.lampGlow(0xffd59a);
    const garland = group();
    for (let i = 0; i < 14; i++) {
      const z = -0.6 + i * 0.13;
      const y = 2.32 - Math.sin((i / 13) * Math.PI) * 0.18;
      garland.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), bulbM, -2.27, y, z, { shadow: false }));
    }
    this.root.add(garland);

    // --- Desk under the window (north wall) ---
    const desk = F.desk(1.25, 0.6, P.oak); desk.position.set(0.9, 0, -1.68); this.root.add(desk);
    this.col.box(0.9, -1.68, 1.25, 0.62);
    const chair = F.chair(P.oakLight, P.dustyRose); chair.position.set(0.85, 0, -1.08); chair.rotation.y = Math.PI; this.root.add(chair);
    this.col.circle(0.85, -1.05, 0.18);
    const screenTex = Tex.canvas('laptopScreen', 256, 160, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f2c6a0'); gr.addColorStop(1, '#a8c8d8');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(18, 18, w * 0.55, h - 36);
      ctx.fillStyle = '#7e2e36'; ctx.fillRect(28, 30, w * 0.4, 8);
      ctx.fillStyle = '#9b958c'; for (let i = 0; i < 6; i++) ctx.fillRect(28, 48 + i * 12, w * (0.3 + (i % 3) * 0.06), 5);
      ctx.fillStyle = '#5fa8a0'; ctx.beginPath(); ctx.arc(w * 0.8, h * 0.4, 22, 0, Math.PI * 2); ctx.fill();
    });
    const lap = F.laptop(true, screenTex); lap.position.set(0.85, 0.76, -1.72); this.root.add(lap);
    const bs = F.bookStack(4, 2); bs.position.set(0.42, 0.76, -1.78); this.root.add(bs);
    const nb = F.notebook(P.sage); nb.position.set(1.2, 0.76, -1.55); nb.rotation.y = -0.35; this.root.add(nb);
    const mg = F.mug(P.cream); mg.position.set(0.48, 0.76, -1.48); this.root.add(mg);
    const bq = F.bouquet(P.flowerPink); bq.position.set(1.36, 0.76, -1.82); this.root.add(bq);
    const deskLamp = F.tableLamp(P.white); deskLamp.position.set(0.32, 0.76, -1.88); deskLamp.scale.setScalar(0.75); this.root.add(deskLamp);
    const curt = F.curtains(1.5, 2.3, P.blush); curt.position.set(0.9, 0, -1.9); this.root.add(curt);
    const panels = curt.userData.panels as THREE.Mesh[];

    // --- Vanity (north-west) ---
    const van = F.vanity(); van.position.set(-0.95, 0, -1.76); this.root.add(van);
    this.col.box(-0.95, -1.76, 0.92, 0.44);
    const vst = F.stool(P.white, P.blush); vst.position.set(-0.95, 0, -1.3); vst.scale.setScalar(0.85); this.root.add(vst);
    this.col.circle(-0.95, -1.3, 0.15);

    // --- Wardrobe (east wall) ---
    const wr = F.wardrobe(1.15, 2.05, 0xead8c4); wr.position.set(1.98, 0, -0.35); wr.rotation.y = -Math.PI / 2; this.root.add(wr);
    this.col.box(2.0, -0.35, 0.6, 1.18);
    // full-length mirror leaning next to the door
    const lm = group(2.18, 0, 0.55, -Math.PI / 2 + 0.25);
    lm.add(mesh(rbox(0.5, 1.5, 0.04, 0.02), mat(P.oak, 'wood'), 0, 0.78, 0, { rx: -0.08 }));
    lm.add(mesh(plane(0.42, 1.4), mat(0xdfe9ee, 'gloss', { roughness: 0.05, metalness: 0.9 }), 0, 0.78, 0.022, { rx: -0.08, shadow: false }));
    this.root.add(lm);
    this.col.box(2.15, 0.55, 0.2, 0.55);
    // door leaf (opens inward when you leave)
    // light switch
    const sw = group(2.29, 1.2, 0.68, -Math.PI / 2);
    sw.add(mesh(rbox(0.08, 0.12, 0.02, 0.005), mat(P.white, 'gloss'), 0, 0, 0));
    const toggle = mesh(rbox(0.03, 0.05, 0.015, 0.004), mat(P.offWhite, 'gloss'), 0, 0, 0.012);
    sw.add(toggle); sw.userData.dynamic = true; this.root.add(sw);

    // --- Floor life ---
    const rg = F.rug(2.0, 1.6, true, [P.cream, P.dustyRose, P.sage]); rg.position.set(0.45, 0, 0.55); this.root.add(rg);
    const rg2 = F.rug(1.0, 0.6, false, [P.sage, P.cream, P.mustard]); rg2.position.set(-1.25, 0, 1.45); this.root.add(rg2);
    const cb = F.catBed(); cb.position.set(1.55, 0, 1.45); this.root.add(cb);
    const mon = F.potPlant('monstera', 1.1); mon.position.set(1.95, 0, -1.65); this.root.add(mon); this.col.circle(1.95, -1.65, 0.22);
    const snake = F.potPlant('snake', 1, P.cream); snake.position.set(-2.0, 0, 1.68); this.root.add(snake); this.col.circle(-2.0, 1.68, 0.18);
    const bk = F.basket(); bk.position.set(-0.25, 0, 1.75); this.root.add(bk); this.col.circle(-0.25, 1.75, 0.2);
    const pm = F.prayerMat(); pm.position.set(0.55, 0.0, 1.62); pm.rotation.y = Math.PI / 2; pm.scale.set(0.95, 1, 0.75); this.root.add(pm);
    const fr3 = F.pictureFrame(0.5, 0.36, 'mosque', P.walnut); fr3.position.set(-0.95, 2.18, -1.985); this.root.add(fr3);
    const fr4 = F.pictureFrame(0.28, 0.22, 'family', P.oak); fr4.position.set(-1.98, 0.7, -0.98); fr4.rotation.set(-0.15, Math.PI / 2 + 0.3, 0, 'YXZ'); fr4.scale.setScalar(0.7); this.root.add(fr4);
    // AC unit on the wall above the wardrobe side
    const ac = group(-0.2, 2.35, -1.94);
    ac.add(mesh(rbox(0.85, 0.28, 0.2, 0.06), mat(P.white, 'gloss', { roughness: 0.4 }), 0, 0, 0));
    ac.add(mesh(rbox(0.75, 0.03, 0.02, 0.01), mat(P.greyWarm, 'matte'), 0, -0.09, 0.1));
    this.root.add(ac);

    // --- Lighting: ceiling lamp + bedside lamp + desk lamp ---
    const cl = F.ceilingLamp(0xfff0d8); cl.position.set(0.1, 2.75, 0.1); this.root.add(cl);
    const lightsOn = () => !!g.state.lightsOn.bedroom;
    const pr = g.rc.preset;
    if (pr.practicalLights) {
      const pl = new THREE.PointLight(0xffd9a8, 0, 7, 1.6);
      pl.position.set(0.1, 2.3, 0.1);
      this.three.add(pl);
      this.rig.practicals.push({ light: pl, dayIntensity: 2.0, nightIntensity: 5.5, on: lightsOn });
      const bl = new THREE.PointLight(0xffb870, 0, 3.2, 1.8);
      bl.position.set(-2.0, 1.0, -0.95);
      this.three.add(bl);
      this.rig.practicals.push({ light: bl, dayIntensity: 0, nightIntensity: 2.6 });
    }
    this.rig.practicals.push({ material: cl.userData.shade, dayEmissive: 0.6, nightEmissive: 2.2, on: lightsOn });
    this.rig.practicals.push({ material: lamp.userData.shade, dayEmissive: 0.15, nightEmissive: 1.8 });
    this.rig.practicals.push({ material: deskLamp.userData.shade, dayEmissive: 0.1, nightEmissive: 1.0 });
    this.rig.practicals.push({ material: bulbM, dayEmissive: 0.4, nightEmissive: 2.4 });
    this.rig.sunScale = 0.6;

    // --- Cat ---
    this.addCat('oyen', 1.4, 1.2, { x0: -0.3, x1: 1.9, z0: -0.7, z1: 1.8 }, { fur: P.orange, accent: P.white, stripes: true });

    // --- Spawns ---
    this.spawns = {
      start: { x: 0.2, z: 0.2, yaw: Math.PI * 0.25 },
      fromHouse: { x: 1.75, z: 1.3, yaw: -Math.PI / 2 },
      menu: { x: -1.0, z: 1.2, yaw: 0 },
      menuFocus: { x: -0.2, z: 0.1, yaw: 0 },
    };
    this.roomCenter.set(0, 0, 0);

    // --- Interactions ---
    const tr = (k: string) => g.tr(k);
    this.seat('bed-sit', -0.9, 1.25, 0.9, 'act.sitBed', { pos: new THREE.Vector3(-0.85, 0, 1.12), yaw: 0, anim: 'sit', exit: new THREE.Vector3(-0.85, 0, 1.55) });
    this.interact('bed-lie', -1.6, 1.25, 0.8, () => tr('act.lieBed'), async () => {
      g.player.sitOn({ pos: new THREE.Vector3(-0.42, 0, 0.3), yaw: Math.PI / 2, anim: 'lie', exit: new THREE.Vector3(-0.85, 0, 1.45), height: 0.48 });
      const c = await g.withLock(() => g.say(null, 'bed.q', ['bed.rest', 'bed.nap', 'bed.sleep', 'bed.cancel']));
      if (c === 1 || c === 2) {
        await g.ui.fade(true, c === 1 ? '…' : '☾');
        g.skipTime(c === 1 ? 16 * 60 + 45 : 6 * 60 + 30);
        await new Promise((r) => setTimeout(r, 700));
        await g.ui.fade(false);
        g.toast(tr(c === 1 ? 'bed.napped' : 'bed.slept'));
        g.saveNow();
      } else if (c === 3) g.player.standUp();
    }, () => !g.player.seat);
    this.seat('desk', 0.85, -1.0, 0.75, 'act.sitDesk', { pos: new THREE.Vector3(0.85, 0, -1.02), yaw: Math.PI, anim: 'sitDesk', exit: new THREE.Vector3(0.85, 0, -0.45) });
    this.interact('laptop', 0.75, -1.25, 0.85, () => tr('act.laptop'), async () => {
      g.playerChar.playOnce('interact');
      const c = await g.withLock(() => g.say('npc.me', 'say.laptop', ['laptop.sabang', 'laptop.work', 'bed.cancel']));
      if (c === 0) { g.flags.saw_sabang = true; await g.monologue('say.laptop.sabang'); }
      if (c === 1) { g.skipTime(g.state.minutes + 45); await g.monologue('say.laptop.work'); }
    }, undefined, 2);
    this.interact('books', 0.3, -1.3, 0.75, () => tr('act.books'), () => { g.playerChar.playOnce('interact'); return g.monologue('say.books'); });
    this.interact('bouquet', 1.4, -1.3, 0.8, () => tr('act.bouquet'), () => { g.playerChar.playOnce('interact'); return g.monologue('say.bouquet'); }, undefined, 2);
    this.interact('curtains', 0.05, -1.45, 0.75, () => tr(this.curtainOpen ? 'act.curtainClose' : 'act.curtainOpen'), () => {
      this.curtainOpen = !this.curtainOpen; g.sfx('curtain'); g.playerChar.playOnce('interact');
    });
    this.interact('mirror', -0.95, -1.15, 0.75, () => tr('act.mirror'), () => g.monologue('say.mirror'));
    this.interact('frame', -1.75, -0.8, 0.8, () => tr('act.frame'), () => g.monologue('say.frame'));
    this.interact('wardrobe', 1.45, -0.35, 0.9, () => tr('act.wardrobe'), () => { g.sfx('door'); return g.openWardrobe(); }, undefined, 2);
    this.interact('prayer', 0.55, 1.45, 0.6, () => tr('act.prayer'), () => g.monologue('say.prayer'));
    this.interact('switch', 1.95, 0.7, 0.7, () => tr(g.state.lightsOn.bedroom ? 'act.lightOff' : 'act.lightOn'), () => {
      g.state.lightsOn.bedroom = !g.state.lightsOn.bedroom; g.sfx('switch'); g.playerChar.playOnce('interact');
    }, undefined, 3);
    this.portal('door', 1.95, 1.3, 'act.door', 'house', 'fromBedroom');

    // --- Ambient animation ---
    this.onUpdate((dt, t) => {
      // curtains: sway with the breeze, slide open/closed
      const w = curt.userData.w as number;
      for (const p of panels) {
        const side = p.userData.side as number;
        const targetX = side * (this.curtainOpen ? w / 2 - w * 0.08 : w * 0.17);
        p.position.x += (targetX - p.position.x) * (1 - Math.exp(-dt * 4));
        p.scale.x += ((this.curtainOpen ? 0.62 : 1.05) - p.scale.x) * (1 - Math.exp(-dt * 4));
        p.rotation.x = Math.sin(t * 1.3 + side) * 0.03 * (g.settings.reducedMotion ? 0 : 1);
      }
      toggle.rotation.x = g.state.lightsOn.bedroom ? -0.3 : 0.3;
      // dim the window view and daylight when curtains are closed or it is night
      const n = this.rig.night;
      viewMat.color.setRGB(1 - n * 0.75, 1 - n * 0.7, 1 - n * 0.45);
      this.rig.sunScale = this.curtainOpen ? 0.6 : 0.25;
      // fairy lights twinkle softly
      bulbM.emissiveIntensity *= 0.92 + Math.sin(t * 2.1) * 0.08;
    });
    void blob; void cyl; void pictureMat;
  }

  menuPose() {
    this.game.player.sitOn({ pos: new THREE.Vector3(-0.85, 0, 1.12), yaw: 0.2, anim: 'sit', exit: new THREE.Vector3(-0.85, 0, 1.55) });
    const c = this.cats[0];
    if (c) { c.place(-0.1, 1.5, -2.4); c.state = 'sit'; }
  }
}
