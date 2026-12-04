// Панель: карта позвонков, пол, звук, глубина взгляда, кнопки «сбить» и «выровнять всё».
import { splitLetters, stagger, Caption, replay } from './ui-motion.js';
import { HZ_NOTE } from './vibration.js';
const $ = (id) => document.getElementById(id);
const HINT = {
  hand: 'Оттяни струну и отпусти · нажми на позвонок — руки перейдут к нему · красный — смещён, зелёный — на месте',
  auto: 'Руки сами выравнивают позвонки снизу вверх · нажми на любой позвонок, чтобы продолжить вручную'
};

export class Panel {
  constructor(app) {
    this.app = app;
    const pair = (a, b, fa, fb) => {
      $(a).onclick = () => { fa(); $(a).classList.add('on'); $(b).classList.remove('on'); };
      $(b).onclick = () => { fb(); $(b).classList.add('on'); $(a).classList.remove('on'); };
    };
    pair('g-f', 'g-m', () => app.setGender(true), () => app.setGender(false));
    // на кнопках видно состояние: «Звук вкл / выкл», «Фон вкл / выкл»
    const sound = () => {
      const L = app.lyre;
      for (const [id, on, name] of [['s-music', L.on, 'Звук'], ['s-bg', L.bgOn, 'Фон']]) {
        $(id).classList.toggle('on', on); $(id).setAttribute('aria-pressed', on); $(id).textContent = `${name} ${on ? 'вкл' : 'выкл'}`;
      }
    };
    $('s-bg').onclick = () => { app.lyre.setBackground(!app.lyre.bgOn); sound(); };
    $('s-music').onclick = () => { app.lyre.setOn(!app.lyre.on); sound(); };
    sound();
    $('depth').oninput = (e) => app.setDepth(+e.target.value, true);
    $('scramble').onclick = () => app.scramble();
    $('m-auto').onclick = () => app.setMode('auto');
    $('m-hand').onclick = () => app.setMode('hand');
    $('start').onclick = () => app.begin();
    $('cap-hz').textContent = HZ_NOTE;
    this.caption = new Caption($('cap-sec'), $('cap-line'));
    if (app.profile && !app.soft) {
      document.querySelector('.brand p').textContent = app.profile.subtitle;
      document.querySelector('.brand h1').textContent = app.profile.title;
      $('scramble').textContent = app.profile.restoreLabel;
    }
    if (app.profile?.name && !app.soft) document.querySelector('.intro h2').textContent = app.profile.name;
    if (app.profile?.intro && !app.soft) document.querySelector('.intro .card p').textContent = app.profile.intro;
    splitLetters(document.querySelector('.intro h2'));
    this.buildBeads();
  }

  buildBeads() {
    const nav = $('beads'); nav.innerHTML = '';
    this.beadEls = new Map();
    let prevKind = null;
    for (const b of this.app.spine.beads) {
      const el = document.createElement('button');
      el.className = 'bead' + (prevKind && prevKind !== b.kind && !(prevKind === 'Co' && b.kind === 'S') ? ' gap' : '');
      el.innerHTML = `<i></i><span>${b.code}</span>`;
      el.title = b.name;
      el.onclick = () => this.app.select(b, true);
      nav.appendChild(el);
      this.beadEls.set(b.id, el);
      prevKind = b.kind;
    }
    stagger(nav);
  }

  refresh() {
    for (const b of this.app.spine.beads) {
      const el = this.beadEls.get(b.id);
      const ok = b.align > 0.95;
      if (ok && !el.classList.contains('ok')) replay(el, 'pop');
      el.classList.toggle('ok', ok);
      el.classList.toggle('sel', this.app.selected === b);
    }
    $('depth').value = this.app.depth;
    const s = this.app.selected;
    this.caption.set(s ? s.name : '');
    this.caption.progress(s ? s.align : 0);
    const auto = this.app.mode === 'auto';
    $('m-auto').classList.toggle('on', auto); $('m-hand').classList.toggle('on', !auto);
    $('m-auto').classList.toggle('busy', !!this.app.aligning);
    $('cap-hint').textContent = (this.app.hints ?? HINT)[this.app.mode];
    $('cap-hz').hidden = !s;
  }

  hideIntro() { $('intro').classList.add('gone'); }
  ready() { $('loading').style.setProperty('--p', 1); setTimeout(() => $('loading').classList.add('gone'), 300); }
}
