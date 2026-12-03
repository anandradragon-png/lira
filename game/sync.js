// Общая база артефакта — только то, что видит Светлана (ТЗ 5): что игрок делал и что отправила.
// Без имени и без медицинских данных: дата, вид занятия, бусина и время, образ или рисунок, который она сама отправила.
// База работает, только если зритель вошёл в Claude; иначе use("db") вернёт null — тогда всё остаётся
// на её устройстве, игра от этого не меняется.
// Правила доступа при публикации: [{ path: "activity", read: "admin", write: "interact" }, { path: "sent", read: "admin", write: "interact" }]
// — игрок (Contributor) пишет, читает только Светлана (владелец).
export async function openSync() {
  const use = window.claude?.use;
  if (!use) return null;
  const db = await Promise.race([use('db').catch(() => null), new Promise((ok) => setTimeout(() => ok(null), 10000))]);
  if (!db) return null;
  let denied = false;                                   // нет прав на запись — в этот заход больше не пробуем
  const write = async (col, data, retry = true) => {
    if (denied) return;
    try { await db.collection(col).add({ ...data, at: Date.now() }); }
    catch (e) {
      if (e?.code === 'invalid_argument' || e?.code === 'revoked' || e?.code === 'not_granted') { denied = true; return; }
      if (retry) setTimeout(() => write(col, data, false), 1500 + Math.random() * 1500);   // временный сбой — ещё одна попытка
    }
  };
  return {
    log: (entry) => write('activity', entry),
    send: (item) => write('sent', item),
    async read(col) {
      const snap = await Promise.race([db.collection(col).orderBy('at').limit(1000).get(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 10000))]);
      return snap.docs.map((d) => d.data());
    }
  };
}
