// Копчик по анатомии: в BodyParts3D его нет, собираем по описанию.
// 4 сросшихся сегмента (так у 76% людей), длина по изгибу ≈ 4 см, загнут вперёд (копчиковый угол ≈ 143°).
// Сплошная сплюснутая треугольная кость: широкое основание, сужение к верхушке, неглубокие швы между сегментами.
// Только у Co1 есть поперечные отростки (боковые «крылышки») и рожки, направленные вверх к рожкам крестца.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LEN = 4.0, BEND = 0.63;                 // длина по изгибу, см; общий загиб вперёд ≈ 36°
const SEAMS = [0.3, 0.55, 0.78];              // швы между Co1–Co2–Co3–Co4
const g = (x) => Math.exp(-x * x);

// Полуширина и полутолщина сечения в точке s (0 — основание, 1 — верхушка).
function halfWidth(s) {
  let w = THREE.MathUtils.lerp(1.0, 0.22, Math.pow(s, 0.9));
  w += 0.42 * g((s - 0.13) / 0.07);                         // поперечные отростки Co1
  w += 0.12 * g((s - 0.42) / 0.05);                         // рудиментарные бугорки Co2
  for (const k of SEAMS) w *= 1 - 0.09 * g((s - k) / 0.025);
  return w;
}
function halfDepth(s) {
  let d = THREE.MathUtils.lerp(0.48, 0.2, s);
  for (const k of SEAMS) d *= 1 - 0.07 * g((s - k) / 0.025);
  return d;
}

// Осевая линия: вниз и постепенно вперёд (к животу, −z).
function axisPoint(s) {
  const a = BEND * s * s;
  return new THREE.Vector3(0, -LEN * s, -LEN * 0.5 * Math.sin(a) * s);
}

function loft() {
  const M = 48, R = 32, pos = [], idx = [];
  for (let i = 0; i <= M; i++) {
    const s = i / M, c = axisPoint(s);
    const t = axisPoint(Math.min(1, s + 0.01)).sub(axisPoint(Math.max(0, s - 0.01))).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), t);
    const cap = i === 0 ? 0.55 : i === M ? 0.2 : 1;            // верх — суставная площадка, низ — закруглённая верхушка
    const hw = halfWidth(s) * cap, hd = halfDepth(s) * cap;
    for (let j = 0; j < R; j++) {
      const a = (j / R) * Math.PI * 2;
      const back = Math.sin(a) > 0 ? 0.85 : 1;                  // задняя поверхность площе
      const p = new THREE.Vector3(Math.cos(a) * hw, 0, Math.sin(a) * hd * back).applyQuaternion(q).add(c);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < R; j++) {
    const a = i * R + j, b = i * R + ((j + 1) % R), c = a + R, d = b + R;
    idx.push(a, c, b, b, c, d);
  }
  const top = (M + 1) * R, bot = top + 1;                       // крышки
  pos.push(...axisPoint(0).toArray(), ...axisPoint(1).add(new THREE.Vector3(0, -0.05, 0)).toArray());
  for (let j = 0; j < R; j++) { const n = (j + 1) % R; idx.push(top, j, n); idx.push(bot, M * R + n, M * R + j); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

// Рожок Co1: короткий отросток с задне-верхнего края, вверх к рожку крестца.
function horn(x) {
  const c = new THREE.CylinderGeometry(0.08, 0.16, 0.55, 12, 1);
  c.deleteAttribute('uv'); c.deleteAttribute('normal');
  c.rotateX(-0.3);
  c.translate(x, 0.12, halfDepth(0) * 0.6);
  return c;
}

export function buildCoccyx(sacrum) {
  // вершина крестца и направление его нижнего конца
  const p = sacrum.attributes.position, apex = new THREE.Vector3(0, Infinity, 0);
  for (let i = 0; i < p.count; i++) if (p.getY(i) < apex.y) apex.set(p.getX(i), p.getY(i), p.getZ(i));
  const low = new THREE.Vector3(); let n = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < apex.y + 2.5) { low.x += p.getX(i); low.y += p.getY(i); low.z += p.getZ(i); n++; }
  low.divideScalar(n);
  apex.x = low.x;                                              // по средней линии, а не по крайней точке
  const dir = apex.clone().sub(low).normalize();

  const geo = mergeGeometries([loft(), horn(-0.45), horn(0.45)]);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir));
  geo.translate(apex.x + dir.x * 0.1, apex.y + dir.y * 0.1, apex.z + dir.z * 0.1);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}
