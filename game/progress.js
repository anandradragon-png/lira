// Прогресс игрока на её устройстве (localStorage). Правило ТЗ: ничего не отнимается.
// Всё только добавляется: дни, настройки, карты, перья, образы, рисунки. Нет серий, нет «сгорания».
// Если хранилище недоступно (приватное окно), игра работает с памятью вкладки — просто не запомнит.
const KEY = 'lira.progress.v1';

const blank = () => ({
  v: 1, first: null, last: null,
  days: [],          // даты (ГГГГ-ММ-ДД), когда было хоть одно занятие
  done: {},          // дата → true: дневной цикл пройден до «Пока»
  noise: {},         // дата → бусины, которые «шумели»
  tuning: {},        // бусина → лучшее своё время, с
  cards: [],         // { date, code }
  feathers: [],      // номера глав, чьё перо получено
  looks: [], drawings: [], songs: [],
  words: [],         // три слова про «новую себя»
  log: []            // { date, kind, detail } — для экрана Светланы
});

// Объединить два состояния: списки — без потерь (объединение), «лучшее время» — меньшее, остальное — новое.
function merge(a, b) {
  const out = { ...a, ...b };
  for (const k of ['days', 'feathers']) out[k] = [...new Set([...(a[k] ?? []), ...(b[k] ?? [])])].sort((x, y) => (x > y) - (x < y));
  for (const k of ['cards', 'looks', 'drawings', 'songs', 'log']) {
    const seen = new Set(), list = [];
    for (const x of [...(a[k] ?? []), ...(b[k] ?? [])]) { const key = JSON.stringify(x); if (!seen.has(key)) { seen.add(key); list.push(x); } }
    out[k] = list;
  }
  for (const k of ['done', 'noise']) out[k] = { ...(a[k] ?? {}), ...(b[k] ?? {}) };
  out.tuning = { ...(a.tuning ?? {}) };
  for (const [id, t] of Object.entries(b.tuning ?? {})) out.tuning[id] = Math.min(t, out.tuning[id] ?? Infinity);
  return out;
}

export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }

export class Progress {
  constructor() {
    this.s = blank();
    try { const raw = localStorage.getItem(KEY); if (raw) this.s = { ...blank(), ...JSON.parse(raw) }; } catch { /* приватный режим */ }
    this.pending = [];
    this.prevLast = this.s.last;                   // когда была до этого захода — для «снов» Юпика
    const t = today();
    this.s.first ??= t;
    this.s.last = t;
    this.save();
  }

  // Сохранение с объединением: если игра открыта в двух вкладках, ни одна не затрёт то, что добавила другая.
  // Картинки здесь не лежат (они в vault.js), поэтому места хватает надолго.
  save() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.s = merge(JSON.parse(raw), this.s);
      localStorage.setItem(KEY, JSON.stringify(this.s));
    } catch { /* приватный режим или нет места — игра идёт дальше в памяти вкладки */ }
  }

  // Занятие засчитывается за день (для ранга и пера) и пишется в журнал.
  did(kind, detail = null) {
    const t = today();
    if (!this.s.days.includes(t)) this.s.days.push(t);
    const entry = { date: t, kind, detail };
    this.s.log.push(entry);
    this.save();
    if (this.onLog) { try { this.onLog(entry); } catch { /* журнал для Светланы не должен мешать игре */ } }
    else this.pending.push(entry);                 // база ещё не готова — дошлём, когда подключится
  }

  dayDone() { return !!this.s.done[today()]; }
  finishDay() { this.s.done[today()] = true; this.save(); }

  setNoise(ids) { this.s.noise[today()] = ids; this.did('noise', ids.join(' ')); }

  // Своё время настройки: сравнение только с собой. Возвращает прошлое лучшее (или null).
  tuned(bead, seconds) {
    const prev = this.s.tuning[bead] ?? null;
    seconds = +seconds.toFixed(1);                 // сравниваем то, что она видит на экране
    if (prev == null || seconds < prev) this.s.tuning[bead] = seconds;
    this.did('tuning', `${bead} ${seconds}`);
    return prev;
  }
  tunedOn(from, to) { return this.s.log.some((e) => e.kind === 'tuning' && e.date >= from && (!to || e.date < to)); }

  cardOf(date) { return this.s.cards.find((c) => c.date === date)?.code ?? null; }
  addCard(code) { const t = today(); if (!this.cardOf(t)) { this.s.cards.push({ date: t, code }); this.save(); } }

  addFeather(n) { if (!this.s.feathers.includes(n)) { this.s.feathers.push(n); this.s.log.push({ date: today(), kind: 'feather', detail: String(n) }); this.save(); } }

  add(list, item) { this.s[list].push({ date: today(), ...item }); this.did(list.replace(/s$/, ''), item.title ?? null); }

  setWords(words) { this.s.words = words; this.save(); }

  // Ранг Лиры по дням с занятиями: белая с первого дня → фиолетовая (5) → серебряная (15) → золотая (30).
  rank() { const n = this.s.days.length; return n >= 30 ? 'gold' : n >= 15 ? 'silver' : n >= 5 ? 'violet' : 'white'; }
}
