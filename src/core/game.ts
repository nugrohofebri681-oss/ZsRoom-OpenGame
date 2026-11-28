import * as THREE from 'three';
import { RenderContext, detectQuality, type Quality } from '../rendering/renderer';
import { FollowCamera } from '../gameplay/camera';
import { Input } from './input';
import { UI } from '../ui/ui';
import { audio } from '../audio/audio';
import { bus } from './events';
import { ITEMS, newGameState, type GameState, type Settings } from './state';
import { loadGame, saveGame, hasSave, loadSettings, saveSettings } from '../save/save';
import { Character } from '../characters/character';
import { OUTFITS, protagonistAppearance } from '../characters/presets';
import { PlayerController } from '../gameplay/player';
import { MINUTES_PER_SECOND, formatClock, periodOf } from '../world/time';
import { setLang, t } from '../localization/strings';
import type { GameScene, Interactable } from '../scenes/base';
import type { Npc } from '../npc/npc';
import { runDialogue } from '../dialogue/scripts';

export type SceneFactory = (g: Game) => GameScene;
export type Phase = 'loading' | 'menu' | 'playing' | 'transition';

/** Central orchestrator: loop, scenes, state, and the API used by scenes/dialogue. */
export class Game {
  readonly rc: RenderContext;
  readonly camera: FollowCamera;
  readonly input: Input;
  readonly ui: UI;
  settings: Settings;
  state: GameState;
  scene!: GameScene;
  playerChar!: Character;
  player!: PlayerController;
  phase: Phase = 'loading';
  private clock = new THREE.Clock();
  private focused: Interactable | null = null;
  private busy = false; // dialogue / modal in progress
  private autosaveT = 0;
  private factories: Record<string, SceneFactory> = {};
  private menuOrbit = 0;
  private arrivedAt = 0;
  private heldBasis: { fwd: THREE.Vector3; right: THREE.Vector3 } | null = null;
  stats = { frames: 0, drawCalls: 0, triangles: 0, sceneLoads: 0, lastLoadMs: 0, errors: 0, heap: 0 };

  constructor(canvas: HTMLCanvasElement, factories: Record<string, SceneFactory>) {
    this.factories = factories;
    this.settings = loadSettings(detectQuality());
    const qp = new URLSearchParams(location.search).get('quality');
    if (qp === 'low' || qp === 'medium' || qp === 'high') this.settings.quality = qp;
    setLang(this.settings.lang);
    this.rc = new RenderContext(canvas, this.settings.quality);
    this.camera = new FollowCamera(innerWidth / innerHeight);
    this.ui = new UI();
    this.ui.onClick = () => this.sfx('click');
    this.input = new Input(this.ui.joy, this.ui.knob, canvas);
    this.state = newGameState('f');
    audio.setVolumes(this.settings);
    addEventListener('resize', () => this.rc.resize());
    this.bindInput();
    this.bindBus();
    const unlock = () => audio.unlock();
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  }

  // ------------------------------------------------------------------ API
  get flags() { return this.state.flags; }
  tr(key: string, vars?: Record<string, string | number>) { return t(key, vars); }
  sfx(name: string) { audio.play(name); }
  toast(text: string, kind: 'info' | 'quest' = 'info') { this.ui.toast(text, kind); }
  get period() { return periodOf(this.state.minutes); }

  addMoney(n: number) { this.state.money = Math.max(0, this.state.money + n); this.ui.setMoney(this.state.money); }
  addItem(id: string, qty = 1) {
    this.state.inventory[id] = (this.state.inventory[id] ?? 0) + qty;
    if (this.state.inventory[id] <= 0) delete this.state.inventory[id];
    if (qty > 0) bus.emit('item:add', { id, qty });
  }
  has(id: string) { return (this.state.inventory[id] ?? 0) > 0; }

  setQuest(key: string | null, announce = true) {
    const prev = this.state.flags.quest as string | undefined;
    this.state.flags.quest = key ?? '';
    this.ui.setQuest(key ? t(key) : null);
    if (announce && key && key !== prev) { this.toast(t('toast.quest', { q: t(key) }), 'quest'); this.sfx('quest'); }
  }
  completeQuest(key: string) { this.toast(t('toast.questDone', { q: t(key) }), 'quest'); this.sfx('quest'); }

