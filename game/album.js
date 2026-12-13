// Альбом (ТЗ 3.5): образы, рисунки и схемы макияжа, карты Даров, перья. Растёт без потолка.
// Звёзды в небе над Юпиком зажигаются от её образов и рисунков.
import { minePhrases } from './phrase.js';
import { renderAvatar } from './salon.js';
import { esc } from './shell.js';
import { load } from './vault.js';
import { FEATURES, GLOW_FULL } from './config.js';
import { weekSlice, weekBlock } from './week.js';
import { featherSvg } from './feather.js';

// 1 звезда, 2 звезды, 5 звёзд
const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

export class Album {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    shell.section('album', { open: () => this.open(), close: () => shell.hideScreen() });
  }

  open() {
    this.shell.nav.querySelector('.nudge')?.classList.remove('nudge');              // альбом нашли — кнопка больше не мигает
    const ui = this.C.ui.album, s = this.P.s;
    const stars = s.looks.length + s.drawings.length + s.feelings.length;   // звёзды — от рисунков и от её ощущений
    const el = document.createElement('div');
    el.className = 'album';
    const empty = !s.looks.length && !s.drawings.length && !s.feelings.length && !s.feathers.length;
    el.innerHTML = `<header class="sky">${this.sky(stars)}<h2>${esc(ui.title)}</h2><p>${stars} ${esc(plural(stars, ui.stars))}</p></header>
      ${empty ? `<p class="empty">${esc(ui.empty)}</p>` : ''}
      ${this.attention()}
      ${this.block(ui.looks, s.looks.length, 'looks')}
      ${this.block(ui.drawings, s.drawings.length, 'drawings')}
      ${FEATURES.cards ? this.block(ui.cards, s.cards.length, 'cards') : ''}
      ${this.block(ui.feathers, s.feathers.length, 'feathers')}`;
    this.fill(el);
    el.querySelector('.album-attention').before(weekBlock(this.app, weekSlice(this.P), this.C.ui.week));   // срез недели — первым
    this.shell.hide();
    this.shell.showScreen(el);
  }

  block(title, n, key) { return n ? `<section class="album-${key}"><h3>${esc(title)} · ${n}</h3><div class="grid"></div></section>` : ''; }

  // Небо: звёзды в случайных, но постоянных местах (по номеру звезды)
  sky(n) {
    let out = '';
    for (let i = 0; i < Math.min(n, 120); i++) {
      const x = (i * 73.13) % 100, y = (i * 37.71) % 70;
      out += `<i style="left:${x.toFixed(1)}%;top:${(8 + y).toFixed(1)}%;animation-delay:${(i % 7) * 0.4}s"></i>`;
    }
    return out;
  }

  // «Отправить Светлане» — одной кнопкой, только если общая база подключена
  sendButton(fig, item) {
    const sync = this.app.game.sync, ui = this.C.ui.album;
    if (!sync) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'send'; b.textContent = ui.send;
    b.onclick = async () => {
      b.disabled = true;
      const { pic, ...rest } = item;
      if (pic) rest.src = await load(pic);                       // рисунок достаём из хранилища и отправляем картинкой
      sync.send(rest); b.textContent = ui.sent;
    };
    fig.appendChild(b);
  }

  // Карта внимания: её 26 бусин — каждая светится по тому, сколько раз она её почувствовала; ниже — её слова
  attention() {
    const s = this.P.s, ui = this.C.ui, beads = [...this.app.spine.beads].reverse();
    const chips = beads.map((b) => { const n = this.P.attention(b.id); return `<span class="att-b" style="--l:${Math.min(1, n / GLOW_FULL).toFixed(2)}" title="${esc(b.name)}">${esc(b.code)}${n ? `<i>${n}</i>` : ''}</span>`; }).join('');
    const mine = minePhrases(this.P);
    const feel = [...s.feelings].reverse().slice(0, 30).map((f) => `<li><span>${esc(f.date)}</span> ${esc(this.app.spine.byId(f.bead)?.name ?? f.bead)} — ${esc(f.feel)}</li>`).join('');
    return `<section class="album-attention"><h3>${esc(ui.album.attention)}</h3><p class="hint">${esc(ui.day.attention_hint)}</p><div class="att">${chips}</div>
      ${feel ? `<h3>${esc(ui.album.feelings)}</h3><ul class="feel-list">${feel}</ul>` : ''}
      ${mine.length ? `<h3>${esc(ui.album.phrases)}</h3><ul class="phrase-list">${mine.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</section>`;
  }

  fill(el) {
    const s = this.P.s, newest = (a) => [...a].reverse();
    const g = (k) => el.querySelector(`.album-${k} .grid`);
    if (g('looks')) for (const l of newest(s.looks)) {
      const fig = document.createElement('figure'), av = document.createElement('div');
      renderAvatar(av, l.look);
      fig.appendChild(av);
      fig.insertAdjacentHTML('beforeend', `<figcaption>${esc(l.title)} · ${esc(l.date)}</figcaption>`);
      this.sendButton(fig, { date: l.date, title: l.title, look: l.look });
      g('looks').appendChild(fig);
    }
    if (g('drawings')) for (const d of newest(s.drawings)) {
      const fig = document.createElement('figure');
      fig.innerHTML = `<img alt=""><figcaption>${esc(d.date)} · ${esc(d.title)}</figcaption>`;
      const img = fig.querySelector('img');
      if (d.src) img.src = d.src; else load(d.pic).then((src) => { if (src) img.src = src; });
      this.sendButton(fig, { date: d.date, title: d.title, pic: d.pic, src: d.src });
      g('drawings').appendChild(fig);
    }
    if (g('cards')) for (const c of newest(s.cards)) {
      const card = this.C.cards.find((x) => x.code === c.code);
      if (!card) continue;
      g('cards').insertAdjacentHTML('beforeend', `<figure class="card${card.rare ? ' rare' : ''}"><img src="art/dar/${encodeURIComponent(card.sigil)}" alt="" onerror="this.remove()"><figcaption><b>${esc(card.name)}</b><br>${esc(c.date)}</figcaption></figure>`);
    }
    if (g('feathers')) for (const n of s.feathers) {
      const ch = this.C.chapters.find((c) => c.n === n);
      g('feathers').insertAdjacentHTML('beforeend', `<figure class="feather">${featherSvg(true)}<figcaption>${esc(ch?.title ?? '')}</figcaption></figure>`);
    }
  }
}
