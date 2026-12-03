// Ракурсы камеры: вся фигура, позвоночник целиком, сбоку и крупно — отдельный позвонок.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DIST = { Co: 30, S: 40, L: 36, T: 34, C: 28 };

export function camFor(spine, name) {
  const presets = {
    body: [V(0, 6, 0), V(0, 16, 340)],
    spine: [V(0, 38, 0), V(14, 42, 118)],
    side: [V(0, 38, 0), V(118, 40, 14)],
    sweep: [V(0, 26, 0), V(-150, 34, 170)]
  };
  if (name === 'xray' || name === 'whole') return fitSpine(spine, name === 'xray' ? -1 : 1);
  if (presets[name]) return presets[name].map((v) => v.clone());
  // на вертикальном экране телефона отходим дальше, чтобы обе руки попадали в кадр
  const b = spine.byId(name), d = (DIST[b.kind] ?? 34) * (innerWidth < innerHeight ? 1.5 : 1);
  const target = b.target.pos.clone();
  return [target, target.clone().add(V(d * 0.28, d * 0.1, d))];
}

// Весь позвоночник от копчика до атланта в кадре — в свободной полосе экрана между верхними панелями
// (меню, кнопки) и карточкой Юпика или нижней панелью. Полоса меряется по настоящим панелям на этом экране.
// side −1 — спереди (как прямой снимок), +1 — со спины. Расстояние считается от угла обзора камеры.
function freeBand() {
  const h = innerHeight;
  const box = (s) => {                                          // закреплённые панели (position: fixed) проверяем по размеру и стилю
    const e = document.querySelector(s);
    if (!e || e.hidden || getComputedStyle(e).display === 'none' || !e.getClientRects().length) return null;
    return e.getBoundingClientRect();
  };
  let top = 0, bottom = h;
  for (const s of ['.game-nav', '.tools', '.brand']) { const r = box(s); if (r && r.top < h * 0.3) top = Math.max(top, r.bottom); }
  for (const s of ['.sheet', '.bar']) { const r = box(s); if (r && r.bottom > h * 0.5) bottom = Math.min(bottom, r.top); }
  if (!document.querySelector('.sheet') || document.querySelector('.sheet').hidden) bottom = Math.min(bottom, h * 0.72);  // карточка вот-вот появится
  return [Math.min(0.4, (top + 12) / h), Math.min(0.5, 1 - (bottom - 12) / h)];
}

function fitSpine(spine, side) {
  const ys = spine.beads.map((b) => b.target.pos.y);
  const y0 = Math.min(...ys) - 3, y1 = Math.max(...ys) + 4;
  const [TOP, BOTTOM] = freeBand();
  const band = Math.max(0.2, 1 - TOP - BOTTOM);                // доля высоты экрана, где позвоночник виден
  const view = (y1 - y0) / band;                               // сколько сантиметров должно влезть по высоте кадра
  const fov = THREE.MathUtils.degToRad(innerWidth < innerHeight ? 52 : 38);
  const dist = view / 2 / Math.tan(fov / 2);
  const mid = (y0 + y1) / 2, f = TOP + band / 2;               // середина позвоночника — в середине свободной полосы
  const ty = mid - (0.5 - f) * view;
  const z = spine.byId('L1').target.pos.z;
  return [V(0, ty, z), V(0, ty + 2, z + side * dist)];
}
