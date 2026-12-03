// «Песня позвоночника» (ТЗ 3.1): огонёк бежит по струне снизу вверх, она касается экрана в такт,
// когда огонёк доходит до бусины. Позвоночник играет мелодию от копчика до атланта, дважды — около минуты.
// У каждой главы свой лад и темп. Счёт только «чисто» и «почти» — промахов нет: нота звучит в любом случае.
// Одна песня в день идёт в журнал; потом можно играть ещё — просто для себя.
import * as THREE from 'three';
import { currentChapter } from './chapters.js';
import { today } from './progress.js';
import { esc } from './shell.js';

// Лад (полутона от тоники) и шаг между нотами, с. Индекс — номер главы (0 — пролог).
const MODES = [
  [[0, 2, 4, 7, 9], 1.1], [[0, 2, 3, 5, 7, 8, 10], 1.2], [[0, 2, 4, 6, 7, 9, 11], 1.15], [[0, 2, 4, 7, 9], 1.05],
  [[0, 2, 4, 5, 7, 9, 10], 1.0], [[0, 2, 4, 5, 7, 9, 11], 1.05], [[0, 2, 3, 5, 7, 9, 10], 1.15], [[0, 3, 5, 7, 10], 1.05],
  [[0, 2, 4, 6, 7, 9, 11], 1.1], [[0, 2, 4, 6, 8, 10], 1.0]
];
const CLEAN = 0.16, ALMOST = 0.36;              // окно попадания, с

export class Rhythm {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    this.run = null;
    app.frameHooks.push((dt) => this.frame(dt));
    shell.section('song', { open: () => this.intro(), close: () => this.stop() });
  }

  intro() {
    const ui = this.C.ui.song, sung = this.P.s.songs.some((s) => s.date === today());
    this.shell.hideScreen();
    this.app.fly(this.app.profile ? 'xray' : 'whole', 2);
    this.shell.say({ text: this.C.lines.song[0], body: `<p>${esc(sung ? ui.once_today : ui.tap)}</p>`,
      actions: [{ label: this.C.ui.buttons.next, primary: true, onClick: () => this.play() }] });
  }

  // Ноты: две пробежки снизу вверх. Высота растёт с номером бусины, во второй — на терцию выше.
  notes() {
    const ch = currentChapter(this.C.chapters), [mode, step] = MODES[ch?.n ?? 0], beads = this.app.spine.beads;
    const out = [];
    for (let pass = 0; pass < 2; pass++) beads.forEach((b, i) => {
      const deg = Math.floor(i * 0.55) + pass * 2;
      const semi = mode[deg % mode.length] + 12 * Math.floor(deg / mode.length);
      out.push({ b, i, t: 2 + (pass * beads.length + i) * step, f: 110 * Math.pow(2, semi / 12) });
    });
    return out;
  }

  play() {
    const ui = this.C.ui.song;
    this.stop();
    this.app.fly(this.app.profile ? 'xray' : 'whole', 1.2);     // и при «Ещё раз» — снова весь позвоночник в кадре
    const zone = document.createElement('div');                 // во время песни касание = такт, а не поворот позвонка
    zone.className = 'tap-zone';
    zone.onpointerdown = (e) => { e.preventDefault(); this.tap(); };
    document.body.appendChild(zone);
    this.spark = this.app.fx.sprite(new THREE.Color(2.6, 2, 0.9), 3.2);
    this.run = { t: 0, notes: this.notes(), next: 0, clean: 0, almost: 0, zone };
    this.shell.say({ text: '', body: `<p class="song-flash" aria-live="polite"></p><p>${esc(ui.tap)}</p>`,
      actions: [{ label: this.C.ui.buttons.stop, onClick: () => this.shell.stop() }] });
  }

  frame(dt) {
    const r = this.run;
    if (!r) return;
    r.t += dt;
    const { notes } = r, curve = this.app.strings.mainCurve, n = this.app.spine.beads.length + 4;
    // огонёк: между прошлой и текущей бусиной
    const k = notes.findIndex((x) => x.t > r.t);
    if (k >= 0 && curve) {
      const a = notes[k - 1] ?? { i: -1, t: 0 }, b = notes[k], f = THREE.MathUtils.clamp((r.t - a.t) / (b.t - a.t), 0, 1);
      const ia = a.i > b.i ? -1 : a.i;                           // начало второй пробежки — снова от копчика
      curve.getPoint((THREE.MathUtils.lerp(ia, b.i, f) + 2) / (n - 1), this.spark.position);
      this.spark.material.opacity = 1;
    }
    // нота, которую никто не коснулся, всё равно звучит — тихо, без «промаха»
    while (r.next < notes.length && r.t > notes[r.next].t + ALMOST) { this.sound(notes[r.next], 0.35); r.next++; }
    if (r.next >= notes.length && r.t > notes.at(-1).t + 1) this.finish();
  }

  tap() {
    const r = this.run;
    if (!r || r.next >= r.notes.length) return;
    const note = r.notes[r.next], d = Math.abs(r.t - note.t);
    if (d > ALMOST) return;                                      // мимо такта — просто ничего не происходит
    const ui = this.C.ui.song, clean = d <= CLEAN;
    clean ? r.clean++ : r.almost++;
    this.sound(note, clean ? 0.9 : 0.6);
    this.app.fx.ring(note.b, clean ? 0.8 : 0.4);
    const fl = this.shell.sheet.querySelector('.song-flash');
    if (fl) { fl.textContent = clean ? ui.clean : ui.almost; fl.classList.remove('in'); void fl.offsetWidth; fl.classList.add('in'); }
    r.next++;
  }

  sound(note, strength) { this.app.lyre.pluck(note.f * 2, strength, (note.i / 13) - 1, 0); }

  finish() {
    const r = this.run, ui = this.C.ui.song;
    this.stop();
    this.P.add('songs', { clean: r.clean, almost: r.almost, title: `${r.clean}/${r.almost}` });
    this.app.fx.wave();
    this.shell.yupik.hop();
    this.shell.say({ text: this.C.lines.song[1], state: 'level', body: `<p class="time"><b>${esc(ui.result_clean)}: ${r.clean}</b> · ${esc(ui.result_almost)}: ${r.almost}</p>`,
      actions: [{ label: this.C.ui.buttons.again, onClick: () => this.play() }, { label: this.C.ui.buttons.close, primary: true, onClick: () => this.shell.stop() }] });
  }

  stop() {
    if (!this.run) return;
    this.run.zone.remove();
    if (this.spark) { this.app.stage.scene.remove(this.spark); this.spark.material.dispose(); this.spark = null; }
    this.run = null;
  }
}
