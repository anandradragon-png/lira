// Точка входа: загружает анатомию, собирает стенд и крутит кадр.
import * as THREE from 'three';
import { Stage } from './stage.js';
import { loadAnatomy } from './anatomy.js';
import { addSkeleton, skeletonDepth } from './skeleton.js';
import { loadProfile, applyProfile } from './profile.js';
import { Breath } from './breath.js';
import { WAVE } from './materials.js';
import { loadContent } from '../game/content.js';
import { softLab } from '../game/lab.js';
import { startGame } from '../game/start.js';
import { startCoach } from '../game/coach.js';
import { Spine } from './spine.js';
import { Body } from './body.js';
import { Strings } from './strings.js';
import { Hands } from './hands.js';
import { Poles } from './poles.js';
import { Lyre } from './lyre.js';
import { camFor } from './views.js';
import { Hand } from './hand.js';
import { Zoom } from './zoom.js';
import { Panel } from './panel.js';
import { Fx } from './fx.js';
import { enterLive } from './ui-motion.js';

const app = { time: 0, depth: 0, depthTarget: 0, selected: null, female: true, run: 0, mode: 'hand', frameHooks: [], pickHook: null };
const ldBar = document.querySelector('#loading .ld-bar'), ldTxt = document.getElementById('ld-txt');
const setLoad = (k, text) => { document.getElementById('loading').style.setProperty('--p', k.toFixed(3)); if (text) ldTxt.textContent = text; };
const until = (cond, run) => new Promise((ok) => { const t = () => (run !== app.run ? ok(false) : cond() ? ok(true) : setTimeout(t, 80)); t(); });

app.setDepth = (v, instant) => { app.depthTarget = v; if (instant) { app.depth = v; app.body.setDepth(v); } };

app.fly = (name, sec = 2.4, then) => { const [t, p] = camFor(app.spine, name); app.stage.userHold = 0; app.stage.flyTo(t, p, sec, then); };

// Выбор позвонка: руки отпускают прежний и переходят к нему. Ручной выбор прерывает «выровнять все».
app.select = (b, fly, auto = false) => {
  if (app.pickHook && !auto) return app.pickHook(b);          // игра: «Найди шум» — касание отмечает бусину
  if (!auto) { app.run++; app.aligning = false; app.mode = 'hand'; }
  app.selected = b; app.strings.focus = b;
  if (fly) app.fly(b.id);
};

app.setGender = async (female) => {
  if (female === app.female) return;
  app.female = female;
  await app.body.build(female);
  app.body.setDepth(app.depth);
  if (app.skel) skeletonDepth(app.skel, app.depth);
};

app.scramble = () => { app.run++; app.aligning = false; app.mode = 'hand'; app.profile ? app.spine.restore() : app.spine.scramble(1.3); for (const s of app.strings.list) s.tighten = null; app.lyre.pluck(73.42, 0.8); };

// Режимы: «Автоматически» — руки сами обходят позвонки; «Вручную» — человек сам тянет струны.
app.setMode = (mode) => {
  if (mode === 'auto') { app.mode = 'auto'; app.alignAll(); }
  else { app.run++; app.aligning = false; app.mode = 'hand'; }
};

// Руки обходят позвонки снизу вверх: подходят, берут струны, натягивают, отпускают.
app.alignAll = async () => {
  const run = ++app.run;
  app.aligning = true;
  const stop = () => { if (run === app.run) { app.aligning = false; app.mode = 'hand'; } };
  for (const b of app.spine.beads) {
    if (b.align > 0.95) continue;
    app.select(b, false, true);
    app.stage.userHold = 0; app.stage.flyTo(...camFor(app.spine, b.id), 1.6);
    if (!(await until(() => app.hands.ready(b), run))) return stop();
    app.strings.tighten(b, 1.5);
    if (!(await until(() => b.align > 0.97 && !app.strings.tightening(b), run))) return stop();
    await new Promise((ok) => setTimeout(ok, 350));
  }
  if (run === app.run) app.fly('spine', 3);
  stop();
};

app.begin = () => {
  app.lyre.start();
  app.panel.hideIntro();
  app.stage.controls.autoRotate = false;
  enterLive();
  app.setDepth(1);
  // позвоночник по снимку: сразу вид спереди на весь позвоночник, как на рентгене, — видно обе дуги
  if (app.profile) app.fly('sweep', 2.6, () => app.fly('xray', 3.2));
  else app.fly('sweep', 2.6, () => app.fly('spine', 3.2, () => app.select(app.spine.byId('L3'), true)));
};

