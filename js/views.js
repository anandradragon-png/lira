// Ракурсы камеры: вся фигура, позвоночник целиком, сбоку и крупно — отдельный позвонок.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DIST = { Co: 30, S: 40, L: 36, T: 34, C: 28 };

export function camFor(spine, name) {
  const presets = {
    body: [V(0, 6, 0), V(0, 16, 340)],
    spine: [V(0, 38, 0), V(14, 42, 118)],
    side: [V(0, 38, 0), V(118, 40, 14)],
    sweep: [V(0, 26, 0), V(-150, 34, 170)],
    xray: [V(0, 28, 0), V(0, 30, -125)]          // спереди, весь позвоночник — как прямой рентгеновский снимок
  };
  if (presets[name]) return presets[name].map((v) => v.clone());
  // на вертикальном экране телефона отходим дальше, чтобы обе руки попадали в кадр
  const b = spine.byId(name), d = (DIST[b.kind] ?? 34) * (innerWidth < innerHeight ? 1.5 : 1);
  const target = b.target.pos.clone();
  return [target, target.clone().add(V(d * 0.28, d * 0.1, d))];
}
