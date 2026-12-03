// Струны: главная золотая (от Земли до звезды) и по три тонкие у каждого позвонка — поперёк и две крестиком.
// У выбранного позвонка струны выходят из кончиков пальцев рук (большой, указательный, безымянный),
// у остальных — втянуты внутрь кости. Натяжение ставит позвонок на место.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { EARTH_Y, STAR_Y } from './poles.js';

const N = 36;
const tO = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), tM = new THREE.Vector3();

function makeLine(width, color, points) {
  const g = new LineGeometry();
  g.setPositions(new Float32Array(points * 3));
  const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const l = new Line2(g, m);
  l.frustumCulled = false;
  l.renderOrder = 20;
  return l;
}

export class Strings {
  constructor(scene, spine) {
    this.spine = spine;
    this.group = new THREE.Group(); scene.add(this.group);
    this.list = []; this.focus = null; this.hands = null;
    this.main = { vib: 0, line: makeLine(1.8, new THREE.Color(1.5, 1.05, 0.35), 160) };
    this.mainPts = new Float32Array(160 * 3);
    this.group.add(this.main.line);
    this.onPluck = () => {};
    for (const b of spine.beads) {
      b.strings = [[1, 0], [1, 0.72], [1, -0.72]].map(([dx, dy], k) => {
        const s = { bead: b, k, dx, dy, vib: 0, phase: 0, pull: null, line: makeLine(2, new THREE.Color(2.0, 1.4, 0.5), N + 1), pts: new Float32Array((N + 1) * 3) };
        this.group.add(s.line); this.list.push(s);
        return s;
      });
    }
  }

  setResolution(w, h) { for (const l of [this.main.line, ...this.list.map((s) => s.line)]) l.material.resolution.set(w, h); }

  // Втянутая струна: короткая, внутри позвонка.
  retracted(s, a, b) {
    const t = s.bead.target, L = s.bead.w * 0.4;
    const off = new THREE.Vector3(L * s.dx, L * s.dy, 0).applyQuaternion(t.quat);
    a.copy(t.pos).sub(off); b.copy(t.pos).add(off);
  }

  // Концы струны: из пальцев рук, если руки держат этот позвонок, иначе — внутри кости.
  ends(s, a, b) {
    this.retracted(s, a, b);
    const h = this.hands;
    if (!h || h.bead !== s.bead || h.attach < 0.001) return;
    const L = h.tips('l'), R = h.tips('r');
    const lowL = L.thumb.y < L.ring.y ? L.thumb : L.ring, highL = lowL === L.thumb ? L.ring : L.thumb;
    const lowR = R.thumb.y < R.ring.y ? R.thumb : R.ring, highR = lowR === R.thumb ? R.ring : R.thumb;
    const [fa, fb] = [[L.index, R.index], [lowL, highR], [highL, lowR]][s.k];
    a.lerp(fa, h.attach); b.lerp(fb, h.attach);
  }

  pointAt(s, u, out) {
    if (s.ea) { tA.copy(s.ea); tB.copy(s.eb); } else this.ends(s, tA, tB);
    const c = tC.copy(s.bead.group.position);
    out.copy(tA).lerp(tB, u);
    const tent = 1 - Math.abs(2 * u - 1);
    out.addScaledVector(c.sub(tM.copy(tA).lerp(tB, 0.5)), Math.pow(tent, 0.8));
    out.y -= (1 - s.bead.tension[s.k]) * 0.06 * tA.distanceTo(tB) * Math.abs(Math.sin(2 * Math.PI * u));
    if (s.vib > 0.001) {
      const w = Math.sin(Math.PI * u) * Math.cos(s.phase) + 0.35 * Math.sin(2 * Math.PI * u) * Math.cos(s.phase * 2.03);
      out.z += w * s.vib * 0.8; out.y += w * s.vib * 0.2;
    }
    if (s.pull) out.addScaledVector(s.pull.d, u < s.pull.u ? u / s.pull.u : (1 - u) / (1 - s.pull.u));
    return out;
  }

  pluck(s, strength = 0.7, add = 0.34) {
    s.vib = Math.max(s.vib, 0.35 + strength * 0.9);
    s.bead.tension[s.k] = Math.min(1, s.bead.tension[s.k] + add);
    this.onPluck(s, strength);
  }

