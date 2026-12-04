// Один день — 5–7 минут (ТЗ 2): привет → «Найди шум» → «Настройка» → карта дня → образ дня → пока.
// Второй заход за день — только «Настройка» и «Лаборатория», без новых наград.
// «Не сегодня» → «Хорошо. Лира подождёт». Пропуск дней ничего не отнимает: Юпик просто видел сон.
import { line } from './content.js';
import { today, daysBetween } from './progress.js';
import { currentChapter, nextChapter, featherDue, cardOfDay, beadOfDay, humanDate } from './chapters.js';
import { esc } from './shell.js';
import { Tuning } from './tuning.js';

const NOISE_SECONDS = 20;

export class Day {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    this.tuning = new Tuning(app);
    shell.section('day', { open: () => this.hello(), close: () => this.cleanup() });
  }

  get ui() { return this.C.ui; }
  name(id) { return this.app.spine.byId(id).name; }
  cleanup() { clearInterval(this.timer); this.app.pickHook = null; document.body.classList.remove('noise-pick'); this.tuning.cancel(); document.body.classList.remove('eyes-closed'); this.mark([]); }

  // 1. Привет. После перерыва — сначала сон Юпика. Новая глава — её открытка.
  // День всегда идёт на её позвоночнике: если в «Лаборатории» был стандартный, возвращаем её форму.
  hello() {
    const { C, P, ui, shell } = this;
    if (this.app.shapeMine === false) this.app.setShape(true);
    if (P.dayDone()) {
      return shell.say({ text: line(C, 'hello'), body: `<p>${esc(ui.day.again_today)}</p>`, actions: [
        { label: ui.nav.lab, onClick: () => shell.stop() },
        { label: ui.day.tuning_title, primary: true, onClick: () => this.tuneStep(false) }] });
    }
    const gap = P.prevLast ? daysBetween(P.prevLast, today()) : 0;
    const ch = currentChapter(C.chapters), first = !P.prevLast;
    let text = gap >= 2 ? line(C, 'after_break_dreams') : line(C, 'hello'), body = '';
    if (ch) {
      if (P.s.seenChapter !== ch.n) { text = ch.yupik; this.newChapter = ch.n; }
      body = `<div class="chapter"><small>${esc(ui.day.chapter_label)} ${ch.n} · ${esc(ch.field)}</small><h3>${esc(ch.title)}</h3>
        <p>${esc(ch.sensation)}</p><p class="mystery">${esc(ch.mystery)}</p></div>`;
    } else {
      const next = nextChapter(C.chapters);
      if (first) text = C.chapters[0].yupik;
      if (next) body = `<p class="soon">${esc(ui.day.chapter_soon)} ${esc(humanDate(next.opens))}</p>`;
    }
    if (!first) body += `<p>${esc(line(C, 'string_loosened'))}</p>`;   // новый день — снова её форма: «за ночь струна чуть ослабла»
    shell.say({ text, body, actions: [
      { label: ui.buttons.not_today, onClick: () => this.notToday() },
      { label: ui.buttons.next, primary: true, onClick: () => {
        if (this.newChapter) { P.s.seenChapter = this.newChapter; P.save(); this.newChapter = null; }   // открытка «просмотрена», только когда она пошла дальше
        P.s.words.length || P.s.wordsAsked ? this.noise() : this.words();
      } }] });
  }

  notToday() {
    this.shell.say({ text: line(this.C, 'not_today'), state: 'sleep', actions: [{ label: this.ui.buttons.close, primary: true, onClick: () => this.shell.stop() }] });
  }

  // Первый вечер: три слова про «новую себя» (можно пропустить).
  words() {
    const { ui, P } = this;
    const form = document.createElement('div');
    form.className = 'words';
    form.innerHTML = `<h3>${esc(ui.day.words_title)}</h3><p>${esc(ui.day.words_hint)}</p>` +
      [0, 1, 2].map((i) => `<input id="word-${i}" maxlength="24" autocomplete="off" placeholder="${esc(ui.day.words_placeholder)}">`).join('');
    const go = () => { P.s.wordsAsked = true; P.setWords([...form.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean)); this.noise(); };
    this.shell.say({ text: '', body: form, actions: [{ label: ui.buttons.skip, onClick: go }, { label: ui.buttons.next, primary: true, onClick: go }] });
  }

  // 2. «Найди шум»: 20 секунд с закрытыми глазами, потом коснуться 2–3 бусин. Правильных ответов нет.
  noise() {
    const { C, ui, shell } = this;
    this.app.fly(this.app.profile ? 'xray' : 'whole', 2.4);
    shell.say({ text: C.lines.find_noise[0], body: `<p class="listen">${esc(ui.day.noise_listen)}</p>`, actions: [
      { label: ui.buttons.skip, onClick: () => this.tuneStep(true) },
      { label: ui.buttons.eyes_closed, primary: true, onClick: () => this.listen() }] });
  }

  listen() {
    let left = NOISE_SECONDS;
    document.body.classList.add('eyes-closed');
    const tick = () => this.shell.say({ text: '', state: 'sleep', body: `<div class="breath-ring"><b>${left}</b><small>${esc(this.ui.day.noise_count)}</small></div>`,
      actions: [{ label: this.ui.buttons.skip, onClick: () => this.pick() }] });
    tick();
    this.app.lyre.hum?.();
    this.timer = setInterval(() => { left--; if (left <= 0) this.pick(); else tick(); }, 1000);
  }

  pick() {
    clearInterval(this.timer);
    document.body.classList.remove('eyes-closed');
    const { C, ui, shell } = this, chosen = [];
    const render = () => shell.say({ text: C.lines.find_noise.at(-1),
      body: `<p>${esc(ui.day.noise_pick)}</p><p class="picked">${chosen.length ? esc(ui.day.noise_picked) + ': ' + chosen.map((id) => esc(this.name(id))).join(', ') : ''}</p>`,
      actions: [{ label: ui.buttons.done, primary: true, disabled: !chosen.length, onClick: () => { this.shell.progress.setNoise(chosen); this.app.pickHook = null; document.body.classList.remove('noise-pick'); this.tuneStep(true, chosen); } }] });
    document.body.classList.add('noise-pick');                // на телефоне список бусин снова виден для выбора
    this.app.pickHook = (b) => {
      const i = chosen.indexOf(b.id);
      if (i >= 0) chosen.splice(i, 1); else if (chosen.length < 3) chosen.push(b.id);
      this.mark(chosen); render();
    };
    render();
  }

  mark(ids) { for (const b of this.app.spine.beads) this.app.panel.beadEls.get(b.id)?.classList.toggle('noise', ids.includes(b.id)); }

  // 3. «Настройка» — по очереди по тем бусинам, что она отметила в «Найди шум». Не отметила — бусина дня.
  tuneStep(reward, chosen = this.P.s.noise[today()] ?? []) {
    this.mark([]);
    this.queue = chosen.length ? [...chosen] : [beadOfDay(this.C.chapters)];
    this.tunedAny = false;
    this.tuneNext(reward);
  }

  tuneNext(reward) {
    const id = this.queue.shift();
    if (!id) return this.after(reward, this.tunedAny);
    const { C, ui, shell, P } = this, left = this.queue.length;
    const next = () => this.tuneNext(reward);
    shell.say({ text: ui.day.tuning_go, body: `<p class="fact"><b>${esc(this.name(id))}</b><br>${esc(C.facts[id])}</p>`,
      actions: [{ label: ui.buttons.skip, onClick: () => { this.tuning.cancel(); next(); } }] });
    this.tuning.start(id, (raw) => {
      const sec = +raw.toFixed(1), prev = P.tuned(id, sec), faster = prev != null && sec < prev;
      this.tunedAny = true;
      const praise = faster ? C.lines.tuning_praise[2] : line(C, 'tuning_praise');
      const s = ui.day.tuning_seconds;
      const body = `<p class="time"><b>${esc(this.name(id))} · ${esc(ui.day.tuning_time)}: ${sec.toFixed(1)} ${esc(s)}</b>${prev != null ? `<br><small>${esc(ui.day.tuning_prev)}: ${prev} ${esc(s)}</small>` : ''}</p>`;
      shell.yupik.hop();
      shell.say({ text: praise, body, actions: [{ label: left ? this.name(this.queue[0]) : ui.buttons.next, primary: true, onClick: next }] });
    });
  }

  // После настройки: перо (если пора), карта дня. Во второй заход за день — без наград.
  after(reward, tuned) {
    if (!reward) return this.shell.stop();
    const due = featherDue(this.C.chapters, this.P, tuned);
    if (due.length) return this.feather(due[0], () => this.after(reward, tuned));
    this.card();
  }

  feather(n, next) {
    const { C, ui, shell, P } = this, ch = C.chapters.find((c) => c.n === n);
    P.addFeather(n);
    shell.yupik.feathers(P.s.feathers.length);
    shell.yupik.hop();
    shell.say({ text: line(C, 'feather'), state: 'level', body: `<div class="feather-big" aria-hidden="true"></div><p><b>${esc(ui.day.feather_title)}</b> · ${esc(ch.title)}</p>`,
      actions: [{ label: ui.buttons.next, primary: true, onClick: next }] });
  }

  // 4. Карта дня: одна из 64, редкие реже. ЛИ-РА — Дар позвоночника.
  card() {
    const { C, ui, shell, P } = this, card = cardOfDay(C.cards, P);
    P.addCard(card.code);
    const text = card.name === 'ЛИ-РА' ? C.lines.card[2] : card.rare ? C.lines.card[1] : C.lines.card[0];
    const d = ui.day;
    shell.say({ text, state: 'level', body: `<div class="dar-card${card.rare ? ' rare' : ''}">
        <img src="art/dar/${encodeURIComponent(card.sigil)}" alt="" onerror="this.remove()">
        <div><small>${esc(d.card_title)}${card.rare ? ' · ' + esc(d.card_rare) : ''}</small><h3>${esc(card.name)}</h3>
        <p><b>${esc(d.card_field)}:</b> ${esc(card.field)}${card.color ? `<br><b>${esc(d.card_color)}:</b> ${esc(card.color)}` : ''}${card.symbol ? `<br><b>${esc(d.card_symbol)}:</b> ${esc(card.symbol)}` : ''}</p></div></div>`,
      actions: [
        ...(shell.sections.draw ? [{ label: ui.nav.draw, onClick: () => { this.bye(true); shell.open('draw'); } }] : []),
        ...(shell.sections.salon ? [{ label: ui.nav.salon, onClick: () => { this.bye(true); shell.open('salon'); } }] : []),
        { label: ui.buttons.next, primary: true, onClick: () => this.bye() }] });
  }

  // 6. Пока: Юпик засыпает. Больше заданий на сегодня нет.
  bye(silent = false) {
    this.P.finishDay();
    this.mark([]);
    if (silent) return;
    this.shell.say({ text: line(this.C, 'goodbye'), state: 'sleep', actions: [{ label: this.ui.buttons.close, primary: true, onClick: () => this.shell.stop() }] });
  }
}
