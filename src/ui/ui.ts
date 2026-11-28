import './styles.css';
import { t } from '../localization/strings';
import { ITEMS, rupiah, type Settings } from '../core/state';

// DOM interface layer. Pure presentation: game logic passes callbacks in.

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const k of kids) e.append(k);
  return e;
};
const $ = (id: string) => document.getElementById(id)!;

export interface Choice { label: string; value: number }

export class UI {
  root: HTMLElement;
  private toastBox: HTMLElement;
  private dlg: HTMLElement | null = null;
  private dlgAdvance: (() => void) | null = null;
  modalOpen = false;
  onClick: () => void = () => {};

  constructor() {
    this.root = h('div', { id: 'ui' });
    document.body.append(this.root);
    this.root.innerHTML = `
      <div id="hud" class="hidden">
        <div id="hudLeft"><span class="chip" id="loc"><i class="dot"></i><span></span></span><div id="quest" class="hidden"></div></div>
        <div id="hudRight"><span class="chip" id="clock">07:30</span><span class="chip money" id="money">Rp0</span>
          <button class="iconbtn" id="bagBtn" aria-label="Bag">👜</button><button class="iconbtn" id="pauseBtn" aria-label="Pause">❚❚</button></div>
      </div>
      <div id="prompt" class="off"><kbd>E</kbd><span></span></div>
      <div id="hint" class="hidden"></div>
      <div id="toasts"></div>
      <div id="touch" class="hidden"><div id="joy"><div id="knob"></div></div><button id="actBtn" class="dim" aria-label="Interact">${t('hud.interact')}</button></div>
      <div id="fade"><div class="loc"></div></div>`;
    this.toastBox = $('toasts');
    // catch clicks for UI sounds
    this.root.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button')) this.onClick(); });
  }

  get joy() { return $('joy'); }
  get knob() { return $('knob'); }

  // ------------------------------------------------------------- boot
  bootProgress(p: number) { const b = document.querySelector('#boot .bar i') as HTMLElement | null; if (b) b.style.width = `${Math.round(p * 100)}%`; }
  bootDone() { const b = document.getElementById('boot'); if (b) { b.style.opacity = '0'; setTimeout(() => b.remove(), 600); } }

  // ------------------------------------------------------------- menu
  showMenu(o: { hasSave: boolean; onNew: (g: 'f' | 'm') => void; onContinue: () => void; onSettings: () => void; onLang: () => void; recovered?: boolean }) {
    this.hideMenu();
    let gender: 'f' | 'm' = 'f';
    const m = h('div', { id: 'menu' });
    m.innerHTML = `
      <div class="brand">
        <h1 class="logo">Zs<span>Room</span></h1>
        <div class="edition">${t('title.edition')}</div>
        <p class="tagline">${t('menu.tagline')}</p>
        <div class="stack" id="menuMain">
          ${o.hasSave ? `<button class="btn" id="btnContinue">${t('menu.continue')}</button>` : ''}
          <button class="btn ${o.hasSave ? 'ghost' : ''}" id="btnNew">${t('menu.new')}</button>
          <button class="btn ghost" id="btnSettings">${t('menu.settings')}</button>
          <button class="btn ghost" id="btnAbout">${t('menu.credits')}</button>
        </div>
      </div>
      <div></div>
      <button class="btn ghost small" id="langToggle">${t('set.lang')}: ${document.documentElement.lang === 'en' ? 'English' : 'Indonesia'}</button>
      <div class="foot">v0.1 · vertical slice · ${t('menu.recovered') && o.recovered ? t('menu.recovered') : '© ZsRoom'}</div>`;
    this.root.append(m);
    const sel = h('div', { class: 'modal hidden', id: 'charSel' });
    sel.innerHTML = `<div class="panel"><h2>${t('menu.choose')}</h2>
      <div class="chars">
        <button class="char-card" data-g="f" aria-pressed="true"><b>${t('menu.zila')}</b><small>${t('menu.zila.d')}</small><span class="sw"><i style="background:#d99a9a"></i><i style="background:#f3e6cf"></i><i style="background:#7e2e36"></i></span></button>
        <button class="char-card" data-g="m" aria-pressed="false"><b>${t('menu.rafi')}</b><small>${t('menu.rafi.d')}</small><span class="sw"><i style="background:#7e2e36"></i><i style="background:#3a3532"></i><i style="background:#f7f3ec"></i></span></button>
      </div>
      <div class="footer"><button class="btn ghost small" id="selBack">${t('menu.back')}</button><button class="btn" id="start">${t('menu.start')}</button></div></div>`;
    this.root.append(sel);
    sel.querySelectorAll('.char-card').forEach((b) => b.addEventListener('click', () => {
      gender = (b as HTMLElement).dataset.g as 'f' | 'm';
      sel.querySelectorAll('.char-card').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }));
    $('btnNew').onclick = () => sel.classList.remove('hidden');
    $('selBack').onclick = () => sel.classList.add('hidden');
    $('start').onclick = () => o.onNew(gender);
    if (o.hasSave) $('btnContinue').onclick = o.onContinue;
    $('btnSettings').onclick = o.onSettings;
    $('langToggle').onclick = o.onLang;
    $('btnAbout').onclick = () => this.info(t('menu.credits'), t('menu.about'));
  }
  hideMenu() { document.getElementById('menu')?.remove(); document.getElementById('charSel')?.remove(); }

