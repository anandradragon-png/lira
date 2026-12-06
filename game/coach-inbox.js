// Экран Светланы «Отчёты»: недели, которые игра прислала на сервер Лиры, и разбор ИИ к каждой.
// Открывается только на её устройстве: нужен личный код (сохраняется по ссылке #k=…, см. coach-week.js).
// ИИ (Claude по её подписке) работает на сервере; девочка его не видит и с ним не говорит.
import { esc } from './shell.js';
import { ranked } from './week.js';
import { showWeek } from './coach-week.js';
import { coachCode, listReports, interpret, isTrial } from './lira-api.js';

const date = (iso) => iso.split('-').reverse().slice(0, 2).join('.');

// Ответ ИИ приходит с подзаголовками «## …» и **жирным** — превращаем в простую разметку
function md(text) {
  return text.split(/\n{2,}/).map((block) => {
    const h = block.match(/^#{1,4}\s+(.+)$/);
    if (h) return `<h4>${esc(h[1])}</h4>`;
    return `<p>${esc(block).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`;
  }).join('');
}

export function startInbox(app, content) {
  const ui = content.ui.coach;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'coach-inbox'; b.textContent = ui.inbox;
  b.onclick = () => open();
  document.querySelector('.coach-bar').appendChild(b);

  async function open() {
    document.querySelector('.screen.coach')?.remove();
    const el = document.createElement('div');
    el.className = 'screen coach inbox';
    el.innerHTML = `<button type="button" class="close">${esc(content.ui.buttons.close)}</button><h2>${esc(ui.inbox_title)}</h2><div class="list"><p class="hint">${esc(ui.loading)}</p></div>`;
    el.querySelector('.close').onclick = () => el.remove();
    document.body.appendChild(el);
    const list = el.querySelector('.list');
    if (!coachCode()) { list.innerHTML = `<p class="hint">${esc(ui.inbox_locked)}</p>`; return; }
    let reports;
    try { reports = await listReports(); } catch { list.innerHTML = `<p class="hint">${esc(ui.inbox_error)}</p>`; return; }
    if (!reports.length) { list.innerHTML = `<p class="hint">${esc(ui.inbox_empty)}</p>`; return; }
    list.innerHTML = '';
    for (const r of reports) try {                   // одна битая запись не должна прятать остальные
      const row = document.createElement('button');
      row.type = 'button'; row.className = 'report';
      const top = ranked(r).slice(0, 3).map(([id, n]) => `${app.spine.byId(id)?.name ?? id} — ${n}`).join(', ');
      row.innerHTML = `<b>${esc(date(r.from))} – ${esc(date(r.to))}</b>${isTrial(r) ? ` <span class="trial">${esc(ui.trial)}</span>` : ''}${r.hasAi ? ` <span class="week">${esc(ui.ai_ready)}</span>` : ''}<small>${esc(top || ui.week_none)}</small>`;
      row.onclick = () => openReport(r);
      list.appendChild(row);
    } catch { /* пропускаем битую запись */ }
  }

  async function openReport(r) {
    const el = await showWeek(app, content, r);
    const box = document.createElement('section');
    box.className = 'ai';
    const go = (again) => {
      box.innerHTML = `<p class="hint">${esc(ui.ai_wait)}</p>`;
      interpret(r.id, again).then((text) => {
        r.hasAi = true;
        box.innerHTML = `<h3>${esc(ui.ai_title)}</h3>${md(text)}<p class="hint">${esc(ui.ai_note)}</p>`;
        const again = document.createElement('button');
        again.type = 'button'; again.textContent = ui.ai_again; again.onclick = () => go(true);
        box.appendChild(again);
      }).catch(() => { box.innerHTML = `<p class="hint">${esc(ui.inbox_error)}</p>`; box.appendChild(btn()); });
    };
    const btn = () => { const x = document.createElement('button'); x.type = 'button'; x.className = 'ai-go'; x.textContent = ui.ai_button; x.onclick = () => go(false); return x; };
    if (r.hasAi) go(false); else box.appendChild(btn());
    el.querySelector('h2 + .hint').after(box);             // разбор — сразу под датами недели, до карточек позвонков
  }
}
