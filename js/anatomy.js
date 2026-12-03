// Загрузка настоящей анатомии: позвоночник с рёбрами и тазом, остальной скелет (BodyParts3D, © DBCLS, CC BY-SA 2.1 JP)
// и фигура тела (MakeHuman, CC0). Модели лежат рядом со страницей в папке models/.
import * as THREE from 'three';

// Двоичные модели лежат как base64-текст: страница раздаёт только текстовые и медиа-файлы.
export async function fetchBinary(url) {
  const s = atob((await fetch(url).then((r) => r.text())).replace(/\s+/g, ''));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}

// У упрощённых костей бывают вершины только с вырожденными треугольниками: их нормаль нулевая,
// свет делит на её длину, получается «не-число», и свечение размазывает его на весь кадр — экран моргает чёрным.
function fixNormals(g) {
  const n = g.attributes.normal.array;
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (!(l > 1e-6)) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
  }
}

// base — 'anatomy' (позвоночник, рёбра, таз, лопатки) или 'skeleton' (череп, руки, ноги).
export async function loadAnatomy(onProgress = () => {}, base = 'anatomy') {
  const [index, bin] = await Promise.all([
    fetch(`models/${base}.json`).then((r) => r.json()),
    fetchBinary(`models/${base}.bin.txt`)
  ]);
  onProgress(0.6);
  const parts = new Map();
  for (const p of index.parts) {
    const q = new Uint16Array(bin, p.vOff, p.vCount * 3);
    const pos = new Float32Array(p.vCount * 3);
    for (let i = 0; i < p.vCount; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = p.min[a] + (q[i * 3 + a] / 65535) * (p.max[a] - p.min[a]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.iOff, p.iCount).slice(), 1));
    g.computeVertexNormals();
    fixNormals(g);
    g.computeBoundingBox();
    parts.set(p.name, { ...p, geometry: g });
  }
  onProgress(0.9);
  return parts;
}

export async function loadFigure(female) {
  const buf = await fetchBinary(female ? 'models/body-f.bin.txt' : 'models/body-m.bin.txt');
  const dv = new DataView(buf);
  const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, 8, nv * 3).slice(), 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, 8 + nv * 12, ni).slice(), 1));
  g.computeVertexNormals();
  return g;
}

// Центр масс вершин — точка, вокруг которой поворачивается позвонок и через которую идут струны.
export function centroid(g) {
  const p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); }
  return c.divideScalar(p.count);
}
