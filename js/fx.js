// Моушн сцены: что происходит в момент «позвонок встал на место» и когда выровнен весь позвоночник.
// Весь позвоночник встал — от таза по всему скелету к голове и стопам проходит зелёная волна, скелет остаётся тихо светиться.
// Волна-кольцо вокруг позвонка, огоньки бегут по главной струне к Земле и к звезде,
// по струнам в руках при натяжении течёт свет — от кончиков пальцев к кости.
import * as THREE from 'three';
import { glowTexture } from './poles.js';
import { WAVE } from './materials.js';

const outCubic = (k) => 1 - Math.pow(1 - k, 3);
const tP = new THREE.Vector3();

export class Fx {
  constructor(scene, spine, strings, poles) {
    Object.assign(this, { scene, spine, strings, poles, time: 0, items: [], queue: [] });
    this.tex = glowTexture();
    this.ringGeo = new THREE.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2);
    this.flow = Array.from({ length: 6 }, () => this.sprite(new THREE.Color(2.4, 1.8, 0.8), 0.9));
  }

  sprite(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size); s.renderOrder = 25; this.scene.add(s);
    return s;
  }

  // Кольцо света расходится в плоскости позвонка.
  ring(b, strength = 1) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: WAVE.soft.value ? new THREE.Color(1.8, 1.35, 0.5) : new THREE.Color(0.5, 1.8, 0.75), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(b.target.pos); m.quaternion.copy(b.target.quat); m.renderOrder = 24;
    this.scene.add(m);
    this.items.push({ kind: 'ring', obj: m, t: 0, dur: 1.1, r0: b.w * 0.55, r1: b.w * (1.4 + strength), a: 0.75 * strength });
  }

  // Огонёк по главной струне от позвонка к Земле (dir −1) или к звезде (dir +1).
  runner(b, dir, delay = 0) {
    const n = this.spine.beads.length + 4, u0 = (b.index + 2) / (n - 1);
    const s = this.sprite(new THREE.Color(2.6, 2, 1), 2.6);
    this.items.push({ kind: 'run', obj: s, t: -delay, dur: 1.4 + (dir > 0 ? 1 - u0 : u0) * 1.6, u0, u1: dir > 0 ? 1 : 0 });
  }

  // Позвонок встал: вспышка кости, кольцо, огоньки в обе стороны, струны вздрагивают.
  snap(b) {
    b.mat.userData.u.glow.value = 2.4;
    this.ring(b, 1);
    this.runner(b, -1); this.runner(b, 1);
    for (const s of b.strings) s.vib = Math.max(s.vib, 0.45);
    for (const d of this.spine.discs) if (d.up === b || d.lo === b) d.seat = 0;
  }

  // Посадка позвонка: соседние диски сжимаются, чуть раздаются вбок (хрящ сохраняет объём) и пружинисто возвращаются.
  updateDiscs(dt) {
    for (const d of this.spine.discs) {
      if (d.seat == null) continue;
      d.seat += dt;
      const k = Math.exp(-5 * d.seat) * Math.cos(13 * d.seat);
      d.mesh.scale.set(1 + 0.07 * k, 1 - 0.16 * k, 1 + 0.07 * k);
      if (d.seat > 1.4) { d.mesh.scale.set(1, 1, 1); d.seat = null; }
    }
  }

  // Весь позвоночник на месте: волна снизу вверх, в конце раскрывается звезда.
  wave() {
    WAVE.waveO.value.copy(this.spine.byId('S').target.pos);
    this.green = { t: 0 };
    this.spine.beads.forEach((b, i) => this.queue.push({ at: this.time + 0.4 + i * 0.09, b }));
    const last = this.spine.beads[this.spine.beads.length - 1];
    this.runner(last, 1, 0.4 + this.spine.beads.length * 0.09);
    this.poles.flare(this.time + 0.4 + this.spine.beads.length * 0.09 + 1.2);
  }

  update(dt, time, hands) {
    this.time = time;
    this.queue = this.queue.filter((q) => {
      if (time < q.at) return true;
      q.b.mat.userData.u.glow.value = 2.2; this.ring(q.b, 0.5); return false;
    });
    this.items = this.items.filter((it) => {
      it.t += dt;
      const k = THREE.MathUtils.clamp(it.t / it.dur, 0, 1);
      if (it.kind === 'ring') {
        it.obj.scale.setScalar(THREE.MathUtils.lerp(it.r0, it.r1, outCubic(k)));
        it.obj.material.opacity = it.a * Math.pow(1 - k, 2) * Math.min(1, k * 10);
      } else if (this.strings.mainCurve) {
        this.strings.mainCurve.getPoint(THREE.MathUtils.lerp(it.u0, it.u1, outCubic(k)), it.obj.position);
        it.obj.material.opacity = it.t < 0 ? 0 : Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.9 + 0.1 * (1 - k);
      }
      if (k < 1) return true;
      this.scene.remove(it.obj); it.obj.material.dispose();
      return false;
    });
    this.updateGreen(dt);
    this.updateDiscs(dt);
    this.updateFlow(time, hands);
  }

  // Фронт зелёной волны: 0 → 120 см за 4,5 с (от таза до макушки и стоп), потом скелет светится спокойно,
  // пока весь позвоночник стоит ровно. Сбился хоть один позвонок — свечение гаснет.
  updateGreen(dt) {
    const g = this.green, all = this.spine.beads.every((b) => b.align > 0.97);
    if (g) {
      g.t += dt;
      const k = Math.min(1, g.t / 4.5);
      WAVE.waveR.value = 120 * (0.5 - 0.5 * Math.cos(Math.PI * k));
      WAVE.waveOn.value = Math.sin(Math.PI * Math.min(1, k * 1.1));
      if (k >= 1) this.green = null;
    } else WAVE.waveOn.value = 0;
    WAVE.calm.value += ((all && (!g || g.t > 2) ? 1 : 0) - WAVE.calm.value) * Math.min(1, dt * 1.5);
  }

  // Ток по струнам в руках: пока руки тянут или человек оттягивает струну, свет идёт от пальцев к кости.
  updateFlow(time, hands) {
    const b = hands?.bead, on = !!b && hands.attach > 0.6;
    this.flow.forEach((sp, i) => {
      const s = b?.strings[i >> 1];
      const active = on && s && (s.tighten || s.pull);
      sp.material.opacity += ((active ? 1 : 0) - sp.material.opacity) * 0.15;
      if (sp.material.opacity < 0.01 || !s) return;
      const p = (time * 0.9 + i * 0.37) % 1, u = i & 1 ? 1 - p * 0.5 : p * 0.5;
      this.strings.pointAt(s, u, tP);
      sp.position.copy(tP);
      sp.scale.setScalar(0.6 + Math.sin(Math.PI * p) * 0.6);
    });
  }
}
