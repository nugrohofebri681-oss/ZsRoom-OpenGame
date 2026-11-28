import * as THREE from 'three';
import { GameScene } from './base';
import { room } from '../assets/architecture';
import * as F from '../assets/furniture';
import { group, mesh, rbox } from '../rendering/geo';
import { mat } from '../rendering/materials';
import { P } from '../rendering/palette';
import { NPC_LOOKS } from '../characters/presets';
import type { Framing } from '../gameplay/camera';

// Family home: living room (west), dining (centre) and kitchen (east).
// Doors: bedroom (west wall) and front door (south wall → street).

export class HouseScene extends GameScene {
  readonly id = 'house';
  readonly locKey = 'loc.house';
  framing: Framing = { distance: 9.5, minDist: 5, maxDist: 12, pitch: 0.86, yaw: 0.45, fov: 40, lookHeight: 0.7, bounds: { minX: -2.6, maxX: 2.6, minZ: -1.6, maxZ: 1.6 } };

  protected build() {
    const g = this.game;
    const W = 8.4, D = 6.2;
    const { group: shell, cutaway } = room({
      w: W, d: D, h: 2.9,
      floor: { color: 0xeee4d6, surface: 'tile', tile: 1.3 },
      wall: 0xefe3cf, wainscot: 0xd9c7a8, trim: P.white,
      openings: [
        { wall: 'w', at: 1.6, width: 0.95, kind: 'door', leaf: 0xead8c4 },
        { wall: 's', at: 1.6, width: 1.0, kind: 'door', leaf: P.teak },
        { wall: 'n', at: -2.4, width: 1.4, kind: 'window', sill: 0.9 },
        { wall: 'n', at: 1.2, width: 1.2, kind: 'window', sill: 0.9 },
        { wall: 'e', at: 0.2, width: 1.2, kind: 'window', sill: 1.1, height: 1.0 },
      ],
      view: 'street',
    }, this.col);
    this.root.add(shell);
    this.cutaway = cutaway;
    this.col.bounds = { minX: -W / 2, maxX: W / 2, minZ: -D / 2, maxZ: D / 2 };

    // ---- Living area ----
    const tv = F.tvCabinet(1.7); tv.position.set(-2.4, 0, -2.82); this.root.add(tv);
    this.col.box(-2.4, -2.82, 1.7, 0.45);
    const so = F.sofa(2.1, P.sage); so.position.set(-2.4, 0, 0.35); so.rotation.y = Math.PI; this.root.add(so);
    this.col.box(-2.4, 0.35, 2.1, 0.9);
    const ct = F.coffeeTable(1.0, 0.55); ct.position.set(-2.4, 0, -1.0); this.root.add(ct);
    this.col.box(-2.4, -1.0, 1.0, 0.55);
    const rg = F.rug(2.6, 1.9, false, [P.cream, P.maroon, P.mustard]); rg.position.set(-2.4, 0, -0.9); this.root.add(rg);
    const mug = F.mug(P.maroon); mug.position.set(-2.2, 0.445, -1.05); this.root.add(mug);
    const bs = F.bookStack(3, 9); bs.position.set(-2.65, 0.445, -0.95); this.root.add(bs);
    const pl1 = F.potPlant('fern', 1.1, P.cream); pl1.position.set(-3.75, 0, -2.7); this.root.add(pl1); this.col.circle(-3.75, -2.7, 0.3);
    const pl2 = F.potPlant('monstera', 1.0); pl2.position.set(-0.9, 0, -2.75); this.root.add(pl2); this.col.circle(-0.9, -2.75, 0.25);
    const fr = F.pictureFrame(0.6, 0.45, 'family', P.walnut); fr.position.set(-4.185, 1.65, -0.6); fr.rotation.y = Math.PI / 2; this.root.add(fr);
    const fr2 = F.pictureFrame(0.4, 0.5, 'mosque', P.oak); fr2.position.set(-4.185, 1.65, 0.3); fr2.rotation.y = Math.PI / 2; this.root.add(fr2);
    const clock = F.wallClock(); clock.position.set(-0.2, 2.15, -3.09); this.root.add(clock);
    const shoes = F.shoeRack(); shoes.position.set(2.75, 0, 2.9); shoes.rotation.y = Math.PI; this.root.add(shoes); this.col.box(2.75, 2.9, 0.82, 0.32);
    const lamp1 = F.ceilingLamp(0xfff0d8); lamp1.position.set(-2.4, 2.9, -0.6); this.root.add(lamp1);

    // ---- Dining ----
    const dn = F.diningSet(4); dn.position.set(0.6, 0, -0.6); this.root.add(dn);
    this.col.box(0.6, -0.6, 1.4, 1.0);
    for (const [x, z] of [[0.27, 0.02], [0.93, 0.02], [0.27, -1.22], [0.93, -1.22]]) this.col.circle(x, z, 0.18);
    const pd1 = F.pendantLamp(P.cream, 0.9); pd1.position.set(0.3, 2.9, -0.6); this.root.add(pd1);
    const pd2 = F.pendantLamp(P.cream, 0.9); pd2.position.set(0.9, 2.9, -0.6); this.root.add(pd2);

    // ---- Kitchen (east) ----
    const kc = F.kitchenCounter(3.0); kc.position.set(3.85, 0, -1.4); kc.rotation.y = -Math.PI / 2; this.root.add(kc);
    this.col.box(3.86, -1.4, 0.62, 3.0);
    const fg = F.fridge(P.mint); fg.position.set(3.82, 0, 1.25); fg.rotation.y = -Math.PI / 2; this.root.add(fg);
    this.col.box(3.82, 1.25, 0.68, 0.68);
    const bin = group(3.9, 0, 2.3); bin.add(mesh(rbox(0.3, 0.45, 0.3, 0.06), mat(P.sageDeep, 'gloss'), 0, 0.225, 0)); this.root.add(bin); this.col.circle(3.9, 2.3, 0.2);
    // doors
    // doormat
    const dm = F.rug(0.9, 0.5, false, [P.rattan, P.teakDark, P.cream]); dm.position.set(1.6, 0, 2.7); this.root.add(dm);

    // ---- lighting ----
    if (g.rc.preset.practicalLights) {
      for (const [x, z, i] of [[-2.4, -0.6, 4], [0.6, -0.6, 3.5], [3.0, -1.4, 2.5]] as const) {
        const l = new THREE.PointLight(0xffd9a8, 0, 7, 1.6); l.position.set(x, 2.3, z); this.three.add(l);
        this.rig.practicals.push({ light: l, dayIntensity: 0.6, nightIntensity: i });
      }
    }
    for (const m of [lamp1.userData.shade, pd1.userData.shade, pd2.userData.shade]) this.rig.practicals.push({ material: m, dayEmissive: 0.4, nightEmissive: 2.0 });
    this.rig.sunScale = 0.65;

    // ---- clock hands follow game time ----
    const hands = clock.userData.hands as { h: THREE.Mesh; m: THREE.Mesh };
    this.onUpdate(() => {
      const m = g.state.minutes;
      hands.m.rotation.z = -((m % 60) / 60) * Math.PI * 2;
      hands.h.rotation.z = -((m / 60) % 12 / 12) * Math.PI * 2;
    });

    // ---- NPC: Mak ----
    this.addNpc({
      id: 'mak', nameKey: 'npc.mak', look: NPC_LOOKS.mak, dialogue: 'mak',
      schedule: {
        default: { kind: 'stand', at: [3.1, -1.5], yaw: Math.PI / 2, anim: 'idle', altAnim: 'interact' },
        evening: { kind: 'sit', at: [0.27, 0.0], yaw: Math.PI, anim: 'sitDesk' },
        night: { kind: 'sit', at: [-2.8, 0.42], yaw: Math.PI, anim: 'sit' },
      },
    });

    // ---- interactions ----
    const tr = (k: string) => g.tr(k);
    this.seat('sofa', -2.4, -0.3, 1.0, 'act.sofa', { pos: new THREE.Vector3(-2.0, 0, 0.42), yaw: Math.PI, anim: 'sit', exit: new THREE.Vector3(-2.0, 0, -0.35) });
    this.interact('tv', -2.4, -2.2, 0.9, () => tr('act.tv'), () => g.monologue('say.tv'));
    this.interact('fridge', 3.2, 1.25, 0.9, () => tr('act.fridge'), () => { g.playerChar.playOnce('interact'); g.sfx('door'); return g.monologue('say.fridge'); });
    this.interact('table', 0.6, 0.35, 0.8, () => tr('act.table'), () => g.monologue('say.table'));
    this.seat('dining', 0.0, -0.6, 0.6, 'act.sit', { pos: new THREE.Vector3(-0.2, 0, -0.6), yaw: Math.PI / 2, anim: 'sitDesk', exit: new THREE.Vector3(-0.7, 0, -0.6) });
    this.interact('clock', -0.2, -2.5, 0.9, () => tr('act.clock'), () => g.monologue('say.clock', { time: formatTime(g.state.minutes) }));
    this.interact('shoes', 2.75, 2.35, 0.7, () => tr('act.shoes'), () => g.monologue('say.shoes'));
    this.portal('toBedroom', -3.75, 1.6, 'act.toBedroom', 'bedroom', 'fromHouse');
    this.interact('front', 1.6, 2.65, 1.0, () => tr('act.goOut'), async () => {
      if (g.state.outfit.endsWith('_home') && !g.flags.outfit_hint) {
        g.flags.outfit_hint = true;
        await g.monologue('say.outfitHint');
        return;
      }
      g.goTo('street', 'home');
    }, undefined, 4);

    this.spawns = {
      fromBedroom: { x: -3.6, z: 1.6, yaw: Math.PI / 2 },
      fromStreet: { x: 1.6, z: 2.3, yaw: Math.PI },
      start: { x: 0, z: 1.5, yaw: Math.PI },
    };
  }
}

function formatTime(m: number) {
  const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60);
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
