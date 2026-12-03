// Главы по дате (а не за очки), перья, карта дня и бусина дня.
// Глава открывается в свой день: пропустила неделю — новая глава всё равно ждёт.
// Перо главы выдаётся после её недели, если в ту неделю была «Настройка»; если не было — оно ждёт
// ближайшей «Настройки». Ничего не сгорает.
import { today } from './progress.js';

// Текущая глава: последняя открытая. До первой даты — null (пролог: Юпик знакомится).
export function currentChapter(chapters, date = today()) {
  let cur = null;
  for (const c of chapters) if (c.opens <= date) cur = c;
  return cur;
}

export function nextChapter(chapters, date = today()) { return chapters.find((c) => c.opens > date) ?? null; }

// Перья, которые можно выдать сейчас. justTuned — сегодня только что прошла «Настройка».
export function featherDue(chapters, progress, justTuned, date = today()) {
  const due = [];
  chapters.forEach((c, i) => {
    const end = chapters[i + 1]?.opens;
    if (progress.s.feathers.includes(c.n)) return;
    // у последней главы конца недели нет: её перо — за первую «Настройку» в ней (Юпик взлетает)
    if (!end) { if (date >= c.opens && (justTuned || progress.tunedOn(c.opens))) due.push(c.n); return; }
    if (date < end) return;
    if (progress.tunedOn(c.opens, end) || justTuned) due.push(c.n);
  });
  return due;
}

// Простой хеш строки — чтобы карта и бусина дня были одни и те же весь день.
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// Карта дня: обычные карты чаще, редкие (rare) — примерно в три раза реже; вчерашняя не повторяется.
export function cardOfDay(cards, progress, date = today()) {
  const kept = progress.cardOf(date);
  if (kept) return cards.find((c) => c.code === kept);
  const yesterday = progress.s.cards.at(-1)?.code;
  const pool = cards.filter((c) => c.code !== yesterday);
  const weights = pool.map((c) => (c.rare ? 1 : 3));
  let r = hash(date) % weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r < 0) return pool[i]; }
  return pool[0];
}

// Бусина дня — из бусин текущей главы (в прологе — из первой главы).
export function beadOfDay(chapters, date = today()) {
  const ch = currentChapter(chapters, date) ?? chapters[0];
  return ch.beads[hash(date + 'b') % ch.beads.length];
}

// Дата главы по-русски для «откроется 7 декабря».
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function humanDate(iso) { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; }
