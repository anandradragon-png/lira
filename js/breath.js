// Дыхание: один ритм на кожу, рёбра и грудину. Около 14 вдохов в минуту, вдох короче выдоха (40% / 60%).
// Рёбра поворачиваются в суставе с позвонком: верхние — передним концом вверх («ручка насоса»),
// нижние — боковой частью вверх («ручка ведра»). Грудина с хрящами уходит вверх и вперёд.
import * as THREE from 'three';

let RATE = 14 / 60, PHASE = 0;

// Сменить ритм (вдохов в минуту) без скачка: фаза пересчитывается, чтобы рёбра не дёрнулись.
export function setRate(perMinute, time) { const f = time * RATE + PHASE; RATE = perMinute / 60; PHASE = f - time * RATE; }

// −1 — полный выдох, +1 — полный вдох.
export function breath(time) {
  const f = (((time * RATE + PHASE) % 1) + 1) % 1;
  return f < 0.4 ? -Math.cos(Math.PI * f / 0.4) : Math.cos(Math.PI * (f - 0.4) / 0.6);
}

const v = new THREE.Vector3();

// Ребро пересаживается так, чтобы его начало было в суставе с позвонком (ближайшая к центру позвонка точка).
function hinge(mesh, n) {
  const g = mesh.geometry, p = g.attributes.position;
  let joint = null, far = null, side = null, dj = Infinity, df = -1, ds = -1;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = v.length();
    if (d < dj) { dj = d; joint = v.clone(); }
    if (-v.z > df) { df = -v.z; far = v.clone(); }               // передний конец ребра
    if (Math.abs(v.x) > ds) { ds = Math.abs(v.x); side = v.clone(); }   // самая боковая точка
  }
  g.translate(-joint.x, -joint.y, -joint.z);
  mesh.position.copy(joint);
  // ось: от поперечной (верхние рёбра) к оси «головка ребра → передний конец» (нижние)
  const pump = new THREE.Vector3(1, 0, 0), bucket = far.clone().sub(joint).normalize();
  const k = THREE.MathUtils.clamp((n - 1) / 9, 0, 1);
  const axis = pump.lerp(bucket, k).normalize();
  // знак выбираем так, чтобы на вдохе ребро шло вверх
  const probe = (k < 0.5 ? far : side).clone().sub(joint);
  const sign = probe.clone().applyAxisAngle(axis, 0.05).y > probe.y ? 1 : -1;
  return { mesh, axis, sign, amp: THREE.MathUtils.degToRad(1.6 + k * 1.2) };
}

export class Breath {
  constructor(spine) {
    this.ribs = [];
    for (const b of spine.beads) for (const m of b.extra) {
      if (m.userData.role !== 'rib') continue;
      this.ribs.push(hinge(m, b.kind === 'T' ? b.n : 12));
    }
    this.chest = spine.chest ?? [];
    this.q = new THREE.Quaternion();
  }

  update(time) {
    const s = breath(time), u = (s + 1) / 2;
    for (const r of this.ribs) r.mesh.quaternion.setFromAxisAngle(r.axis, r.sign * r.amp * u);
    for (const m of this.chest) { m.position.y = 0.45 * u; m.position.z = -0.35 * u; }
    return s;
  }
}
