// Подсказка на шаге «Отметь позвонки»: по её позвоночнику снизу вверх бежит мягкая золотая волна —
// позвонки по очереди вспыхивают контуром, и видно, что нажимать можно прямо на спине.
// Без рук и стрелок. Гаснет после первого касания. Свечение рисует js/main.js по полю b.hint.
const CYCLE = 3.2;            // секунд на один проход волны снизу вверх
const WIDTH = 2.2;            // сколько позвонков светится одновременно

export function pickHint(app) {
  const beads = app.spine.beads, t0 = app.time;
  const hook = () => {
    const head = (((app.time - t0) % CYCLE) / CYCLE) * (beads.length + WIDTH * 2) - WIDTH;
    for (const b of beads) b.hint = Math.max(0, 1 - Math.abs(b.index - head) / WIDTH) * 6;
  };
  app.frameHooks.push(hook);
  return () => {
    const n = app.frameHooks.indexOf(hook);
    if (n >= 0) app.frameHooks.splice(n, 1);
    for (const b of beads) b.hint = 0;
  };
}
