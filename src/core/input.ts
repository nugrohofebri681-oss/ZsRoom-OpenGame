// Unified input: keyboard (WASD / arrows), virtual touch joystick, and
// discrete actions (interact, pause, zoom, rotate). Held state is cleared on
// blur/visibility change so no key ever sticks.

export interface InputState {
  moveX: number; // -1..1 (screen right)
  moveY: number; // -1..1 (screen up / forward)
  run: boolean;
}

type Action = 'interact' | 'pause' | 'inventory' | 'zoomIn' | 'zoomOut' | 'rotL' | 'rotR';

export class Input {
  readonly state: InputState = { moveX: 0, moveY: 0, run: false };
  private keys = new Set<string>();
  private listeners = new Map<Action, Set<() => void>>();
  private joy = { active: false, id: -1, cx: 0, cy: 0, x: 0, y: 0 };
  enabled = true;
  touchMode = false;
  /** Camera orbit drag delta (radians) accumulated by mouse/touch drags. */
  orbitDelta = 0;
  zoomDelta = 0;

  constructor(private joyEl: HTMLElement, private knobEl: HTMLElement, private canvas: HTMLElement) {
    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });
    this.bindJoystick();
    this.bindCameraGestures();
    if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) this.setTouchMode(true);
  }

  setTouchMode(on: boolean) {
    this.touchMode = on;
    document.body.classList.toggle('touch', on);
  }

  on(a: Action, f: () => void) {
    let s = this.listeners.get(a);
    if (!s) { s = new Set(); this.listeners.set(a, s); }
    s.add(f);
  }
  fire(a: Action) { this.listeners.get(a)?.forEach((f) => f()); }

  reset() {
    this.keys.clear();
    this.joy.active = false; this.joy.x = this.joy.y = 0;
    this.knobEl.style.transform = 'translate(-50%, -50%)';
    this.update();
  }

  private onKey(e: KeyboardEvent, down: boolean) {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    const k = e.code;
    if (down && !e.repeat) {
      if (k === 'KeyE' || k === 'Space' || k === 'Enter') { this.fire('interact'); e.preventDefault(); }
      if (k === 'Escape' || k === 'KeyP') this.fire('pause');
      if (k === 'KeyI' || k === 'Tab') { this.fire('inventory'); e.preventDefault(); }
      if (k === 'Equal' || k === 'NumpadAdd') this.fire('zoomIn');
      if (k === 'Minus' || k === 'NumpadSubtract') this.fire('zoomOut');
      if (k === 'KeyQ') this.fire('rotL');
      if (k === 'KeyR') this.fire('rotR');
      if (this.touchMode && !k.startsWith('Mouse')) this.setTouchMode(false);
    }
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (k.startsWith('Arrow')) e.preventDefault();
    this.update();
  }

  private update() {
    if (!this.enabled) { this.state.moveX = this.state.moveY = 0; this.state.run = false; return; }
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.joy.active) { x = this.joy.x; y = this.joy.y; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.state.moveX = x; this.state.moveY = y;
    this.state.run = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || (this.joy.active && Math.hypot(this.joy.x, this.joy.y) > 0.92);
  }

  /** Read and normalise the current move vector (called each frame). */
  poll(): InputState { this.update(); return this.state; }

  private bindJoystick() {
    const R = 52;
    const start = (e: PointerEvent) => {
      if (this.joy.active) return;
      this.joy.active = true; this.joy.id = e.pointerId;
      const rect = this.joyEl.getBoundingClientRect();
      this.joy.cx = rect.left + rect.width / 2; this.joy.cy = rect.top + rect.height / 2;
      this.joyEl.setPointerCapture(e.pointerId);
      move(e);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (!this.joy.active || e.pointerId !== this.joy.id) return;
      let dx = e.clientX - this.joy.cx, dy = e.clientY - this.joy.cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      this.knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const dead = 0.12;
      let nx = dx / R, ny = -dy / R;
      const m = Math.hypot(nx, ny);
      if (m < dead) { nx = ny = 0; } else { const s = (m - dead) / (1 - dead) / m; nx *= s; ny *= s; }
      this.joy.x = nx; this.joy.y = ny;
      this.update();
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy.active = false; this.joy.x = this.joy.y = 0;
      this.knobEl.style.transform = 'translate(-50%, -50%)';
      this.update();
    };
    this.joyEl.addEventListener('pointerdown', start);
    this.joyEl.addEventListener('pointermove', move);
    this.joyEl.addEventListener('pointerup', end);
    this.joyEl.addEventListener('pointercancel', end);
  }

  /** Drag on the canvas (right-mouse or one-finger outside joystick) to orbit; wheel / pinch to zoom. */
  private bindCameraGestures() {
    let dragId = -1, lastX = 0;
    const pinch = new Map<number, { x: number; y: number }>();
    let pinchD = 0;
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch.size === 2) { const [a, b] = [...pinch.values()]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); dragId = -1; return; }
      }
      if (e.pointerType === 'mouse' && e.button !== 2 && e.button !== 1) return;
      dragId = e.pointerId; lastX = e.clientX;
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (pinch.has(e.pointerId)) {
        pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch.size === 2) {
          const [a, b] = [...pinch.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          this.zoomDelta += (pinchD - d) * 0.02;
          pinchD = d;
          return;
        }
      }
      if (e.pointerId !== dragId) return;
      this.orbitDelta += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
    });
    const up = (e: PointerEvent) => { pinch.delete(e.pointerId); if (e.pointerId === dragId) dragId = -1; };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    this.canvas.addEventListener('wheel', (e) => { this.zoomDelta += Math.sign(e.deltaY) * 0.9; e.preventDefault(); }, { passive: false });
  }
}
