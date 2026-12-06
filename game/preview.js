// «Как видит Ульяна»: Светлана проходит игру глазами игрока — те же экраны, тексты и разделы.
// Её пробный прогресс и пробные отчёты хранятся отдельно (lira.*.preview) и не смешиваются с настоящими,
// даже если просмотр открыт на телефоне Ульяны. Вход — кнопкой на экране Светланы, выход — «Мой экран».
import { esc } from './shell.js';

export const isPreview = () => new URLSearchParams(location.search).has('view');

// Адрес той же страницы в другом режиме: просмотр (?view=1) или экран Светланы (?coach=1)
function urlFor(mode) {
  const q = new URLSearchParams(location.search);
  q.delete('coach'); q.delete('view');
  q.set(mode, '1');
  return `${location.pathname}?${q}`;
}

export const openPreview = () => { location.href = urlFor('view'); };

// Полоска сверху: «Вы смотрите как Ульяна · Сначала · Мой экран»
export function previewBar(ui) {
  const el = document.createElement('div');
  el.className = 'preview-bar';
  el.innerHTML = `<span>${esc(ui.label)}</span><button type="button" class="restart">${esc(ui.restart)}</button><button type="button" class="back">${esc(ui.back)}</button>`;
  el.querySelector('.back').onclick = () => { location.href = urlFor('coach'); };
  el.querySelector('.restart').onclick = () => {
    if (!confirm(ui.restart_confirm)) return;
    try { for (const k of Object.keys(localStorage)) if (k.endsWith('.preview')) localStorage.removeItem(k); } catch { /* приватный режим */ }
    location.reload();
  };
  document.body.appendChild(el);
}