  async say(speakerKey: string | null, textKey: string, choiceKeys: string[] = [], vars?: Record<string, string | number>) {
    const isMe = speakerKey === 'npc.me';
    const speaker = speakerKey ? (isMe ? (this.state.gender === 'f' ? 'Zila' : 'Rafi') : t(speakerKey)) : null;
    this.sfx('talk');
    return this.ui.say(speaker, t(textKey, vars), choiceKeys.map((k) => t(k)));
  }
  async monologue(textKey: string, vars?: Record<string, string | number>) {
    await this.withLock(() => this.say('npc.me', textKey, [], vars));
  }
  /** Run an async UI flow while the player is locked. */
  async withLock<T>(f: () => Promise<T>): Promise<T> {
    this.busy = true; this.player.locked = true; this.input.reset();
    try { return await f(); } finally { this.busy = false; this.player.locked = false; }
  }

  async talkTo(n: Npc) {
    this.player.facePoint(n.pos);
    n.talk(this.player.pos);
    await this.withLock(() => runDialogue(this, n.def.dialogue, n));
    n.endTalk();
  }

  openShop(titleKey: string, items: string[]) {
    return this.withLock(() => new Promise<void>((resolve) => {
      this.ui.shop(t(titleKey), items, () => this.state.money, (id) => {
        const it = ITEMS[id];
        if (this.state.money < it.price) { this.toast(t('shop.nomoney')); return false; }
        this.addMoney(-it.price); this.addItem(id); this.sfx('coin');
        this.toast(t('shop.bought', { item: t(it.nameKey) }));
        bus.emit('flag:set', { key: `bought_${id}`, value: true });
        return true;
      }, resolve);
    }));
  }

  openWardrobe() {
    const g = this.state.gender;
    return this.withLock(() => new Promise<void>((resolve) => {
      const list = OUTFITS[g].map((o) => { const a = o.apply(protagonistAppearance(g, o.id)); return { id: o.id, name: t(o.nameKey), swatch: [a.hair === 'hijab' ? a.hijabColor ?? a.top.color : a.hairColor, a.top.color, a.bottom.color, a.shoes] }; });
      this.ui.wardrobe(list, this.state.outfit, (id) => {
        this.state.outfit = id;
        this.playerChar.setAppearance(protagonistAppearance(g, id));
        this.playerChar.playOnce('interact');
        this.sfx('cloth');
      }, resolve);
    }));
  }

  openInventory() {
    if (this.busy || this.phase !== 'playing') return;
    this.withLock(() => new Promise<void>((resolve) => {
      this.ui.inventory(this.state.inventory, this.state.money, (id) => {
        this.addItem(id, -1);
        this.playerChar.playOnce('interact');
        this.sfx('pickup');
        this.toast(t('use.eat', { item: t(ITEMS[id].nameKey) }));
      }, resolve);
    }));
  }

  skipTime(toMinutes: number) {
    let m = toMinutes;
    if (m <= this.state.minutes) { m += 1440; this.state.day++; }
    this.state.minutes = m % 1440;
  }

  // ------------------------------------------------------------------ lifecycle
  async boot() {
    this.ui.bootProgress(0.3);
    // let the loading screen paint (and headless harnesses attach) before the heavy first build
    await new Promise((r) => setTimeout(r, 300));
    await this.loadScene('bedroom', 'menu', true);
    this.ui.bootProgress(1);
    this.ui.bootDone();
    this.showMenu();
    this.clock.start();
    this.rc.renderer.setAnimationLoop(() => this.frame());
  }

  showMenu(recovered = false) {
    this.phase = 'menu';
    this.ui.showHud(false);
    this.ui.setPrompt(null, false);
    // Menu backdrop: the bedroom at golden hour with a slow orbit.
    this.state.minutes = 17 * 60 + 10;
    this.scene.menuPose?.();
    this.ui.showMenu({
      hasSave: hasSave(),
      recovered,
      onNew: (g) => this.newGame(g),
      onContinue: () => this.continueGame(),
      onSettings: () => this.openSettings(false),
      onLang: () => { this.settings.lang = this.settings.lang === 'id' ? 'en' : 'id'; this.applySettings(); this.showMenu(); },
    });
  }

  async newGame(gender: 'f' | 'm') {
    audio.unlock();
    this.state = newGameState(gender);
    this.ui.hideMenu();
    await this.loadScene('bedroom', 'start');
    this.startPlaying();
    setTimeout(() => {
      this.toast(t('intro.1'), 'info');
      setTimeout(() => this.toast(t('intro.2'), 'info'), 3400);
      this.ui.hint(t(this.input.touchMode ? 'hint.touch' : 'hint.desktop'), 11000);
    }, 600);
  }

  async continueGame() {
    audio.unlock();
    const { state } = loadGame();
    if (!state) { this.newGame('f'); return; }
    this.state = state;
    this.ui.hideMenu();
    await this.loadScene(state.scene, state.spawn, false, state.pos ?? undefined);
    this.startPlaying();
  }

