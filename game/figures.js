// «Рисунок»: человечки из набора фигур — как рисунок на бумаге после медитации, только в игре.
// Нажала фигуру — она появилась на листе; двигать пальцем; кнопки — больше/меньше, шире/уже, повернуть,
// вперёд, копия, убрать; цвет — из палитры. Для мелочей (глаза, пальцы) — карандаш. Готовое — в альбом.
import { paletteFrom, BASIC } from './palette.js';
import { cardOfDay } from './chapters.js';
import { esc } from './shell.js';
import { keep } from './vault.js';

const W = 360, H = 480, NS = 'http://www.w3.org/2000/svg';
// фигура в своих координатах: центр (0,0), ширина w, высота h
const SHAPE = {
  circle: (w) => `<circle r="${w / 2}"/>`,
  oval: (w, h) => `<ellipse rx="${w / 2}" ry="${h / 2}"/>`,
  rect: (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3"/>`,
  rounded: (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}"/>`,
  stick: (w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${w / 2}"/>`,
  triangle: (w, h) => `<polygon points="0,${-h / 2} ${w / 2},${h / 2} ${-w / 2},${h / 2}"/>`,
  half: (w, h) => `<path d="M${-w / 2},${h / 4} A${w / 2},${h / 2} 0 0 1 ${w / 2},${h / 4} Z"/>`,
  arc: (w, h) => `<path d="M${-w / 2},${-h / 4} Q0,${h} ${w / 2},${-h / 4}" fill="none" stroke-width="6" stroke-linecap="round"/>`,
  heart: (w, h) => `<path d="M0,${h / 2} C${-w * 0.7},${-h * 0.05} ${-w * 0.35},${-h * 0.6} 0,${-h * 0.2} C${w * 0.35},${-h * 0.6} ${w * 0.7},${-h * 0.05} 0,${h / 2}Z"/>`,
  star: (w, h) => `<polygon points="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.4 : 1; return `${(Math.cos(a) * r * w / 2).toFixed(1)},${(Math.sin(a) * r * h / 2).toFixed(1)}`; }).join(' ')}"/>`,
  drop: (w, h) => `<path d="M0,${-h / 2} C${w * 0.45},${-h * 0.05} ${w / 2},${h * 0.2} 0,${h / 2} C${-w / 2},${h * 0.2} ${-w * 0.45},${-h * 0.05} 0,${-h / 2}Z"/>`
};
const SIZE = { circle: [60, 60], oval: [56, 80], rect: [70, 90], rounded: [60, 100], stick: [16, 90], triangle: [70, 70], half: [70, 50], arc: [50, 18], heart: [50, 46], star: [56, 56], drop: [36, 50] };

export class Figures {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    this.items = []; this.sel = null; this.pen = false; this.history = [];
    shell.section('draw', { open: () => this.open(), close: () => shell.hideScreen() });
  }

  colors() { return [...new Set([...BASIC.tone, ...paletteFrom(cardOfDay(this.C.cards, this.P).color), ...BASIC.common])]; }

  open() {
    const ui = this.C.ui.figures;
    this.color ??= BASIC.tone[1];
    const el = document.createElement('div');
    el.className = 'figures';
    el.innerHTML = `<header><h2>${esc(ui.title)}</h2><p class="hint">${esc(ui.hint)}</p></header>
      <div class="fig-wrap"><div class="fig-shapes"></div>
        <svg class="fig-board" viewBox="0 0 ${W} ${H}" xmlns="${NS}"><rect class="paper" width="${W}" height="${H}" fill="#f6f1ea"/><g class="layer"></g></svg>
        <div class="fig-side"><div class="swatches fig-colors"></div><div class="fig-tools"></div>
          <div class="row"><button type="button" class="on fig-save">${esc(this.C.ui.buttons.save)}</button><span class="saved" hidden>${esc(ui.saved)}</span><button type="button" class="fig-album" hidden>${esc(ui.open_album)}</button></div></div></div>`;
    this.el = el; this.svg = el.querySelector('svg'); this.layer = el.querySelector('.layer');
    const shapes = el.querySelector('.fig-shapes');
    for (const t of Object.keys(SHAPE)) {
      const b = document.createElement('button');
      b.type = 'button'; b.title = ui.shapes[t]; b.setAttribute('aria-label', ui.shapes[t]);
      const [w, h] = SIZE[t], k = 28 / Math.max(w, h);
      b.innerHTML = `<svg viewBox="-16 -16 32 32" width="28" height="28"><g fill="currentColor" stroke="currentColor">${SHAPE[t](w * k, h * k)}</g></svg>`;
      this.dragFrom(b, t);
      shapes.appendChild(b);
    }
    this.tools();
    this.palette();
    this.board();
    el.querySelector('.fig-save').onclick = () => this.save();
    el.querySelector('.fig-album').onclick = () => this.shell.open('album');
    this.shell.hide();
    this.shell.showScreen(el);
    this.draw();
  }

  snapshot() { this.history.push(JSON.stringify(this.items)); if (this.history.length > 40) this.history.shift(); }

  add(type, x = W / 2, y = H / 2) {
    this.snapshot();
    const [w, h] = SIZE[type];
    this.items.push({ id: Date.now() + Math.random(), type, x, y, w, h, rot: 0, color: this.color });
    this.sel = this.items.at(-1); this.pen = false;
    this.draw();
  }

  tools() {
    const ui = this.C.ui.figures.tools, box = this.el.querySelector('.fig-tools');
    const act = {
      bigger: (s) => { s.w *= 1.15; s.h *= 1.15; }, smaller: (s) => { s.w /= 1.15; s.h /= 1.15; },
      wider: (s) => { s.w *= 1.15; }, narrower: (s) => { s.w /= 1.15; }, rotate: (s) => { s.rot = (s.rot + 15) % 360; },
      front: (s) => { this.items.splice(this.items.indexOf(s), 1); this.items.push(s); },
      copy: (s) => { const c = { ...s, id: Date.now() + Math.random(), x: s.x + 16, y: s.y + 16 }; this.items.push(c); this.sel = c; },
      delete: (s) => { this.items.splice(this.items.indexOf(s), 1); this.sel = null; }
    };
    for (const [k, fn] of Object.entries(act)) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = ui[k]; b.dataset.needSel = '1';
      b.onclick = () => { if (!this.sel) return; this.snapshot(); fn(this.sel); this.draw(); };
      box.appendChild(b);
    }
    const [pen, brush] = ['pen', 'brush'].map((k) => {                 // карандаш — тонкая линия, кисть — широкий мазок
      const b = document.createElement('button');
      b.type = 'button'; b.className = k; b.textContent = ui[k];
      b.onclick = () => { this.pen = this.pen === k ? false : k; this.sel = null; this.draw(); };
      return b;
    });
    const undo = document.createElement('button');
    undo.type = 'button'; undo.textContent = ui.undo;
    undo.onclick = () => { const h = this.history.pop(); if (h) { this.items = JSON.parse(h); this.sel = null; this.draw(); } };
    const clear = document.createElement('button');
    clear.type = 'button'; clear.textContent = ui.clear;
    clear.onclick = () => { this.snapshot(); this.items = []; this.sel = null; this.draw(); };
    box.append(pen, brush, undo, clear);
  }

  // Фигуру можно утащить с полки прямо в нужное место листа; простое нажатие кладёт её в середину. Новая — всегда сверху.
  dragFrom(btn, type) {
    btn.onpointerdown = (e) => {
      const ghost = btn.querySelector('svg').cloneNode(true);
      ghost.classList.add('fig-ghost');
      let moved = false;
      const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', end); ghost.remove(); };
      const move = (ev) => {
        if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 6) { moved = true; document.body.appendChild(ghost); }
        if (moved) ghost.style.transform = `translate(${ev.clientX - 14}px,${ev.clientY - 14}px)`;
      };
      const up = (ev) => {
        end();
        if (!moved) return this.add(type);
        const r = this.svg.getBoundingClientRect();
        if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom)
          this.add(type, (ev.clientX - r.left) * (W / r.width), (ev.clientY - r.top) * (H / r.height));
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', end);
    };
  }

  palette() {
    const sw = this.el.querySelector('.fig-colors');
    sw.innerHTML = this.colors().map((c) => `<button type="button" class="sw" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('');
    sw.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      this.color = b.dataset.c;
      if (this.sel) { this.snapshot(); this.sel.color = this.color; }
      this.draw();
    }));
  }

  // Палец на листе: по фигуре — выбрать и тащить; по пустому месту — снять выбор или рисовать карандашом
  board() {
    const svg = this.svg;
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
    svg.onpointerdown = (e) => {
      try { svg.setPointerCapture(e.pointerId); } catch { /* не страшно */ }
      const [x, y] = pt(e), hit = e.target.closest('[data-id]');
      if (this.pen) { this.snapshot(); this.stroke = { id: Date.now(), type: 'path', pts: [[x, y]], color: this.color, w: this.pen === 'brush' ? 14 : 3 }; this.items.push(this.stroke); return; }
      this.sel = hit ? this.items.find((s) => String(s.id) === hit.dataset.id) : null;
      if (this.sel) { this.snapshot(); this.drag = { x, y }; this.items.splice(this.items.indexOf(this.sel), 1); this.items.push(this.sel); }   // взятая фигура — поверх остальных
      this.draw();
    };
    svg.onpointermove = (e) => {
      const [x, y] = pt(e);
      if (this.stroke) { this.stroke.pts.push([x, y]); this.draw(); return; }
      if (!this.drag || !this.sel) return;
      this.sel.x += x - this.drag.x; this.sel.y += y - this.drag.y; this.drag = { x, y };
      this.draw();
    };
    svg.onpointerup = svg.onpointercancel = () => { this.drag = null; this.stroke = null; };
  }

  draw() {
    this.layer.innerHTML = this.items.map((s) => {
      if (s.type === 'path') return `<polyline points="${s.pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.w ?? 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
      const on = s === this.sel;
      return `<g data-id="${s.id}" transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.rot})" fill="${s.color}" stroke="${s.color}"${on ? ' class="sel"' : ''}>${SHAPE[s.type](s.w, s.h)}</g>`;
    }).join('');
    this.el.querySelectorAll('[data-need-sel]').forEach((b) => (b.disabled = !this.sel));
    this.el.querySelector('.pen').classList.toggle('on', this.pen === 'pen');
    this.el.querySelector('.brush').classList.toggle('on', this.pen === 'brush');
    this.el.querySelectorAll('.fig-colors .sw').forEach((b) => b.classList.toggle('on', b.dataset.c === this.color));
  }

  // В альбом: лист → картинка (без рамки выбора) → хранилище рисунков
  async save() {
    const sel = this.sel; this.sel = null; this.draw();
    const xml = new XMLSerializer().serializeToString(this.svg).replace('<svg ', `<svg width="${W * 2}" height="${H * 2}" `);
    this.sel = sel; this.draw();
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await img.decode();
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    c.getContext('2d').drawImage(img, 0, 0);
    const src = c.toDataURL('image/jpeg', 0.8), pic = await keep(src);
    this.P.add('drawings', { ...(pic ? { pic } : { src }), kind: 'figures', title: this.C.ui.figures.title_saved });
    const s = this.el.querySelector('.saved');
    s.hidden = false; this.el.querySelector('.fig-album').hidden = false;          // рисунок сохранён — рядом кнопка, чтобы сразу его увидеть
    if (this.P.s.drawings.length === 1) {                                            // первый рисунок: показать, где альбом живёт всегда
      s.textContent = this.C.ui.figures.first_saved;
      const nav = this.shell.nav.querySelector('[data-key="album"]');
      nav?.classList.add('nudge');                                                   // мигает, пока альбом не откроют (album.js)
    }
  }
}
