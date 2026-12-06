// Фраза дня (решение Светланы 07.12.2026): одна в день, после первой настройки — сказать про себя на выдохе.
// Подбирается под её слово после настройки: «тяжелее», «покалывает» — доброта к себе; «легче», «теплее»… — радость.
// «Моя» — на полку «Мои фразы» в Альбоме; «Не моя» — пропадает на 30 дней. Выбор виден Светлане в отчёте недели.
// Тексты — content/phrases.json; к Ульяне попадают только после «да» Светланы (FEATURES.phrase), до того — в её просмотре.
import { esc } from './shell.js';
import { today } from './progress.js';
import { FEATURES } from './config.js';
import { isPreview } from './preview.js';

export const phraseOn = () => FEATURES.phrase === true || (FEATURES.phrase === 'preview' && isPreview());

const MOOD = { тяжелее: 'heavy', покалывает: 'heavy', теплее: 'light', легче: 'light', спокойнее: 'light', ровнее: 'light' };
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return today(d); };

// Последний её выбор по каждой фразе: { text, date, pick: 'mine' | 'not' }
function choices(P) {
  const out = {};
  for (const e of P.s.phrases) if (e.pick !== 'shown') out[e.text] = e;
  return out;
}
export const minePhrases = (P) => Object.values(choices(P)).filter((e) => e.pick === 'mine').map((e) => e.text);
export const phraseToday = (P) => P.s.phrases.some((e) => e.date === today());

// Сначала — под настроение и давно не виденные; «не моя» за последние 30 дней не показывается вовсе
export function pickPhrase(list, P, feel) {
  const c = choices(P), mood = MOOD[feel] ?? 'any';
  const seen = new Set(P.s.phrases.filter((e) => e.date >= ago(14)).map((e) => e.text));
  const allowed = list.filter((p) => !(c[p.text]?.pick === 'not' && c[p.text].date >= ago(30)));
  const tiers = [(p) => p.mood === mood && !seen.has(p.text), (p) => p.mood === 'any' && !seen.has(p.text),
    (p) => p.mood === mood || p.mood === 'any', () => true];
  for (const fits of tiers) {
    const pool = allowed.filter(fits);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)].text;
  }
  return null;
}

export function showPhrase(shell, ui, P, text, next) {
  P.phrase(text, 'shown');
  const pick = (p) => () => { P.phrase(text, p); next(); };
  shell.say({ text: ui.phrase.yupik, body: `<p class="phrase">${esc(text)}</p>`, actions: [
    { label: ui.buttons.skip, onClick: next },
    { label: ui.phrase.not, onClick: pick('not') },
    { label: ui.phrase.mine, primary: true, onClick: pick('mine') }] });
}
