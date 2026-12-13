// Один день — 5–7 минут, всё вокруг внимания к позвоночнику:
// привет (Юпик помнит её ощущения) → «Три вдоха» → «Послушай спину» (глаза закрыты, отметить позвонки) →
// «Настройка» каждой отмеченной бусины и бусины недели: почувствовать → тянуть на выдохе → «что изменилось?» →
// перо (за внимание к участку недели) → по желанию рисунок «как ощущается спина» → Юпик засыпает.
// Без секундомера: скорость учит торопиться, а внимание — замедляться. Второй заход за день — без наград.
import { line } from './content.js';
import { today, daysBetween } from './progress.js';
import { currentChapter, nextChapter, featherDue, cardOfDay, beadOfDay, humanDate } from './chapters.js';
import { esc } from './shell.js';
import { Tuning } from './tuning.js';
import { applyGlow } from './glow.js';
import { weekSlice } from './week.js';
import { phraseOn, phraseToday, pickPhrase, showPhrase } from './phrase.js';
import { featherSvg } from './feather.js';
import { pickHint } from './pick-hint.js';
import { breath, setRate } from '../js/breath.js';
import { FEATURES, NOISE_SECONDS, ARRIVE_BREATHS, ARRIVE_RATE } from './config.js';

export class Day {
  constructor(app, shell) {
    Object.assign(this, { app, shell, C: shell.content, P: shell.progress });
    this.tuning = new Tuning(app);
    app.frameHooks.push(() => this.ring?.());
    shell.section('day', { open: () => this.hello(), close: () => this.cleanup() });
  }

  get ui() { return this.C.ui; }
  name(id) { return this.app.spine.byId(id).name; }
  cleanup() {
    clearInterval(this.timer); this.ring = null; setRate(14, this.app.time);
    this.app.pickHook = null; this.tuning.cancel(); this.mark([]); this.hint?.();
    document.body.classList.remove('noise-pick', 'eyes-closed');
  }

