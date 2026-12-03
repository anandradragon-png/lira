// Оболочка игры поверх стенда: меню разделов, кнопка «Стоп» и нижняя карточка, в которой говорит Юпик.
// Разделы (день, песня, салон, альбом) регистрируются сами: shell.section(имя, { open, close }).
import { Yupik } from './yupik.js';

export class Shell {
  constructor(app, content, progress) {
    Object.assign(this, { app, content, progress, sections: {}, active: null });
    const ui = content.ui;
    const root = document.createElement('div');
    root.className = 'game';
    root.innerHTML = `
      <nav class="game-nav glass" aria-label="${ui.game_name}"></nav>
      <button class="game-stop" type="button">${ui.buttons.stop}</button>
      <section class="sheet glass" hidden>
        <div class="sheet-yupik"></div>
        <div class="sheet-main"><p class="sheet-say" aria-live="polite"></p><div class="sheet-body"></div><div class="sheet-actions"></div></div>
      </section>
      <div class="screen" hidden></div>`;
    document.body.appendChild(root);
    this.root = root;
    this.nav = root.querySelector('.game-nav');
    this.sheet = root.querySelector('.sheet');
    this.screen = root.querySelector('.screen');
    this.yupik = new Yupik(root.querySelector('.sheet-yupik'));
    this.yupik.feathers(progress.s.feathers.length);
    root.querySelector('.game-stop').onclick = () => this.stop();
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !this.screen.hidden) this.stop(); });
  }

  // Раздел меню. open(shell) показывает раздел, close() убирает его.
  section(key, handlers) {
    this.sections[key] = handlers;
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.key = key; b.textContent = this.content.ui.nav[key];
    b.onclick = () => this.open(key);
    this.nav.appendChild(b);
  }

  open(key) {
    if (this.active && this.active !== key) this.sections[this.active].close?.();
    this.active = key;
    for (const b of this.nav.children) b.classList.toggle('on', b.dataset.key === key);
    this.sections[key].open(this);
  }

  // «Стоп»: всё закрыть и вернуться к спокойной струне. Ничего не теряется.
  stop() {
    if (this.active) this.sections[this.active].close?.();
    this.active = null;
    for (const b of this.nav.children) b.classList.remove('on');
    this.hide(); this.hideScreen();
    this.app.pickHook = null;
    this.app.setMode('hand');
  }

  // Карточка Юпика: реплика, содержимое и кнопки [{ label, primary, onClick }].
  say({ text = '', body = '', actions = [], state = 'happy' }) {
    this.sheet.hidden = false;
    document.body.classList.add('sheet-open');
    this.yupik.set(state);
    const say = this.sheet.querySelector('.sheet-say');
    say.textContent = text;
    say.classList.remove('in'); void say.offsetWidth; say.classList.add('in');
    const bodyEl = this.sheet.querySelector('.sheet-body');
    if (typeof body === 'string') bodyEl.innerHTML = body; else { bodyEl.innerHTML = ''; bodyEl.appendChild(body); }
    const row = this.sheet.querySelector('.sheet-actions');
    row.innerHTML = '';
    for (const a of actions) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = a.label; if (a.primary) b.className = 'on';
      if (a.disabled) b.disabled = true;
      b.onclick = a.onClick;
      row.appendChild(b);
    }
    return { body: bodyEl, actions: row };
  }

  hide() { this.sheet.hidden = true; document.body.classList.remove('sheet-open'); }

  // Полноэкранный раздел (салон, альбом, экран Светланы)
  // Полноэкранный раздел всегда с кнопкой «Назад» (и Esc) — обратно к струне
  showScreen(node) {
    this.screen.innerHTML = '';
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'back'; back.textContent = '← ' + this.content.ui.buttons.back;
    back.onclick = () => this.stop();
    this.screen.append(back, node);
    this.screen.hidden = false;
    document.body.classList.add('screen-open');
  }
  hideScreen() { this.screen.hidden = true; this.screen.innerHTML = ''; document.body.classList.remove('screen-open'); }
}

// Безопасная вставка текста из content/*.json в разметку.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
