// Связь игры с сервером Лиры (HOSTKEY, Париж): игра отправляет срез недели, экран Светланы читает
// отчёты и просит разбор ИИ. Без имени: устройство помечено случайным номером (lira.player).
const API = 'https://claude.yupland.io/lira';        // общий Caddy сервера → служба lira-api
import { isPreview } from './preview.js';
const KEY = 'lira.coach.key';

export function playerId() {
  try {
    const key = isPreview() ? 'lira.player.preview' : 'lira.player';   // просмотр Светланы: номер с «svet» — отчёт пробный
    let id = localStorage.getItem(key);
    if (!id) { id = (isPreview() ? 'svet' : '') + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(key, id); }
    return id;
  } catch { return null; }
}

export const isTrial = (r) => r.player.startsWith('svet');
export const coachCode = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

async function call(path, { method = 'GET', body, auth = false, timeout = 15000 } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = `Bearer ${coachCode()}`;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(API + path, { method, headers, body: body && JSON.stringify(body), signal: ctl.signal, redirect: 'error' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? String(r.status));
    return j;
  } finally { clearTimeout(t); }
}

// Игра: отправить неделю. true — дошло до Светланы
export async function postReport(slice) {
  const player = playerId();
  if (!player) return false;
  try { return (await call('/report', { method: 'POST', body: { player, slice } })).ok === true; } catch { return false; }
}

// Экран Светланы
export const listReports = () => call('/reports', { auth: true }).then((j) => { if (!Array.isArray(j.reports)) throw new Error('нет списка'); return j.reports; });
export const interpret = (id, again = false) => call('/interpret', { method: 'POST', body: { id, again }, auth: true, timeout: 280000 }).then((j) => { if (typeof j.text !== 'string') throw new Error('нет текста'); return j.text; });