  // 1. Привет. После перерыва — сон Юпика. Новая глава — её открытка. Юпик помнит, что она чувствовала в прошлый раз.
  hello() {
    const { C, P, ui, shell } = this;
    this.cleanup();                                             // «День» нажали посреди дня — прежние шаги останавливаем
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
      body = `<div class="chapter"><small>${esc(ui.day.chapter_label)} ${ch.n}</small><h3>${esc(ch.title)}</h3>
        <p class="mystery">${esc(ch.mystery)}</p><p><b>${esc(ui.day.week_place)}:</b> ${esc(ch.place)}. ${esc(ui.day.week_place_hint)}</p></div>`;
    } else {
      const next = nextChapter(C.chapters);
      if (first) text = C.chapters[0].yupik;
      if (next) body = `<p class="soon">${esc(ui.day.chapter_soon)} ${esc(humanDate(next.opens))}</p>`;
    }
    const last = P.lastFeelings();
    if (last.length) body += `<p class="memory"><b>${esc(ui.day.yesterday)}:</b> ${last.map((f) => `${esc(this.name(f.bead))} — ${esc(f.feel)}`).join(', ')}</p>`;
    if (this.newChapter && Object.keys(weekSlice(P).picks).length) body += `<p class="week">${esc(ui.day.week_ready)}</p>`;   // раз в неделю: срез готов
    if (!first) body += `<p>${esc(line(C, 'string_loosened'))}</p>`;
    shell.say({ text, body, actions: [
      { label: ui.buttons.not_today, onClick: () => this.notToday() },
      { label: ui.buttons.next, primary: true, onClick: () => {
        if (this.newChapter) { P.s.seenChapter = this.newChapter; P.save(); this.newChapter = null; }
        P.s.words.length || P.s.wordsAsked ? this.arrive() : this.words();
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
    const go = () => { P.s.wordsAsked = true; P.setWords([...form.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean)); this.arrive(); };
    this.shell.say({ text: '', body: form, actions: [{ label: ui.buttons.skip, onClick: go }, { label: ui.buttons.next, primary: true, onClick: go }] });
  }

  // 2. «Три вдоха»: три медленных вдоха в ритме рёбер на экране (6 в минуту, без задержек дыхания).
  arrive() {
    const { ui, shell, app } = this;
    app.setDepth(1);                                            // в практике позвонки всегда видны: кожа прозрачная
    app.fly(app.profile ? 'xray' : 'whole', 2.4);
    setRate(ARRIVE_RATE, app.time);
    const box = document.createElement('div');
    box.innerHTML = `<p>${esc(ui.day.arrive_text)}</p><div class="breath-ring live"><b></b></div>`;
    const ring = box.querySelector('.breath-ring'), word = ring.querySelector('b');
    let prev = breath(app.time), rising = breath(app.time + 0.05) > prev, count = 0;   // начинаем в той фазе, где сейчас рёбра
    const go = () => { this.ring = null; setRate(14, app.time); this.noise(); };
    this.ring = () => {
      const s = breath(app.time);
      ring.style.transform = `scale(${(1 + 0.22 * (s + 1) / 2).toFixed(3)})`;
      if (s > prev + 1e-4 && !rising) rising = true;               // начался вдох
      else if (s < prev - 1e-4 && rising) { rising = false; count++; }   // вдох закончился — один раз на вдох
      word.textContent = rising ? ui.day.inhale : ui.day.exhale;
      prev = s;
      if (count >= ARRIVE_BREATHS && s < -0.95) go();             // после третьего выдоха
    };
    shell.say({ text: '', state: 'sleep', body: box, actions: [{ label: ui.buttons.skip, onClick: go }] });
  }

  // 3. «Послушай спину»: глаза закрыты, слушать спину; потом коснуться 1–3 бусин. Правильных ответов нет.
  noise() {
    const { C, ui, shell } = this;
    shell.say({ text: C.lines.find_noise[0], body: `<p class="listen">${esc(ui.day.noise_listen)}</p>`, actions: [
      { label: ui.buttons.skip, onClick: () => this.pick() },
      { label: ui.buttons.eyes_closed, primary: true, onClick: () => this.listen() }] });
  }

  listen() {
    let left = NOISE_SECONDS;
    document.body.classList.add('eyes-closed');
    const { body } = this.shell.say({ text: '', state: 'sleep', body: `<div class="breath-ring"><b>${left}</b><small>${esc(this.ui.day.noise_count)}</small></div>`,
      actions: [{ label: this.ui.buttons.skip, onClick: () => this.pick() }] });
    const num = body.querySelector('b');                       // меняем только число — кнопка «Пропустить» не пересоздаётся
    this.app.lyre.hum?.();
    this.timer = setInterval(() => { left--; if (left <= 0) this.pick(); else num.textContent = left; }, 1000);
  }

  pick() {
    clearInterval(this.timer);
    document.body.classList.remove('eyes-closed');
    const { C, ui, shell } = this, chosen = [];
    const render = () => shell.say({ text: C.lines.find_noise.at(-1),
      body: `<p>${esc(ui.day.noise_pick)}</p><p class="picked">${chosen.length ? esc(ui.day.noise_picked) + ': ' + chosen.map((id) => esc(this.name(id))).join(', ') : ''}</p>`,
      actions: [
        { label: ui.buttons.skip, onClick: () => this.done(chosen) },
        { label: ui.buttons.done, primary: true, disabled: !chosen.length, onClick: () => this.done(chosen) }] });
    document.body.classList.add('noise-pick');
    this.hint = pickHint(this.app);
    this.app.pickHook = (b) => {
      this.hint?.(); this.hint = null;
      const i = chosen.indexOf(b.id);
      if (i >= 0) chosen.splice(i, 1); else if (chosen.length < 3) chosen.push(b.id);
      this.mark(chosen); render();
    };
    render();
  }

  done(chosen) {
    if (chosen.length) this.P.setNoise(chosen);
    applyGlow(this.app, this.P);
    this.app.pickHook = null; document.body.classList.remove('noise-pick'); this.hint?.(); this.hint = null;
    this.tuneStep(true, chosen);
  }

  mark(ids) { for (const b of this.app.spine.beads) { b.marked = ids.includes(b.id); this.app.panel.beadEls.get(b.id)?.classList.toggle('noise', b.marked); } }

  // 4. «Настройка»: отмеченные бусины по очереди, затем бусина недели (участок главы), если её не отметили.
  tuneStep(reward, chosen = this.P.s.noise[today()] ?? []) {
    this.mark([]);
    const week = beadOfDay(this.C.chapters);
    this.queue = [...chosen.map((id) => ({ id })), ...(chosen.includes(week) ? [] : [{ id: week, week: true }])];
    this.tunedToday = [];
    this.tuneNext(reward);
  }

  tuneNext(reward) {
    const item = this.queue.shift();
    if (!item) return this.after(reward);
    const { C, ui, shell } = this, id = item.id;
    const head = `${item.week ? `<p class="week">${esc(ui.day.week_bead)}</p>` : ''}<p class="fact"><b>${esc(this.name(id))}</b><br>${esc(C.facts[id])}</p>`;
    this.app.setDepth(1);                                       // если в «Лаборатории» оставили кожу — снова видим кость
    this.app.select(this.app.spine.byId(id), true);
    // сначала — почувствовать её в теле, потом тянуть струны
    shell.say({ text: ui.day.feel_first, body: head, actions: [
      { label: ui.buttons.skip, onClick: () => this.tuneNext(reward) },
      { label: ui.day.feel_ready, primary: true, onClick: () => this.pull(item, reward, head) }] });
  }

  pull(item, reward, head) {
    const { ui, shell } = this, id = item.id;
    shell.say({ text: ui.day.tune_hint, body: head, actions: [{ label: ui.buttons.skip, onClick: () => { this.tuning.cancel(); this.tuneNext(reward); } }] });
    this.tuning.start(id, (raw) => {
      this.P.tuned(id, raw);                                     // время — только в журнал для Светланы, ей не показываем
      this.tunedToday.push(id);
      shell.yupik.hop();
      this.feel(id, (f) => this.phrase(reward, f, () => this.tuneNext(reward)));
    });
  }

  // «Что изменилось в ощущении?» — её слово становится светом бусины и памятью Юпика на завтра
  feel(id, next) {
    const { C, ui, shell, P } = this;
    const praise = C.lines.tuning_praise.filter((_, i) => i !== 2);   // без «быстрее, чем в прошлый раз»
    const box = document.createElement('div');
    box.innerHTML = `<p>${esc(ui.day.feel_after)}</p><div class="choices"></div>`;
    for (const f of ui.day.feelings) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = f;
      b.onclick = () => { P.feel(id, f); applyGlow(this.app, P); next(f); };
      box.querySelector('.choices').appendChild(b);
    }
    shell.say({ text: praise[Math.floor(Math.random() * praise.length)], body: box, actions: [{ label: ui.buttons.skip, onClick: () => next() }] });
  }

  // Фраза дня — раз в день, после первой настройки с наградой, под её слово (phrase.js)
  phrase(reward, feel, next) {
    const text = phraseOn() && reward && !phraseToday(this.P) ? pickPhrase(this.C.phrases, this.P, feel) : null;
    if (text) showPhrase(this.shell, this.ui, this.P, text, next); else next();
  }

  // После настройки: перо (за внимание к участку недели), карта дня — если включена, рисунок — по желанию.
  after(reward) {
    if (!reward) return this.shell.stop();
    const due = featherDue(this.C.chapters, this.P, this.tunedToday);
    if (due.length) return this.feather(due[0], () => this.after(reward));
    if (FEATURES.cards && !this.cardShown) { this.cardShown = true; return this.card(); }
    this.offerDraw();
  }

  feather(n, next) {
    const { C, ui, shell, P } = this, ch = C.chapters.find((c) => c.n === n);
    P.addFeather(n);
    shell.yupik.feathers(P.s.feathers.length);
    shell.yupik.hop();
    shell.say({ text: P.s.feathers.length === 1 ? C.lines.feather[0] : line(C, 'feather'), state: 'level', body: `${featherSvg()}<p><b>${esc(ui.day.feather_title)}</b> · ${P.s.feathers.length} ${esc(ui.day.feather_count)}</p><p>${esc(ch.title)}</p>`,
      actions: [{ label: ui.buttons.next, primary: true, onClick: next }] });
  }

  offerDraw() {
    const { ui, shell } = this;
    if (!shell.sections.draw) return this.bye();
    shell.say({ text: ui.day.draw_offer, actions: [
      { label: ui.buttons.skip, onClick: () => this.bye() },
      { label: ui.nav.draw, primary: true, onClick: () => { this.bye(true); shell.open('draw'); } }] });
  }

  card() {
    const { C, ui, shell, P } = this, card = cardOfDay(C.cards, P), d = ui.day;
    P.addCard(card.code);
    shell.say({ text: card.rare ? C.lines.card[1] : C.lines.card[0], state: 'level', body: `<div class="dar-card${card.rare ? ' rare' : ''}">
        <img src="art/dar/${encodeURIComponent(card.sigil)}" alt="" onerror="this.remove()"><div><small>${esc(d.card_title)}</small><h3>${esc(card.name)}</h3></div></div>`,
      actions: [{ label: ui.buttons.next, primary: true, onClick: () => this.after(true) }] });
  }

  // 6. Пока: Юпик засыпает и повторяет, что она сегодня почувствовала. Больше заданий на сегодня нет.
  bye(silent = false) {
    const { P, ui, C, shell } = this;
    P.finishDay();
    this.mark([]);
    if (silent) return;
    const todays = P.s.feelings.filter((f) => f.date === today());
    const body = todays.length ? `<p class="memory"><b>${esc(ui.day.today_summary)}:</b> ${todays.map((f) => `${esc(this.name(f.bead))} — ${esc(f.feel)}`).join(', ')}</p>` : '';
    shell.say({ text: line(C, 'goodbye'), state: 'sleep', body, actions: [{ label: ui.buttons.close, primary: true, onClick: () => shell.stop() }] });
  }
}