  // Плавное натяжение: руки тянут, струна набирает тонус и звучит.
  tighten(b, seconds = 1.6) { for (const s of b.strings) s.tighten = { from: b.tension[s.k], t: 0, dur: seconds }; }
  tightening(b) { return b.strings.some((s) => s.tighten); }

  // Струна пересчитывается, только если что-то в ней меняется: её держат руки, она звучит, её тянут,
  // натягивают или позвонок ещё движется. Остальные втянутые струны стоят — их точки не трогаем.
  busy(s) {
    const b = s.bead, v = b.vel;
    const moving = !v || Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z) + Math.abs(v.rx) + Math.abs(v.ry) + Math.abs(v.rz) > 1e-3 || b.tremor > 1e-3;
    return moving || this.hands?.bead === b || s.vib > 0.001 || s.pull || s.tighten || !s.drawn;
  }

  update(dt, time) {
    for (const s of this.list) {
      if (s.tighten) {
        const tg = s.tighten; tg.t += dt;
        const k = Math.min(1, tg.t / tg.dur);
        s.bead.tension[s.k] = Math.max(s.bead.tension[s.k], tg.from + (1 - tg.from) * k * k);
        if (k >= 1) { s.tighten = null; this.onPluck(s, 0.55); s.vib = Math.max(s.vib, 0.6); }
      }
      s.phase += dt * (26 + s.bead.index * 0.8);
      s.vib = s.vib > 0.001 ? s.vib * Math.exp(-dt * 2.0) : 0;
      // ещё один кадр после того, как руки отпустили струну: дорисовать её втянутой в кость
      const holding = this.hands?.bead === s.bead;
      if (this.busy(s) || s.heldPrev) {
        this.ends(s, s.ea ??= new THREE.Vector3(), s.eb ??= new THREE.Vector3());
        for (let i = 0; i <= N; i++) { this.pointAt(s, i / N, tO); s.pts[i * 3] = tO.x; s.pts[i * 3 + 1] = tO.y; s.pts[i * 3 + 2] = tO.z; }
        s.line.geometry.setPositions(s.pts);
        s.drawn = true;
      }
      s.heldPrev = holding;
      const held = this.hands?.bead === s.bead ? this.hands.attach : 0;
      s.line.material.opacity = 0.35 + held * 0.6 + s.vib * 0.3;
      s.line.material.linewidth = 1.1 + held * 1.4 + s.vib * 1.5;
    }
    this.updateMain(dt, time);
  }

  updateMain(dt, time) {
    const m = this.main;
    m.vib = m.vib > 0.001 ? m.vib * Math.exp(-dt * 1.2) : 0;
    if (!this.mainCurve) {
      const pts = this.spine.idealPoints(), top = pts[pts.length - 1];
      this.mainCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, EARTH_Y, pts[0].z), new THREE.Vector3(0, -40, pts[0].z), ...pts,
        new THREE.Vector3(0, top.y + 30, top.z), new THREE.Vector3(0, STAR_Y, top.z)]);
    }
    if (m.vib === 0 && m.still) { m.line.material.opacity = 0.75; return; }
    m.still = m.vib === 0;
    const curve = this.mainCurve;
    for (let i = 0; i < 160; i++) {
      const u = i / 159;
      curve.getPoint(u, tO);
      const hum = m.vib * 0.6 * Math.sin(u * 140 - time * 30) * Math.sin(Math.PI * u);
      this.mainPts.set([tO.x + hum, tO.y, tO.z], i * 3);
    }
    m.line.geometry.setPositions(this.mainPts);
    m.line.material.opacity = 0.75 + m.vib * 0.3;
  }

  // Поиск струны под пальцем: только струны, которые сейчас держат руки, радиус 18 px.
  pick(x, y, camera, w, h) {
    let best = null, bd = 18;
    const p = new THREE.Vector3();
    for (const s of this.list) {
      if (!(this.hands?.bead === s.bead && this.hands.attach > 0.5)) continue;
      for (let i = 2; i <= N - 2; i++) {
        p.fromArray(s.pts, i * 3).project(camera);
        if (p.z > 1) continue;
        const d = Math.hypot((p.x * 0.5 + 0.5) * w - x, (-p.y * 0.5 + 0.5) * h - y);
        if (d < bd) { bd = d; best = { s, u: i / N, point: new THREE.Vector3().fromArray(s.pts, i * 3) }; }
      }
    }
    return best;
  }
}