  private startPlaying() {
    this.phase = 'playing';
    this.ui.showHud(true);
    this.ui.setMoney(this.state.money);
    const q = this.state.flags.quest as string | undefined;
    this.ui.setQuest(q ? t(q) : null);
    this.saveNow();
  }

  saveNow() {
    if (this.phase !== 'playing' && this.phase !== 'transition') return false;
    this.state.scene = this.scene.id;
    this.state.pos = { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw };
    return saveGame(this.state);
  }

  async goTo(sceneId: string, spawn: string, sound = 'door') {
    if (this.phase === 'transition') return;
    this.sfx(sound);
    this.phase = 'transition';
    this.player.locked = true;
    await this.ui.fade(true, t(this.factories[sceneId] ? this.locKeyFor(sceneId) : ''));
    await this.loadScene(sceneId, spawn);
    this.phase = 'playing';
    this.player.locked = false;
    this.state.spawn = spawn;
    this.saveNow();
    await this.ui.fade(false);
  }

  private locKeyFor(id: string) {
    return ({ bedroom: this.state.gender === 'f' ? 'loc.bedroom' : 'loc.bedroomM', house: 'loc.house', street: 'loc.street', store: 'loc.store', warkop: 'loc.warkop' } as Record<string, string>)[id] ?? '';
  }

  async loadScene(id: string, spawn: string, menu = false, pos?: { x: number; z: number; yaw: number }) {
    const t0 = performance.now();
    const prevPhase = this.phase;
    this.phase = prevPhase === 'menu' || menu ? this.phase : 'transition';
    if (this.scene) { if (this.playerChar) this.playerChar.root.parent?.remove(this.playerChar.root); this.scene.dispose(); }
    const f = this.factories[id] ?? this.factories.bedroom;
    const scene = f(this);
    this.scene = scene;
    // Player character (rebuilt per scene so outfits/gender always match state)
    if (!this.playerChar) {
      this.playerChar = new Character(protagonistAppearance(this.state.gender, this.state.outfit), 'player');
      this.player = new PlayerController(this.playerChar, scene.col);
    } else {
      this.playerChar.setAppearance(protagonistAppearance(this.state.gender, this.state.outfit));
      this.player.col = scene.col;
    }
    scene.init();
    scene.three.add(this.playerChar.root);
    const sp = pos ?? scene.spawns[spawn] ?? Object.values(scene.spawns)[0];
    this.player.place(sp.x, sp.z, sp.yaw);
    this.player.surface = scene.surface;
    this.camera.setFraming({ ...scene.framing, yaw: scene.framing.yaw }, this.player.pos, true);
    this.ui.setLocation(t(this.locKeyFor(id)));
    audio.setAmbience(scene.ambience);
    this.focused = null;
    this.arrivedAt = performance.now(); // avoid bouncing straight back through the portal you arrived at
    this.stats.sceneLoads++;
    this.stats.lastLoadMs = Math.round(performance.now() - t0);
    // prime: one update so the first frame is correct
    scene.update(0);
    this.rc.renderer.compile(scene.three, this.camera.cam);
    bus.emit('scene:enter', { id });
  }

  openSettings(inGame: boolean) {
    const s = { ...this.settings };
    const done = () => { this.busy = false; if (this.player) this.player.locked = false; };
    this.busy = true; if (this.player) this.player.locked = true;
    this.ui.settings(s, (ns) => { this.settings = ns; this.applySettings(); }, done, inGame ? {
      title: t('pause.title'),
      onSave: () => this.saveNow(),
      onMenu: async () => { this.saveNow(); await this.ui.fade(true); await this.loadScene('bedroom', 'menu', true); this.showMenu(); await this.ui.fade(false); },
    } : undefined);
  }

  applySettings() {
    const s = this.settings;
    setLang(s.lang);
    audio.setVolumes(s);
    if (s.quality !== this.rc.quality) {
      this.rc.setQuality(s.quality as Quality);
      // rebuild the current scene so shadows/density/lights follow the preset
      if (this.scene && this.phase === 'playing') {
        const p = { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.yaw };
        this.loadScene(this.scene.id, this.state.spawn, false, p).then(() => { this.phase = 'playing'; });
      }
    }
    saveSettings(s);
    if (this.phase === 'playing') this.ui.setLocation(t(this.locKeyFor(this.scene.id)));
  }

