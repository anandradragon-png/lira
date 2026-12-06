// Срез недели: куда за последние 7 дней чаще всего тянулось её внимание («Послушай спину») и что она
// чувствовала после настройки. Ей — короткий список; Светлане — на сервер Лиры (её экран «Отчёты»),
// запасной путь — ссылкой (?coach=1#w=…). Без имени: только номера позвонков и её слова.
import { today } from './progress.js';
import { esc } from './shell.js';
import { postReport } from './lira-api.js';

const SITE = 'https://anandradragon-png.github.io/lira/';
const back = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - n); return today(d); };
const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);

// picks: позвонок → в сколько дней она его отмечала; feel: позвонок → её слова после настройки
export function weekSlice(progress, to = today()) {
  const from = back(to, 6), picks = {}, feel = {}, seen = new Set(), phrases = { mine: [], not: [] };
  for (const e of progress.s.log) {
    if (e.date < from || e.date > to) continue;
    const parts = String(e.detail ?? '').split(' ');
    if (e.kind === 'noise') for (const id of parts.filter(Boolean)) {
      if (!seen.has(e.date + id)) { seen.add(e.date + id); picks[id] = (picks[id] ?? 0) + 1; }
    }
    if (e.kind === 'feel' && parts[0]) (feel[parts[0]] ??= []).push(parts.slice(1).join(' '));
    if (e.kind === 'phrase' && phrases[parts[0]]) phrases[parts[0]].push(parts.slice(1).join(' '));
  }
  return { from, to, picks, feel, phrases };
}

export const ranked = (slice) => Object.entries(slice.picks).sort((a, b) => b[1] - a[1]);
export const weekLink = (slice) => `${SITE}?coach=1#w=${encodeURIComponent(JSON.stringify(slice))}`;

// Её вид: «Куда чаще всего тянулось внимание» — до трёх позвонков и кнопка «Отправить Светлане»
export function weekBlock(app, slice, ui) {
  const el = document.createElement('section');
  el.className = 'album-week';
  const top = ranked(slice).slice(0, 3);
  el.innerHTML = `<h3>${esc(ui.title)}</h3><p class="hint">${esc(ui.hint)}</p>` + (top.length
    ? `<ul class="feel-list">${top.map(([id, n]) => `<li>${esc(app.spine.byId(id)?.name ?? id)} — ${n} ${esc(plural(n, ui.days))}</li>`).join('')}</ul>`
    : `<p class="empty">${esc(ui.empty)}</p>`);
  if (!top.length && !Object.keys(slice.feel).length && !slice.phrases.mine.length && !slice.phrases.not.length) return el;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'send'; b.textContent = ui.send;
  b.onclick = () => sendWeek(slice, ui, b);
  el.appendChild(b);
  return el;
}

// Отправить: сразу на экран Светланы через сервер Лиры. Сервер не ответил — запасной путь:
// меню «Поделиться» телефона (WhatsApp, Telegram, почта); нет меню — копируем ссылку
async function sendWeek(slice, ui, b) {
  b.disabled = true;
  const ok = await postReport(slice);
  b.disabled = false;
  if (ok) { b.textContent = ui.sent; return; }
  const url = weekLink(slice), text = ui.share_text;
  try {
    if (navigator.share) { await navigator.share({ text, url }); b.textContent = ui.sent; return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text}: ${url}`); b.textContent = ui.copied; }
  catch { prompt(ui.copied, url); }
}
