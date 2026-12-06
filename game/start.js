// Сборка игры «Лира» для игрока: прогресс, оболочка, разделы. После «Войти» Юпик сразу встречает её.
import { Progress } from './progress.js';
import { Shell } from './shell.js';
import { Day } from './day.js';
import { Salon } from './salon.js';
import { Album } from './album.js';
import { Figures } from './figures.js';
import { Rhythm } from './rhythm.js';
import { openSync } from './sync.js';
import { FEATURES } from './config.js';
import { applyGlow } from './glow.js';
import { isPreview, previewBar } from './preview.js';

// Ранг Лиры — цвет струн (ТЗ 4): белая с первого дня → фиолетовая (5 дней) → серебряная (15) → золотая (30).
const RANK = { white: [1.5, 1.45, 1.35], violet: [1.25, 0.8, 2.0], silver: [1.35, 1.45, 1.7], gold: [1.5, 1.05, 0.35] };
function rank(app, r) {
  const [x, y, z] = RANK[r];
  app.strings.main.line.material.color.setRGB(x, y, z);
  for (const s of app.strings.list) s.line.material.color.setRGB(x * 1.3, y * 1.3, z * 1.3);
}

export function startGame(app) {
  const progress = new Progress();
  const shell = new Shell(app, app.content, progress);
  app.game = { progress, shell };
  app.game.day = new Day(app, shell);
  shell.section('lab', { open: (sh) => { sh.hide(); sh.hideScreen(); } });
  // разделы включаются в config.js: всё, что уводит внимание со спины на экран, сейчас выключено
  if (FEATURES.song) app.game.song = new Rhythm(app, shell);
  if (FEATURES.salon) app.game.salon = new Salon(app, shell);
  if (FEATURES.draw) app.game.draw = new Figures(app, shell);
  app.game.album = new Album(app, shell);
  applyGlow(app, progress);                                  // карта внимания: бусины светятся по прошлым дням

  if (isPreview()) previewBar(app.content.ui.preview);         // Светлана смотрит как Ульяна: её журнал в общую базу не пишем
  // журнал для Светланы — в фоне; без базы игра просто работает на устройстве
  (isPreview() ? Promise.resolve(null) : openSync()).then((sync) => {
    app.game.sync = sync;
    if (!sync) return;
    progress.onLog = sync.log;
    for (const e of progress.pending.splice(0)) sync.log(e);
  });

  rank(app, progress.rank());

  const begin = app.begin;
  app.begin = () => { begin(); setTimeout(() => shell.open('day'), 2800); };
}