async function boot() {
  app.stage = new Stage(document.getElementById('scene'));
  const parts = await loadAnatomy((k) => setLoad(k * 0.8, `Загружаю анатомию · ${Math.round(k * 100)}%`));
  setLoad(0.85, 'Собираю позвонки');
  app.spine = new Spine(app.stage.scene, parts);
  setLoad(0.88, 'Собираю скелет');
  app.skel = await addSkeleton(app.spine);
  app.profile = await loadProfile();          // позвоночник конкретного человека по снимку (?p=имя)
  if (app.profile) app.profileReport = applyProfile(app.spine, app.profile);
  app.breath = new Breath(app.spine);
  app.body = new Body(app.stage.scene);
  await app.body.build(true);
  app.strings = new Strings(app.stage.scene, app.spine);
  app.hands = new Hands(app.stage.scene);
  setLoad(0.92, 'Руки');
  await app.hands.load();
  app.strings.hands = app.hands;
  app.poles = new Poles(app.stage.scene);
  app.lyre = new Lyre();
  // Режимы: ?coach=1 — версия Светланы (как раньше); страница с профилем без coach — игра для игрока в мягком виде.
  // Мягкая палитра и пустые подсказки включаются сразу: даже если тексты игры не загрузятся,
  // на её экране не появятся градусы, «рентген» и красный.
  app.coach = new URLSearchParams(location.search).has('coach');
  app.soft = !!app.profile && !app.coach;
  if (app.soft) { WAVE.soft.value = 1; document.body.classList.add('soft'); app.hints = { hand: '', auto: '' }; }
  app.panel = new Panel(app);
  if (app.soft) { app.content = await loadContent(); softLab(app, app.content); startGame(app); }
  else if (app.coach && app.profile) startCoach(app, await loadContent());
  app.hand = new Hand(app);
  app.zoom = new Zoom(app);
  app.fx = new Fx(app.stage.scene, app.spine, app.strings, app.poles);
  app.strings.onPluck = (s, strength) => {
    app.lyre.pluck(app.lyre.noteFor(s.bead.index, s.k), strength, s.k === 0 ? 0 : s.k === 1 ? -0.6 : 0.6, app.lyre.wobbleFor?.(s.bead) ?? 0);
    if (app.hands.bead === s.bead) app.hands.tug(strength);
    s.bead.tremor = Math.max(s.bead.tremor ?? 0, 0.4 + strength);
  };
  const [t, p] = camFor(app.spine, 'body');
  app.stage.controls.target.copy(t); app.stage.camera.position.copy(p);
  frame();
  app.panel.ready();
  window.__app = app;
  app.frame = frame;                              // один кадр вручную — для проверки в скрытой вкладке, где браузер не крутит анимацию
}

const clock = new THREE.Clock();
let uiT = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  app.time += dt;
  app.depth += (app.depthTarget - app.depth) * Math.min(1, dt * 0.8);
  app.body.setDepth(app.depth);
  if (app.skel) skeletonDepth(app.skel, app.depth);
  app.spine.update(dt, app.time);
  app.body.breathe(app.time);
  app.breath.update(app.time);
  let all = true;
  for (const b of app.spine.beads) {
    const ok = b.align > 0.97;
    if (ok && !b.wasOk) { app.lyre.bell(app.lyre.noteFor(b.index, 0)); app.fx.snap(b); }
    b.wasOk = ok; all = all && ok;
    const u = b.mat.userData.u;
    u.focus.value += ((b.marked ? 5 : Math.max(b.hint ?? 0, app.selected === b ? 1 : 0)) - u.focus.value) * Math.min(1, dt * (b.hint ? 8 : 2));
  }
  if (all && !app.wasAll) { app.fx.wave(); app.lyre.sweep(8, 0.14); }
  app.wasAll = all;
  app.hands.update(dt, app.time, app.strings.focus, app.strings);
  app.strings.update(dt, app.time);
  app.fx.update(dt, app.time, app.hands);
  for (const f of app.frameHooks) f(dt);
  app.poles.update(app.time);
  if (app.selected) app.stage.follow.position.copy(app.selected.target.pos).add(new THREE.Vector3(0, 2, 16));
  app.stage.follow.intensity += ((app.selected ? 7 : 0) - app.stage.follow.intensity) * Math.min(1, dt * 2);
  app.strings.setResolution(window.innerWidth, window.innerHeight);
  app.stage.tick(app.time);
  if ((uiT += dt) > 0.25) { uiT = 0; app.panel.refresh(); }
  requestAnimationFrame(frame);
}

boot().catch((e) => { ldBar.hidden = true; ldTxt.textContent = 'Не удалось загрузить модели: ' + e.message; console.error(e); });