  info(title: string, body: string) {
    const m = h('div', { class: 'modal' });
    m.innerHTML = `<div class="panel"><h2>${title}</h2><p style="line-height:1.55;font-weight:600">${body}</p><div class="footer"><span></span><button class="btn small">OK</button></div></div>`;
    m.querySelector('button')!.onclick = () => m.remove();
    this.root.append(m);
  }

  // ------------------------------------------------------------- hud
  showHud(on: boolean) { $('hud').classList.toggle('hidden', !on); $('touch').classList.toggle('hidden', !on); }
  setLocation(text: string) { ($('loc').querySelector('span') as HTMLElement).textContent = text; }
  setClock(text: string) { $('clock').textContent = text; }
  setMoney(n: number) { $('money').textContent = rupiah(n); }
  setQuest(text: string | null) { const q = $('quest'); q.classList.toggle('hidden', !text); q.textContent = text ?? ''; }
  setPrompt(label: string | null, touch: boolean) {
    const p = $('prompt');
    p.classList.toggle('off', !label);
    if (label) (p.querySelector('span') as HTMLElement).textContent = label;
    (p.querySelector('kbd') as HTMLElement).textContent = touch ? '●' : 'E';
    const a = $('actBtn');
    a.classList.toggle('dim', !label);
    a.textContent = label ? (label.length > 16 ? t('hud.interact') : label) : t('hud.interact');
  }
  hint(text: string, ms = 9000) {
    const e = $('hint'); e.textContent = text; e.classList.remove('hidden'); e.style.opacity = '1';
    setTimeout(() => { e.style.opacity = '0'; }, ms);
  }
  toast(text: string, kind: 'info' | 'quest' = 'info', life = 3.2) {
    const e = h('div', { class: `toast ${kind}` }, text);
    e.style.setProperty('--life', `${life}s`);
    this.toastBox.append(e);
    setTimeout(() => e.remove(), (life + 0.5) * 1000);
  }

