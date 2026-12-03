// Схема макияжа (face chart), как рисуют визажисты: пальцем по шаблону лица, цветами палитры дня.
// Или фото рисунка с бумаги. Рисунок уходит в альбом и зажигает звезду над Юпиком.
import { BASIC } from './palette.js';
import { STYLE } from './salon.js';
import { esc } from './shell.js';
import { keep } from './vault.js';

const W = 360, H = 432;

export class FaceChart {
  constructor(root, shell, palette) {
    Object.assign(this, { root, shell, palette, ui: shell.content.ui });
    this.color = null; this.size = 8;
  }

  open() {
    const ui = this.ui.salon;
    this.root.innerHTML = `<p class="hint">${esc(ui.draw_hint)}</p>
      <div class="chart-wrap"><canvas width="${W}" height="${H}"></canvas></div>
      <div class="swatches chart-sw"></div>
      <div class="row"><button type="button" class="clear">${esc(ui.clear)}</button>
        <label class="photo">${esc(ui.photo)}<input type="file" accept="image/*" hidden></label>
        <button type="button" class="on keep">${esc(this.ui.buttons.save)}</button><span class="saved" hidden>${esc(ui.saved)}</span></div>`;
    this.cv = this.root.querySelector('canvas');
    this.g = this.cv.getContext('2d');
    this.template();
    const colors = [...this.palette(), ...BASIC.common];
    this.color ??= colors[0];
    const sw = this.root.querySelector('.chart-sw');
    sw.innerHTML = colors.map((c) => `<button type="button" class="sw${c === this.color ? ' on' : ''}" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('');
    sw.querySelectorAll('button').forEach((b) => (b.onclick = () => { this.color = b.dataset.c; sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
    this.root.querySelector('.clear').onclick = () => this.template();
    this.root.querySelector('.keep').onclick = () => this.keep(this.cv.toDataURL('image/jpeg', 0.75), 'chart');
    this.root.querySelector('.photo input').onchange = (e) => this.photo(e.target.files[0]);
    this.paint();
  }

  // Шаблон лица — светлый лист и контуры аватара
  template() {
    const g = this.g;
    g.fillStyle = '#f6f1ea'; g.fillRect(0, 0, W, H);
    for (const f of ['tone', 'lines']) {
      const img = new Image();
      img.onload = () => { g.globalAlpha = f === 'tone' ? 0.08 : 0.55; g.drawImage(img, 0, 0, W, H); g.globalAlpha = 1; };
      img.src = `art/avatar/${STYLE}/${f}.svg`;
    }
  }

  // Рисование пальцем или мышью: мягкая кисть, полупрозрачная — как растушёвка
  paint() {
    const cv = this.cv, g = this.g;
    let last = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)]; };
    cv.onpointerdown = (e) => { try { cv.setPointerCapture(e.pointerId); } catch { /* не страшно */ } last = at(e); };
    cv.onpointermove = (e) => {
      if (!last) return;
      const p = at(e);
      g.strokeStyle = this.color; g.globalAlpha = 0.35; g.lineWidth = this.size; g.lineCap = 'round';
      g.shadowColor = this.color; g.shadowBlur = 6;
      g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke();
      g.globalAlpha = 1; g.shadowBlur = 0;
      last = p;
    };
    cv.onpointerup = cv.onpointercancel = () => (last = null);
  }

  // Фото рисунка с бумаги: уменьшаем до 600 px, чтобы альбом не переполнил память телефона
  photo(file) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      this.keep(c.toDataURL('image/jpeg', 0.75), 'photo');
    };
    img.src = URL.createObjectURL(file);
  }

  // картинка — в отдельное хранилище (vault.js), в прогрессе только ссылка на неё
  async keep(src, kind) {
    const pic = await keep(src);
    this.shell.progress.add('drawings', { ...(pic ? { pic } : { src }), kind, title: kind === 'chart' ? this.ui.salon.facechart : this.ui.salon.photo });
    const s = this.root.querySelector('.saved');
    s.hidden = false; setTimeout(() => (s.hidden = true), 2200);
  }
}
