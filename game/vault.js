// Хранилище рисунков и фото (IndexedDB). Отдельно от прогресса: картинки тяжёлые, а основной прогресс
// (дни, перья, карты) должен сохраняться всегда — даже если места под картинки не хватит.
const DB = 'lira-vault', STORE = 'pics';

function open() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((ok, fail) => {
    const tx = db.transaction(STORE, mode), req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = tx.onabort = () => fail(tx.error);
  });
}

// Сохранить картинку (data:URL). Возвращает id или null, если хранилище недоступно.
export async function keep(src) {
  const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  try { await run('readwrite', (s) => s.put(src, id)); return id; } catch { return null; }
}

export async function load(id) {
  try { return (await run('readonly', (s) => s.get(id))) ?? null; } catch { return null; }
}