  // ------------------------------------------------------------- dialogue
  /** Show a line; resolves with chosen index (or 0 when advanced). */
  say(speaker: string | null, text: string, choices: string[] = [], isMe = false): Promise<number> {
    return new Promise((resolve) => {
      this.closeDialogue();
      const d = h('div', { id: 'dialogue' });
      d.innerHTML = `<div class="panel">${speaker ? `<div class="who ${isMe ? 'me' : ''}"></div>` : ''}<div class="text"></div><div class="choices"></div>${choices.length ? '' : '<div class="next">▼</div>'}</div>`;
      if (speaker) (d.querySelector('.who') as HTMLElement).textContent = speaker;
      const te = d.querySelector('.text') as HTMLElement;
      // typewriter
      let i = 0; let done = false;
      const timer = window.setInterval(() => { i += 2; te.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(timer); done = true; showChoices(); } }, 16);
      const finishType = () => { clearInterval(timer); te.textContent = text; done = true; showChoices(); };
      const cbox = d.querySelector('.choices') as HTMLElement;
      let shown = false;
      const showChoices = () => {
        if (shown) return; shown = true;
        choices.forEach((c, idx) => {
          const b = h('button', { class: 'btn small ' + (idx === 0 ? '' : 'ghost') }, c);
          b.onclick = (ev) => { ev.stopPropagation(); this.closeDialogue(); resolve(idx); };
          cbox.append(b);
        });
      };
      const advance = () => {
        if (!done) { finishType(); return; }
        if (choices.length) return;
        this.closeDialogue(); resolve(0);
      };
      d.addEventListener('click', advance);
      this.dlg = d; this.dlgAdvance = advance;
      this.root.append(d);
    });
  }
  /** Keyboard interact key advances dialogue. Returns true if consumed. */
  advanceDialogue() { if (this.dlgAdvance) { this.dlgAdvance(); return true; } return false; }
  chooseByNumber(n: number) {
    const b = this.dlg?.querySelectorAll('.choices button')[n - 1] as HTMLButtonElement | undefined;
    if (b) { b.click(); return true; } return false;
  }
  get dialogueOpen() { return !!this.dlg; }
  closeDialogue() { this.dlg?.remove(); this.dlg = null; this.dlgAdvance = null; }

  // ------------------------------------------------------------- modals
  private modal(title: string, body: HTMLElement, footer: HTMLElement, onClose?: () => void) {
    this.modalOpen = true;
    const m = h('div', { class: 'modal', id: 'modal' });
    const p = h('div', { class: 'panel' }, h('h2', {}, title), body, footer);
    m.append(p);
    const close = () => { m.remove(); this.modalOpen = false; onClose?.(); };
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    this.root.append(m);
    return close;
  }
  closeModal() { const m = document.getElementById('modal'); if (m) { (m.querySelector('[data-close]') as HTMLButtonElement | null)?.click(); if (document.getElementById('modal')) { m.remove(); this.modalOpen = false; } } }

  inventory(inv: Record<string, number>, money: number, onUse: (id: string) => void, onClose: () => void) {
    const list = h('div', { class: 'list' });
    const ids = Object.keys(inv).filter((k) => inv[k] > 0);
    if (!ids.length) list.append(h('p', {}, t('inv.empty')));
    for (const id of ids) {
      const it = ITEMS[id];
      if (!it) continue;
      const row = h('div', { class: 'row' }, h('span', { class: 'ic' }, it.icon), h('div', { class: 'meta' }, h('b', {}, `${t(it.nameKey)} ×${inv[id]}`), h('small', {}, t(it.descKey))));
      if (it.consumable) { const b = h('button', { class: 'btn small' }, t('inv.use')); b.onclick = () => { close(); onUse(id); }; row.append(b); }
      list.append(row);
    }
    const closeBtn = h('button', { class: 'btn small', 'data-close': '1' }, t('shop.close'));
    const footer = h('div', { class: 'footer' }, h('span', { class: 'money' }, `${t('inv.money')}: ${rupiah(money)}`), closeBtn);
    const close = this.modal(t('inv.title'), list, footer, onClose);
    closeBtn.onclick = close;
  }

  shop(title: string, items: string[], getMoney: () => number, onBuy: (id: string) => boolean, onClose: () => void) {
    const list = h('div', { class: 'list' });
    const moneyEl = h('span', { class: 'money' });
    const refresh = () => { moneyEl.textContent = `${t('inv.money')}: ${rupiah(getMoney())}`; };
    for (const id of items) {
      const it = ITEMS[id];
      const b = h('button', { class: 'btn small' }, t('shop.buy'));
      b.onclick = () => { onBuy(id); refresh(); };
      list.append(h('div', { class: 'row' }, h('span', { class: 'ic' }, it.icon), h('div', { class: 'meta' }, h('b', {}, t(it.nameKey)), h('small', {}, t(it.descKey))), h('span', { class: 'price' }, rupiah(it.price)), b));
    }
    refresh();
    const closeBtn = h('button', { class: 'btn small ghost', 'data-close': '1' }, t('shop.close'));
    const close = this.modal(title, list, h('div', { class: 'footer' }, moneyEl, closeBtn), onClose);
    closeBtn.onclick = close;
  }

  wardrobe(outfits: { id: string; name: string; swatch: number[] }[], current: string, onWear: (id: string) => void, onClose: () => void) {
    const list = h('div', { class: 'list' });
    for (const o of outfits) {
      const sw = h('span', { class: 'ic' });
      sw.innerHTML = o.swatch.map((c) => `<i style="display:inline-block;width:10px;height:22px;border-radius:4px;background:#${c.toString(16).padStart(6, '0')}"></i>`).join('');
      const b = h('button', { class: 'btn small' + (o.id === current ? ' ghost' : '') }, o.id === current ? '✓' : t('wardrobe.wear'));
      const row = h('div', { class: 'row' + (o.id === current ? ' selected' : '') }, sw, h('div', { class: 'meta' }, h('b', {}, o.name)), b);
      b.onclick = () => { close(); onWear(o.id); };
      list.append(row);
    }
    const closeBtn = h('button', { class: 'btn small ghost', 'data-close': '1' }, t('shop.close'));
    const close = this.modal(t('wardrobe.title'), list, h('div', { class: 'footer' }, h('span'), closeBtn), onClose);
    closeBtn.onclick = close;
  }

  settings(s: Settings, onChange: (s: Settings) => void, onClose: () => void, extra?: { onSave?: () => void; onMenu?: () => void; title?: string }) {
    const body = h('div');
    const seg = (label: string, opts: [string, string][], cur: string, set: (v: string) => void) => {
      const box = h('div', { class: 'seg' });
      for (const [v, l] of opts) {
        const b = h('button', { 'aria-pressed': String(v === cur) }, l);
        b.onclick = () => { box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); set(v); };
        box.append(b);
      }
      body.append(h('div', { class: 'field' }, h('span', {}, label), box));
    };
    const range = (label: string, key: 'master' | 'music' | 'sfx' | 'ambience') => {
      const r = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), 'aria-label': label }) as HTMLInputElement;
      r.oninput = () => { s[key] = Number(r.value); onChange(s); };
      body.append(h('div', { class: 'field' }, h('span', {}, label), r));
    };
    seg(t('set.lang'), [['id', 'Indonesia'], ['en', 'English']], s.lang, (v) => { s.lang = v as 'id' | 'en'; onChange(s); });
    seg(t('set.quality'), [['low', t('set.low')], ['medium', t('set.medium')], ['high', t('set.high')]], s.quality, (v) => { s.quality = v as Settings['quality']; onChange(s); });
    range(t('set.master'), 'master'); range(t('set.music'), 'music'); range(t('set.sfx'), 'sfx'); range(t('set.ambience'), 'ambience');
    seg(t('set.reduced'), [['0', 'Off'], ['1', 'On']], s.reducedMotion ? '1' : '0', (v) => { s.reducedMotion = v === '1'; onChange(s); });
    body.append(h('p', { class: 'note' }, t('set.aaNote')));
    const footer = h('div', { class: 'footer' });
    const left = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' });
    if (extra?.onMenu) { const b = h('button', { class: 'btn small ghost' }, t('pause.menu')); b.onclick = () => { close(); extra.onMenu!(); }; left.append(b); }
    if (extra?.onSave) { const b = h('button', { class: 'btn small ghost', id: 'saveBtn' }, t('pause.save')); b.onclick = () => { extra.onSave!(); b.textContent = t('pause.saved'); }; left.append(b); }
    const closeBtn = h('button', { class: 'btn small', 'data-close': '1' }, extra ? t('pause.resume') : t('menu.back'));
    footer.append(left, closeBtn);
    const close = this.modal(extra?.title ?? t('menu.settings'), body, footer, onClose);
    closeBtn.onclick = close;
  }

  // ------------------------------------------------------------- transitions
  fade(on: boolean, label = ''): Promise<void> {
    const f = $('fade');
    (f.querySelector('.loc') as HTMLElement).textContent = label;
    f.classList.toggle('on', on);
    return new Promise((r) => setTimeout(r, 380));
  }
}
