// «Лаборатория» в мягком виде — для игрока (ТЗ 3.4). Тот же стенд, но:
// без градусов и медицинских слов; позвонок «ждёт струн» — янтарный, «на месте» — золотой;
// грудная клетка приглушена; свет тёплый; глубину взгляда выбирает она сама.
// Версия Светланы (?coach=1) остаётся как была: углы, снимок, красный и зелёный.
import { WAVE, ghostBoneMaterial } from '../js/materials.js';
import { splitLetters } from '../js/ui-motion.js';
import { applyProfile } from '../js/profile.js';

export function softLab(app, content) {
  const ui = content.ui, $ = (s) => document.querySelector(s);
  WAVE.soft.value = 1;
  document.body.classList.add('soft');

  // надписи: только из content/ui.json
  $('.brand h1').textContent = ui.lab.title;
  $('.brand p').textContent = ui.lab.subtitle;
  splitLetters($('.intro h2'), ui.game_name);
  $('.intro .card p').textContent = ui.intro_text;
  // частоты и числа на её экране не нужны — строка скрыта стилем body.soft (css/game.css)
  $('#scramble').textContent = ui.lab.again;                   // «Настроить заново»: позвонки возвращаются к её форме, можно пройти их снова
  app.hints = { hand: ui.lab.hint_hand, auto: ui.lab.hint_auto };

  // грудная клетка приглушена: рёбра — полупрозрачные, без цвета состояния
  const ribMat = ghostBoneMaterial(0.32);
  for (const b of app.spine.beads) for (const m of b.extra) if (m.userData.role === 'rib') m.material = ribMat;

  // «Мой / стандартный» позвоночник: выбор в «Лаборатории». День и «Настройка» всегда начинаются с её формы.
  const seg = document.createElement('div');
  seg.className = 'seg glass'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', ui.lab.shape_label);
  seg.innerHTML = `<button id="shape-mine" class="on" type="button"></button><button id="shape-std" type="button"></button>`;
  seg.children[0].textContent = ui.lab.shape_mine; seg.children[1].textContent = ui.lab.shape_standard;
  $('.tools').prepend(seg);
  app.setShape = (mine) => {
    if (mine) applyProfile(app.spine, app.profile);
    else { for (const b of app.spine.beads) b.mis0 = null; app.spine.restore(true); }   // обычный позвоночник со случайными «зажимами»
    for (const s of app.strings.list) s.tighten = null;
    app.shapeMine = mine;
    seg.children[0].classList.toggle('on', mine); seg.children[1].classList.toggle('on', !mine);
  };
  app.shapeMine = true;
  seg.children[0].onclick = () => !app.shapeMine && app.setShape(true);
  seg.children[1].onclick = () => app.shapeMine && app.setShape(false);

  // тёплый свет и чуть мягче контраст
  const st = app.stage;
  st.renderer.toneMappingExposure = 0.86;
  st.scene.traverse((o) => { if (o.isDirectionalLight && o.color.getHex() === 0xffe2b8) o.color.setHex(0xffd2a0); });
}
