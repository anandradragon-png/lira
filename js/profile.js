// Позвоночник конкретного человека по описанию рентгенограммы: дуги сколиоза (уровни, угол Кобба, вершина, сторона),
// поворот позвонков вокруг оси, сглаженный кифоз и лордоз. Данные лежат отдельным файлом profiles/<имя>.json
// и подключаются адресом ?p=<имя>. В опубликованную страницу файлы профилей не входят — это медицинские данные.
//
// Как строится форма. Каждая дуга — плавный изгиб между крайними позвонками с максимумом на вершине.
// Высота дуги подбирается так, чтобы угол между крайними позвонками был равен углу Кобба из описания.
// Наклон каждого позвонка — касательная к дуге. Тело позвонка повёрнуто к выпуклой стороне дуги,
// остистые отростки — к вогнутой (так выглядит «торсия» на снимке).
import * as THREE from 'three';

const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;

// Профиль берётся из адреса ?p=<имя>, а если его нет — из profiles/default.json. Такой файл кладётся только
// в отдельную страницу конкретного человека; в общем стенде его нет, и стенд показывает обычный позвоночник.
export async function loadProfile() {
  const name = new URLSearchParams(location.search).get('p');
  const file = name && /^[a-z0-9-]+$/.test(name) ? `profiles/${name}.json` : 'profiles/default.json';
  try { const r = await fetch(file); return r.ok ? await r.json() : null; } catch { return null; }
}

// Параметр u дуги: 0 и 1 на крайних позвонках, 0.5 — на вершине (вершина может стоять не посередине).
function warp(s, sa) { return s < sa ? 0.5 * s / sa : 0.5 + 0.5 * (s - sa) / (1 - sa); }

function addCurve(spine, c, acc) {
  const B = spine.beads, at = (id) => B.findIndex((b) => b.id === id);
  const lo = at(c.to), hi = at(c.from), ap = at(c.apex);
  const y0 = B[lo].pivot.y, L = B[hi].pivot.y - y0, sa = (B[ap].pivot.y - y0) / L;
  const k1 = Math.PI / (2 * sa * L), k2 = Math.PI / (2 * (1 - sa) * L);
  // высота дуги A: atan(k1·A) + atan(k2·A) = угол Кобба
  let a = 0, b = L;
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; (Math.atan(k1 * m) + Math.atan(k2 * m) < rad(c.cobb) ? (a = m) : (b = m)); }
  const A = (a + b) / 2 * (c.side === 'right' ? 1 : -1);    // правый бок человека = +x стенда
  for (let i = lo; i <= hi; i++) {
    const s = (B[i].pivot.y - y0) / L, u = warp(s, sa), du = s < sa ? 0.5 / (sa * L) : 0.5 / ((1 - sa) * L);
    const e = acc[i];
    e.x += A * Math.sin(Math.PI * u);
    e.slopes.push(A * Math.PI * Math.cos(Math.PI * u) * du);
    // тело позвонка — к выпуклой стороне: для правой дуги передняя часть уходит к +x, это поворот вокруг вертикали со знаком «−»
    e.ry += -(c.side === 'right' ? 1 : -1) * rad(c.rotation ?? 0) * Math.sin(Math.PI * u);
  }
  return { A, cobb: c.cobb };
}

// Сагиттальный изгиб: отклонения от хорды между позвонками from..to умножаются на k (k < 1 — изгиб сглажен).
function flatten(spine, from, to, k, acc) {
  const B = spine.beads, lo = B.findIndex((b) => b.id === to), hi = B.findIndex((b) => b.id === from);
  const p0 = B[lo].pivot, p1 = B[hi].pivot, up = new THREE.Vector3();
  const angle = (b) => { up.set(0, 1, 0).applyQuaternion(b.frame); return Math.atan2(up.z, up.y); };
  const chordA = Math.atan2(p1.z - p0.z, p1.y - p0.y);
  for (let i = lo; i <= hi; i++) {
    const t = (B[i].pivot.y - p0.y) / (p1.y - p0.y), zc = p0.z + t * (p1.z - p0.z);
    acc[i].z += (k - 1) * (B[i].pivot.z - zc);
    acc[i].rx += (k - 1) * (angle(B[i]) - chordA);
  }
}

// Изгиб в градусах между касательными двух позвонков (для отчёта: какой кифоз в модели был и какой стал).
export function sagittal(spine, a, b) {
  const up = new THREE.Vector3(), ang = (id) => { up.set(0, 1, 0).applyQuaternion(spine.byId(id).frame); return Math.atan2(up.z, up.y); };
  return Math.abs(deg(ang(a) - ang(b)));
}

export function applyProfile(spine, p) {
  const acc = spine.beads.map(() => ({ x: 0, z: 0, rx: 0, ry: 0, slopes: [] }));
  const report = { curves: p.curves.map((c) => addCurve(spine, c, acc)) };
  if (p.kyphosis) {
    const k0 = sagittal(spine, p.kyphosis.from, p.kyphosis.to);
    flatten(spine, p.kyphosis.from, p.kyphosis.to, p.kyphosis.cobb / k0, acc);
    report.kyphosis = { model: k0, target: p.kyphosis.cobb };
  }
  if (p.lordosis) flatten(spine, p.lordosis.from, p.lordosis.to, p.lordosis.scale, acc);
  spine.beads.forEach((b, i) => {
    const e = acc[i], slope = e.slopes.length ? e.slopes.reduce((s, v) => s + v, 0) / e.slopes.length : 0;
    b.mis0 = { x: e.x, y: 0, z: e.z, rx: e.rx, ry: e.ry, rz: -Math.atan(slope) };
  });
  spine.restore();
  spine.profile = p;
  return report;
}
