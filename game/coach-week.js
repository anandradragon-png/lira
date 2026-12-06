// Экран Светланы: срез недели — с сервера («Отчёты», coach-inbox.js) или присланный ссылкой (?coach=1#w=…). Позвонки по тому, как часто к ним
// тянулось внимание, её слова после настройки и психосоматика позвонка — для работы на ближайшей сессии.
// Психосоматика видна только здесь: в игре её нет.
import { ranked } from './week.js';
import { esc } from './shell.js';

const plural = (n, [one, few, many]) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many);
const date = (iso) => iso.split('-').reverse().slice(0, 2).join('.');

function fromLink() {
  const m = location.hash.match(/^#w=(.+)$/);
  if (!m) return null;
  try { const s = JSON.parse(decodeURIComponent(m[1])); return s && s.picks && s.feel ? s : null; } catch { return null; }
}

const KEY = 'lira.coach.key';

// Личная ссылка Светланы (#k=…) один раз запоминает код на её устройстве
function keepKey() {
  const m = location.hash.match(/^#k=([\w-]+)$/);
  if (!m) return false;
  try { localStorage.setItem(KEY, m[1]); } catch { /* приватный режим */ }
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}

// Психосоматика: на этом компьютере — открытым файлом; на сайте — расшифровать личным кодом
async function loadPsy() {
  const open = await fetch('content/psychosomatics.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (open) return open;
  const code = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
  if (!code) return null;
  try {
    const lock = await fetch('content/psychosomatics.lock.json').then((r) => r.json());
    const bin = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bin(lock.salt), iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bin(lock.iv) }, key, bin(lock.data))));
  } catch { return null; }
}

export async function showWeekFromLink(app, content) {
  if (keepKey()) alert(content.ui.coach.key_saved);
  const slice = fromLink();
  if (slice) showWeek(app, content, slice);
}

// Экран одной недели — и для ссылки, и для отчёта с сервера (тогда снизу добавляется разбор ИИ)
export async function showWeek(app, content, slice) {
  const psy = await loadPsy();
  const ui = content.ui.coach, name = (id) => app.spine.byId(id)?.name ?? id;
  const ids = [...ranked(slice).map(([id]) => id), ...Object.keys(slice.feel).filter((id) => !(id in slice.picks))];
  const card = (id) => {
    const n = slice.picks[id] ?? 0, p = psy?.[id] ?? {}, feel = slice.feel[id] ?? [];
    return `<section class="week-bead"><h3>${esc(name(id))}${n ? ` · ${n} ${esc(plural(n, ui.days_word))}` : ''}</h3>
      ${feel.length ? `<p><small>${esc(ui.week_feel)}:</small> ${feel.map(esc).join(', ')}</p>` : ''}
      ${p.theme ? `<p><small>${esc(ui.week_theme)}:</small> <b>${esc(p.theme)}</b></p>` : ''}
      ${p.program ? `<p><small>${esc(ui.week_program)}:</small> ${esc(p.program)}</p>` : ''}
      ${p.resource ? `<p><small>${esc(ui.week_resource)}:</small> ${esc(p.resource)}</p>` : ''}
      ${(p.more ?? []).map((m) => `<p><small>${esc(m.author)}${m.level ? ` (${esc(m.level)})` : ''}:</small> ${esc(m.text)}</p>`).join('')}</section>`;
  };
  const phr = (k, title) => (slice.phrases?.[k]?.length ? `<p><small>${esc(title)}:</small> ${slice.phrases[k].map((t) => `«${esc(t)}»`).join(', ')}</p>` : '');
  const el = document.createElement('div');
  el.className = 'screen coach week';
  el.innerHTML = `<button type="button" class="close">${esc(content.ui.buttons.close)}</button>
    <h2>${esc(ui.week_title)}</h2><p class="hint">${esc(ui.week_from)} ${esc(date(slice.from))} ${esc(ui.week_to)} ${esc(date(slice.to))}</p>
    ${ids.length ? `<h3>${esc(ui.week_attention)}</h3>${ids.map(card).join('')}` : `<p>${esc(ui.week_none)}</p>`}
    ${phr('mine', ui.week_phrases_mine)}${phr('not', ui.week_phrases_not)}
    <p class="hint">${esc(psy ? ui.week_note : ui.week_locked)}</p>`;
  el.querySelector('.close').onclick = () => el.remove();
  document.body.appendChild(el);
  return el;
}
