// Позвоночник из настоящих моделей: 26 сегментов от копчика до атланта, диски, рёбра, таз, лопатки.
// Здоровое положение — то, в котором позвонки лежат в модели. Смещение — поворот и сдвиг вокруг центра позвонка.
import * as THREE from 'three';
import { centroid } from './anatomy.js';
import { buildCoccyx } from './coccyx.js';
import { tremor } from './vibration.js';
import { boneMaterial, discMaterial, ghostBoneMaterial } from './materials.js';

const ORD = ['первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой', 'седьмой', 'восьмой', 'девятый', 'десятый', 'одиннадцатый', 'двенадцатый'];

function segmentList() {
  const list = [{ id: 'Co', code: 'Co', name: 'Копчик', kind: 'Co' }, { id: 'S', code: 'S', name: 'Крестец', kind: 'S' }];
  for (let n = 5; n >= 1; n--) list.push({ id: 'L' + n, code: 'L' + n, name: `${ORD[n - 1]} поясничный`, kind: 'L', n });
  for (let n = 12; n >= 1; n--) list.push({ id: 'T' + n, code: 'Th' + n, name: `${ORD[n - 1]} грудной`, kind: 'T', n });
  for (let n = 7; n >= 1; n--) list.push({ id: 'C' + n, code: 'C' + n, name: n === 1 ? 'атлант' : n === 2 ? 'аксис' : `${ORD[n - 1]} шейный`, kind: 'C', n });
  return list;
}

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; }; }
const ease = (a) => a * a * (3 - 2 * a);
const eA = new THREE.Euler(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
// Видимое положение позвонка догоняет расчётное на пружине: встаёт на место с лёгким «щелчком»-перелётом,
// при «сбить» разлетается волной снизу вверх.
const KEYS = ['rx', 'ry', 'rz', 'x', 'y', 'z'], STIFF = 90, DAMP = 2 * Math.sqrt(STIFF) * 0.5;

// Пересаживает геометрию в систему координат с началом в точке pivot.
const local = (g, pivot) => { const c = g.clone(); c.translate(-pivot.x, -pivot.y, -pivot.z); return c; };

export class Spine {
  constructor(scene, parts) {
    this.parts = parts;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.seed = 7;
    this.build();
  }

  build() {
    const P = this.parts;
    this.beads = [];
    this.discs = [];
    const coccyx = buildCoccyx(P.get('S').geometry);
    for (const b of segmentList()) {
      const geo = b.id === 'Co' ? coccyx : P.get(b.id).geometry;
      const pivot = centroid(geo);
      geo.computeBoundingBox();
      b.w = geo.boundingBox.max.x - geo.boundingBox.min.x;
      b.mat = boneMaterial();
      b.mesh = new THREE.Mesh(local(geo, pivot), b.mat);
      b.mesh.userData.bead = b;
      b.group = new THREE.Group();
      b.group.position.copy(pivot);
      b.group.add(b.mesh);
      b.pivot = pivot;
      b.s = pivot.y;
      b.extra = [];
      this.root.add(b.group);
      this.beads.push(b);
    }
    this.S = this.beads[this.beads.length - 1].pivot.y + 1;
    // рёбра — к своим грудным позвонкам, тазовые кости — к крестцу, затылок — к атланту
    for (const [name, p] of P) {
      let host = null, mat = null;
      if (p.role === 'rib') { host = this.byId(p.attach); mat = host.mat; }
      else if (p.role === 'pelvis') { host = this.byId('S'); mat = this.pelvisMat ??= ghostBoneMaterial(0.6); }
      else if (name === 'occipital') { host = this.byId('C1'); mat = this.skullMat ??= ghostBoneMaterial(0.35); }
      if (!host) continue;
      const m = new THREE.Mesh(local(p.geometry, host.pivot), mat);
      m.userData.bead = host; m.userData.role = p.role;
      host.group.add(m);
      host.extra.push(m);
    }
    // диск «X» лежит под позвонком X
    this.beads.forEach((b, i) => {
      const p = P.get('disc-' + b.id);
      if (!p) return;
      const c = centroid(p.geometry), mat = discMaterial();
      const mesh = new THREE.Mesh(local(p.geometry, c), mat);
      this.root.add(mesh);
      this.discs.push({ up: b, lo: this.beads[i - 1], c, mesh, mat });
    });
    // лопатки, ключицы, грудина с хрящами — неподвижная рамка вокруг
    this.frameMat = ghostBoneMaterial(0.3);
    this.scapulae = []; this.chest = [];
    for (const [, p] of P) {
      if (!['scapula', 'girdle', 'chest'].includes(p.role)) continue;
      const m = new THREE.Mesh(p.geometry, this.frameMat);
      m.userData.side = p.name.endsWith('-l') ? -1 : 1;
      if (p.role === 'scapula') this.scapulae.push(m);
      if (p.role === 'chest') this.chest.push(m);
      this.root.add(m);
    }
    // ось сегмента: от нижнего соседа к верхнему — струны идут поперёк этой оси
    this.beads.forEach((b, i) => {
      b.index = i;
      const lo = this.beads[Math.max(0, i - 1)].pivot, up = this.beads[Math.min(this.beads.length - 1, i + 1)].pivot;
      b.frame = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vA.subVectors(up, lo).normalize());
      b.target = { pos: b.pivot.clone(), quat: b.frame };
    });
    this.restore(true);
  }

  // Исходные смещения: случайные (поворот, наклон, сдвиг — как при сколиозе и «зажимах») или по снимку (profile.js).
  // Позвонок без смещения по снимку сразу считается стоящим на месте.
  restore(fresh = false) {
    const R = rng(7);
    for (const b of this.beads) {
      const k = b.kind === 'C' ? 0.6 : b.kind === 'T' ? 0.85 : b.kind === 'Co' ? 0.5 : 1;
      if (fresh || !b.mis0) b.mis0 = { rx: R() * 0.1, ry: R() * 0.26 * k, rz: R() * 0.16, x: R() * 0.55 * k, z: R() * 0.3 * k, y: -Math.abs(R()) * 0.25 * k };
      const ok = Object.values(b.mis0).every((v) => Math.abs(v) < 1e-4);
      b.mis = { ...b.mis0 }; b.align = b.alignTarget = ok ? 1 : 0; b.tension = ok ? [1, 1, 1] : [0, 0, 0]; b.wasOk = ok;
    }
  }

  scramble(scale = 1) {
    this.seed = (this.seed * 31 + 11) % 9973;
    const R = rng(this.seed);
    for (const b of this.beads) {
      const k = (b.kind === 'C' ? 0.6 : b.kind === 'T' ? 0.85 : 1) * scale;
      b.mis = { rx: R() * 0.1 * k, ry: R() * 0.26 * k, rz: R() * 0.16 * k, x: R() * 0.55 * k, z: R() * 0.3 * k, y: -Math.abs(R()) * 0.25 * k };
      b.align = 0; b.alignTarget = 0; b.tension = [0, 0, 0]; b.delay = b.index * 0.035;
    }
  }

  twist(b, drx, dry, drz) {
    const k = 1 - ease(b.align);
    for (const key of Object.keys(b.mis)) b.mis[key] *= k;
    b.mis.rx = THREE.MathUtils.clamp(b.mis.rx + drx, -0.4, 0.4);
    b.mis.ry = THREE.MathUtils.clamp(b.mis.ry + dry, -0.7, 0.7);
    b.mis.rz = THREE.MathUtils.clamp(b.mis.rz + drz, -0.4, 0.4);
    b.align = 0; b.alignTarget = 0; b.tension = [0, 0, 0];
  }

  update(dt, time) {
    for (const b of this.beads) {
      const goal = Math.max(b.alignTarget, (b.tension[0] + b.tension[1] + b.tension[2]) / 3);
      b.align += (goal - b.align) * Math.min(1, dt * 1.6);
      const k = 1 - ease(b.align), m = b.mis, j = (this.jitter || 0) * k * 0.05;
      if (!b.show) { b.show = {}; b.vel = {}; for (const key of KEYS) { b.show[key] = m[key] * k; b.vel[key] = 0; } }
      if (b.delay > 0) b.delay -= dt;
      else for (const key of KEYS) {
        b.vel[key] += ((m[key] * k - b.show[key]) * STIFF - b.vel[key] * DAMP) * dt;
        b.show[key] += b.vel[key] * dt;
      }
      const v = b.show;
      eA.set(v.rx + j * Math.sin(time * 2.3 + b.index), v.ry + j * Math.sin(time * 1.7 + b.index * 2), v.rz + j * Math.cos(time * 2.9 + b.index));
      b.group.quaternion.setFromEuler(eA);
      b.tremor = (b.tremor ?? 0) * Math.exp(-dt * 2.2);
      b.group.position.set(b.pivot.x + v.x + tremor(b, time), b.pivot.y + v.y, b.pivot.z + v.z);
      const u = b.mat.userData.u;
      u.time.value = time;
      u.tension.value += (k - u.tension.value) * Math.min(1, dt * 3);
      u.glow.value += ((b.align > 0.97 ? 1 : 0) * (b.glowBoost ?? 1) - u.glow.value) * Math.min(1, dt * 2);
    }
    // диск следует за обоими соседями: середина их движений
    for (const d of this.discs) {
      if (!d.lo) continue;
      vA.copy(d.c).sub(d.up.pivot).applyQuaternion(d.up.group.quaternion).add(d.up.group.position);
      vB.copy(d.c).sub(d.lo.pivot).applyQuaternion(d.lo.group.quaternion).add(d.lo.group.position);
      d.mesh.position.copy(vA).add(vB).multiplyScalar(0.5);
      d.mesh.quaternion.copy(d.up.group.quaternion).slerp(d.lo.group.quaternion, 0.5);
      d.mat.userData.u.squeeze.value = THREE.MathUtils.clamp(Math.abs(d.up.mis.y) * (1 - ease(d.up.align)) * 3, 0, 1);
      d.mat.userData.u.glow.value = Math.min(d.up.mat.userData.u.glow.value, d.lo.mat.userData.u.glow.value);
    }
    // лопатки ложатся на одну высоту, когда встал седьмой грудной
    const lvl = 1 - ease(this.byId('T7').align);
    for (const s of this.scapulae) s.position.y = s.userData.side * lvl * 0.7;
  }

  centerOf(b, out = new THREE.Vector3()) { return out.copy(b.group.position); }
  idealPoints() { return this.beads.map((b) => b.pivot.clone()); }
  byId(id) { return this.beads.find((b) => b.id === id); }
}