  // ------------------------------------------------------------------ input
  private bindInput() {
    this.input.on('interact', () => this.onInteract());
    this.input.on('pause', () => {
      if (this.phase !== 'playing') return;
      if (this.ui.modalOpen) { this.ui.closeModal(); return; }
      if (!this.busy) this.openSettings(true);
    });
    this.input.on('inventory', () => this.openInventory());
    this.input.on('zoomIn', () => this.camera.zoom(-1));
    this.input.on('zoomOut', () => this.camera.zoom(1));
    this.input.on('rotL', () => this.camera.rotate(-Math.PI / 4));
    this.input.on('rotR', () => this.camera.rotate(Math.PI / 4));
    addEventListener('keydown', (e) => {
      if (!this.ui.dialogueOpen) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) this.ui.chooseByNumber(n);
    });
    const act = document.getElementById('actBtn')!;
    act.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onInteract(); });
    document.getElementById('pauseBtn')!.onclick = () => this.input.fire('pause');
    document.getElementById('bagBtn')!.onclick = () => this.openInventory();
    addEventListener('visibilitychange', () => { if (document.hidden && this.phase === 'playing') this.saveNow(); });
    addEventListener('pagehide', () => { if (this.phase === 'playing') this.saveNow(); });
  }

  private onInteract() {
    if (this.phase !== 'playing') return;
    if (this.ui.advanceDialogue()) return;
    if (this.busy || this.ui.modalOpen || performance.now() - this.arrivedAt < 600) return;
    if (this.player.seat) { this.player.standUp(); return; }
    const f = this.focused;
    if (!f) return;
    this.player.facePoint(f.pos);
    const r = f.action();
    if (r instanceof Promise) r.catch((e) => { console.error(e); this.stats.errors++; });
  }

  private bindBus() {
    bus.on('footstep', ({ surface, run }) => audio.play(run ? 'step-run' : `step-${surface}`));
    bus.on('sfx', ({ name }) => audio.play(name));
  }

  // ------------------------------------------------------------------ loop
  private frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    this.rc.trackFrame(dt);
    if (!this.scene) return;
    const s = this.scene;
    if (this.phase === 'playing') {
      this.state.minutes = (this.state.minutes + dt * MINUTES_PER_SECOND) % 1440;
      this.state.playSeconds += dt;
      const inp = this.input.poll();
      // Freeze the camera-relative basis while a direction is held so that
      // automatic camera re-framing never reverses the player's movement.
      const moving = Math.abs(inp.moveX) > 0.05 || Math.abs(inp.moveY) > 0.05;
      if (!moving || !this.heldBasis) this.heldBasis = this.camera.basis();
      this.player.update(dt, inp, this.heldBasis);
      if (this.input.orbitDelta && this.settings.cameraRotate) { this.camera.rotate(this.input.orbitDelta); }
      if (this.input.zoomDelta) this.camera.zoom(this.input.zoomDelta);
      this.updateFocus();
      this.autosaveT += dt;
      if (this.autosaveT > 60) { this.autosaveT = 0; this.saveNow(); }
      this.ui.setClock(formatClock(this.state.minutes));
    } else if (this.phase === 'menu') {
      this.menuOrbit += dt * (this.settings.reducedMotion ? 0 : 0.05);
      this.camera.setYaw(this.scene.framing.yaw + Math.sin(this.menuOrbit) * 0.3);
    }
    this.input.orbitDelta = 0; this.input.zoomDelta = 0;
    this.playerChar.update(dt);
    s.update(dt);
    const focus = this.phase === 'menu' ? s.spawns.menuFocus ? new THREE.Vector3(s.spawns.menuFocus.x, 0, s.spawns.menuFocus.z) : this.player.pos : this.player.pos;
    this.camera.update(dt, focus, innerWidth / innerHeight);
    s.rig.update(this.state.minutes, this.player.pos, this.rc.renderer);
    audio.night = s.rig.night;
    audio.tick(dt);
    this.rc.renderer.render(s.three, this.camera.cam);
    const info = this.rc.renderer.info.render;
    this.stats.frames++; this.stats.drawCalls = info.calls; this.stats.triangles = info.triangles;
  }

  private updateFocus() {
    let best: Interactable | null = null, bestScore = Infinity;
    const p = this.player.pos;
    const fx = Math.sin(this.player.yaw), fz = Math.cos(this.player.yaw);
    if (!this.busy && !this.player.seat) {
      for (const it of this.scene.interactables) {
        if (it.enabled && !it.enabled()) continue;
        const dx = it.pos.x - p.x, dz = it.pos.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d > it.radius) continue;
        const facing = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
        const score = d - facing * 0.45 - (it.priority ?? 1) * 0.08;
        if (score < bestScore) { bestScore = score; best = it; }
      }
    }
    this.focused = best;
    const label = this.player.seat ? (this.input.touchMode ? '↑' : '') : best ? best.label() : null;
    this.ui.setPrompt(this.player.seat ? (this.settings.lang === 'en' ? 'Stand up' : 'Berdiri') : label, this.input.touchMode);
  }

  get focusedId() { return this.focused?.id ?? null; }
}

