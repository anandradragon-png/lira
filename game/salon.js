// «Салон Юпика» (ТЗ 3.3): образ дня на 2D-аватаре в цветах карты Дара.
// Аватар собран из слоёв-картинок в art/avatar/<стиль>/: base и lines рисуются как есть, остальные — маски,
// которые окрашиваются выбранным цветом. Новый стиль = новая папка с теми же именами файлов, код не меняется.
// Тело аватара не меняется и не «исправляется» — только макияж, причёска, украшения.
import { paletteFrom, BASIC } from './palette.js';
import { cardOfDay } from './chapters.js';
import { esc } from './shell.js';
import { FaceChart } from './facechart.js';

export const STYLE = 'neutral';
// порядок слоёв снизу вверх; blend — как слой ложится на кожу
const STACK = [
  ['hair-back', 'hair'], ['base'], ['tone', 'tone', 'multiply'], ['blush', 'blush', 'multiply'], ['shadow', 'shadow', 'multiply'],
  ['brows', 'brows'], ['lips', 'lips', 'multiply'], ['lines'], ['liner', 'liner'], ['lashes', 'lashes'], ['glitter', 'glitter', 'screen'],
  ['hair', 'hair'], ['jewelry', 'jewelry']
];
export const LAYERS = ['tone', 'blush', 'shadow', 'liner', 'lashes', 'brows', 'lips', 'glitter', 'hair', 'jewelry'];
const START = { hair: { color: '#5b3a2a', a: 1 }, brows: { color: '#5b3a2a', a: 0.8 }, lashes: { color: '#2a211c', a: 1 } };

// Нарисовать аватар с образом look ({ слой: { color, a } }) в контейнер.
export function renderAvatar(node, look, style = STYLE) {
  node.classList.add('avatar');
  node.innerHTML = STACK.map(([file, layer, blend]) => {
    // полный адрес: url() внутри CSS-переменной браузер считает от файла стилей, а не от страницы
    const url = new URL(`art/avatar/${style}/${file}.svg`, location.href).href;
    if (!layer) return `<img class="av-layer" src="${url}" alt="">`;
    const l = look[layer];
    if (!l || !l.color) return '';
    return `<i class="av-layer" style="--m:url('${url}');background:${l.color};opacity:${l.a};mix-blend-mode:${blend ?? 'normal'}"></i>`;
  }).join('');
}

export class Salon {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    this.look = structuredClone(START);
    this.layer = 'lips';
    shell.section('salon', { open: () => this.open(), close: () => shell.hideScreen() });
  }

  palette() { return paletteFrom(cardOfDay(this.C.cards, this.P).color); }

  open() {
    const ui = this.C.ui.salon, card = cardOfDay(this.C.cards, this.P);
    const el = document.createElement('div');
    el.className = 'salon';
    el.innerHTML = `<header><h2>${esc(ui.title)}</h2><p>${esc(ui.palette)} · ${esc(card.name)}</p>
        <div class="salon-tabs"><button type="button" class="on" data-tab="look">${esc(this.C.ui.nav.salon)}</button><button type="button" data-tab="chart">${esc(ui.facechart)}</button></div></header>
      <div class="salon-look"><div class="salon-stage"></div><div class="salon-tools">
        <div class="layer-tabs"></div><div class="swatches"></div>
        <label class="strength">${esc(ui.strength)} <input id="salon-strength" type="range" min="0.15" max="1" step="0.05"></label>
        <div class="row"><button type="button" class="on save">${esc(this.C.ui.buttons.save)}</button><span class="saved" hidden>${esc(ui.saved)}</span></div>
      </div></div><div class="salon-chart" hidden></div>`;
    this.el = el;
    this.stage = el.querySelector('.salon-stage');
    const tabs = el.querySelector('.layer-tabs');
    for (const k of LAYERS) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.layer = k; b.textContent = ui.layers[k];
      b.onclick = () => { this.layer = k; this.draw(); };
      tabs.appendChild(b);
    }
    el.querySelector('#salon-strength').oninput = (e) => { this.look[this.layer] = { ...(this.look[this.layer] ?? { color: this.palette()[0] }), a: +e.target.value }; this.draw(); };
    el.querySelector('.save').onclick = () => this.save(card);
    el.querySelectorAll('.salon-tabs button').forEach((b) => (b.onclick = () => this.tab(b.dataset.tab)));
    this.chart = new FaceChart(el.querySelector('.salon-chart'), this.shell, () => this.palette());
    this.shell.hide();
    this.shell.showScreen(el);
    this.draw();
  }

  tab(t) {
    this.el.querySelectorAll('.salon-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    this.el.querySelector('.salon-look').hidden = t !== 'look';
    this.el.querySelector('.salon-chart').hidden = t !== 'chart';
    if (t === 'chart') this.chart.open();
  }

  // Цвета слоя: палитра дня + постоянный набор (для тона — оттенки кожи) + «без».
  draw() {
    const ui = this.C.ui.salon, cur = this.look[this.layer];
    renderAvatar(this.stage, this.look);
    this.el.querySelectorAll('.layer-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.layer === this.layer));
    const colors = [...this.palette(), ...(this.layer === 'tone' ? BASIC.tone : BASIC.common)];
    const sw = this.el.querySelector('.swatches');
    sw.innerHTML = `<button type="button" class="sw none${!cur?.color ? ' on' : ''}" data-c="">${esc(ui.none)}</button>` +
      colors.map((c, i) => `<button type="button" class="sw${cur?.color === c ? ' on' : ''}${i < this.palette().length ? ' day' : ''}" data-c="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('');
    sw.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      this.look[this.layer] = b.dataset.c ? { color: b.dataset.c, a: cur?.a ?? (this.layer === 'tone' ? 0.45 : 0.75) } : null;
      this.draw();
    }));
    this.el.querySelector('#salon-strength').value = cur?.a ?? 0.75;
  }

  save(card) {
    this.P.add('looks', { look: structuredClone(this.look), card: card.code, title: card.name });
    const s = this.el.querySelector('.saved');
    s.hidden = false; setTimeout(() => (s.hidden = true), 2200);
  }
}
