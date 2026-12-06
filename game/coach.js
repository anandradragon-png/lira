// Экран Светланы (?coach=1, ТЗ 5): дни занятий, что именно делала, что прислала. Без ползунков и анкет —
// цифры обсуждаются на встречах вслух. Данные — из общей базы артефакта; если её нет (страница открыта
// не из Claude или база не подключена), показывается журнал с этого устройства, и это подписано.
import { openSync } from './sync.js';
import { renderAvatar } from './salon.js';
import { esc } from './shell.js';
import { showWeekFromLink } from './coach-week.js';
import { startInbox } from './coach-inbox.js';
import { openPreview } from './preview.js';

export function startCoach(app, content) {
  const ui = content.ui.coach;
  const bar = document.createElement('div');
  bar.className = 'coach-bar';
  document.body.appendChild(bar);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'coach-open'; b.textContent = ui.title;
  b.onclick = () => open();
  const view = document.createElement('button');
  view.type = 'button'; view.textContent = ui.view;
  view.onclick = openPreview;                                // «Как видит Ульяна»: та же игра, пробный прогресс
  bar.append(b);
  startInbox(app, content);                                  // «Отчёты»: недели с сервера и разбор ИИ
  bar.append(view);
  showWeekFromLink(app, content);                            // пришла ссылка «Моя неделя» — сразу показываем срез

  async function open() {
    if (b.disabled) return;
    document.querySelector('.screen.coach')?.remove();
    b.disabled = true;
    const sync = await openSync();
    let log, sent = [], local = false;
    if (sync) { try { [log, sent] = await Promise.all([sync.read('activity'), sync.read('sent')]); } catch { log = null; } }
    // журнал этого устройства — только читаем, чтобы не отметить «заход» за игрока
    if (!log) { try { log = JSON.parse(localStorage.getItem('lira.progress.v1'))?.log ?? []; } catch { log = []; } local = true; }
    show(log, sent, local);
    b.disabled = false;
  }

  function show(log, sent, local) {
    const days = [...new Set(log.map((e) => e.date))].sort();
    const count = (k) => log.filter((e) => e.kind === k).length;
    const el = document.createElement('div');
    el.className = 'screen coach';
    el.innerHTML = `<button type="button" class="close">${esc(content.ui.buttons.close)}</button><h2>${esc(ui.title)}</h2>
      ${local ? `<p class="hint">${esc(ui.local_note)}</p>` : ''}
      <div class="stats">${[[ui.days, days.length], [ui.last, days.at(-1) ?? ui.none], [ui.tunings, count('tuning')], [ui.feelings, count('feel')],
        [ui.looks, count('look')], [ui.drawings, count('drawing')], [ui.feathers, count('feather')]]
        .map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>
      <h3>${esc(ui.log)}</h3><ul class="log">${log.length ? [...log].reverse().slice(0, 200).map((e) =>
        `<li><span>${esc(e.date)}</span> ${esc(content.ui.coach.kinds?.[e.kind] ?? e.kind)} ${esc(e.detail ?? '')}</li>`).join('') : `<li>${esc(ui.none)}</li>`}</ul>
      <div class="sent grid"></div>`;
    el.querySelector('.close').onclick = () => el.remove();
    const grid = el.querySelector('.sent');
    for (const s of [...sent].reverse()) {
      const fig = document.createElement('figure');
      if (s.look) { const av = document.createElement('div'); renderAvatar(av, s.look); fig.appendChild(av); }
      else if (typeof s.src === 'string' && s.src.startsWith('data:image/')) { const img = new Image(); img.src = s.src; fig.appendChild(img); }
      const cap = document.createElement('figcaption'); cap.textContent = `${s.date ?? ''} ${s.title ?? ''}`;
      fig.appendChild(cap); grid.appendChild(fig);
    }
    document.body.appendChild(el);
  }
}
