// Одна пара фантомных рук (модели W3C WebXR, MIT). Из большого, указательного и безымянного пальца
// каждой руки выходят три струны. Руки подлетают к позвонку по дуге, берут струны, тянут и отпускают,
// когда позвонок встал. Движение — на пружинах: с разгоном, торможением и лёгкой дрожью при щипке.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { skinMaterial } from './materials.js';
import { fetchBinary } from './anatomy.js';

// Углы сгиба суставов (рад): раскрытая рука и рука, держащая струны.
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
// В моделях WebXR суставы не вложены друг в друга, поэтому цепочку пальца считаем сами (прямая кинематика):
// сгиб сустава поворачивает всю оставшуюся часть пальца вокруг этого сустава.
const CHAIN = { thumb: ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'], other: ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] };
const OPEN = { thumb: [-0.05, -0.08, -0.05], 'index-finger': [0.1, 0.12, 0.06], 'middle-finger': [0.2, 0.25, 0.12], 'ring-finger': [0.16, 0.2, 0.1], 'pinky-finger': [0.25, 0.3, 0.16] };
const GRIP = { thumb: [-0.5, -0.45, -0.35], 'index-finger': [0.32, 0.4, 0.3], 'middle-finger': [0.95, 1.15, 0.75], 'ring-finger': [0.38, 0.45, 0.32], 'pinky-finger': [1.05, 1.2, 0.8] };
// Пальцы смыкаются не разом: первым указательный, следом средний и безымянный, мизинец, большой — последним.
const LAG = { thumb: 0.22, 'index-finger': 0, 'middle-finger': 0.08, 'ring-finger': 0.12, 'pinky-finger': 0.17 };
const TIPS = { thumb: 'thumb-tip', index: 'index-finger-tip', ring: 'ring-finger-tip' };
const REST = (side) => new THREE.Vector3(side * 26, 44, 42);   // в покое — за спиной на уровне лопаток, не поверх кистей скелета

const qX = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const acc = new THREE.Quaternion(), rq = new THREE.Quaternion(), ax = new THREE.Vector3(), dv = new THREE.Vector3();

function bendFinger(c, g) {
  acc.identity();
  for (let k = 0; k < c.bones.length; k++) {
    const i = k - c.first;
    const angle = i >= 0 && i < 3 ? THREE.MathUtils.lerp(c.open[i], c.grip[i], g) : 0;
    ax.copy(X).applyQuaternion(rq.copy(acc).multiply(c.q[k]));
    acc.premultiply(rq.setFromAxisAngle(ax, angle));
    c.bones[k].quaternion.copy(acc).multiply(c.q[k]);
    if (k + 1 < c.bones.length) c.bones[k + 1].position.copy(c.bones[k].position).add(dv.subVectors(c.p[k + 1], c.p[k]).applyQuaternion(acc));
  }
}

// Фантомная кисть не обрывается срезом на запястье: от запястья к ладони она плавно проявляется из воздуха.
function fadeWrist(mat, mesh, root) {
  const loc = (n) => mesh.worldToLocal(root.getObjectByName(n).getWorldPosition(new THREE.Vector3()));
  const wrist = loc('wrist'), dir = loc('middle-finger-metacarpal').sub(wrist).normalize();
  const orig = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    orig(sh);
    sh.uniforms.wristP = { value: wrist }; sh.uniforms.wristD = { value: dir };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; uniform vec3 wristP, wristD;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(-0.012, 0.035, dot(vBind - wristP, wristD));');
  };
}

function rig(model, side) {
  const root = SkeletonUtils.clone(model);
  const mat = skinMaterial();
  mat.userData.u.ghost.value = 0.85; mat.userData.u.gold.value = 0.4; mat.userData.u.fade.value = 0;
  mat.depthWrite = false;
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; o.renderOrder = 15; if (!mat.userData.wrist) { fadeWrist(mat, o, root); mat.userData.wrist = true; } } });
  const fingers = FINGERS.map((f) => {
    const bones = (CHAIN[f] ?? CHAIN.other).map((j) => root.getObjectByName(`${f}-${j}`));
    return { bones, p: bones.map((b) => b.position.clone()), q: bones.map((b) => b.quaternion.clone()), open: OPEN[f], grip: GRIP[f], lag: LAG[f], first: f === 'thumb' ? 0 : 1 };
  });
  // опорная система руки: пальцы → +x, сторона большого пальца → +y, центр трёх кончиков → начало координат
  root.updateMatrixWorld(true);
  const p = (n) => root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const f = p('middle-finger-phalanx-proximal').sub(p('wrist')).normalize();
  const a = p('index-finger-metacarpal').sub(p('pinky-finger-metacarpal'));
  a.addScaledVector(f, -a.dot(f)).normalize();
  const basis = new THREE.Matrix4().makeBasis(f, a, new THREE.Vector3().crossVectors(f, a)).invert();
  const center = p(TIPS.thumb).add(p(TIPS.index)).add(p(TIPS.ring)).divideScalar(3);
  root.scale.setScalar(100);                             // модель в метрах, сцена в сантиметрах
  root.position.copy(center).multiplyScalar(-100);
  const inner = new THREE.Group(); inner.quaternion.setFromRotationMatrix(basis); inner.add(root);
  const holder = new THREE.Group(); holder.add(inner);
  const tips = Object.fromEntries(Object.entries(TIPS).map(([k, n]) => [k, root.getObjectByName(n)]));
  return { side, holder, mat, fingers, tips, pos: REST(side), vel: new THREE.Vector3(), dist: 99, out: {} };
}

export class Hands {
  constructor(scene) { this.scene = scene; this.bead = null; this.attach = 0; this.grip = 0; this.pull = 0; this.tugV = 0; }

  async load() {
    const loader = new GLTFLoader();
    const [l, r] = await Promise.all(['models/left.glb.txt', 'models/right.glb.txt'].map(async (u) => loader.parseAsync(await fetchBinary(u), '')));
    this.l = rig(l.scene, -1); this.r = rig(r.scene, 1);
    this.scene.add(this.l.holder, this.r.holder);
  }

  tips(side) { return this[side].out; }
  tug(strength) { this.tugV += 6 + strength * 10; }
  ready(b) { return this.bead === b && this.grip > 0.9; }

  update(dt, time, focus, strings) {
    // смена позвонка: сначала отпустить струны, потом лететь
    if (focus !== this.bead) {
      this.attach = Math.max(0, this.attach - dt * 4);
      this.grip = Math.max(0, this.grip - dt * 3);
      if (this.attach <= 0) this.bead = focus;
    }
    const b = this.bead;
    const done = !!b && b.align > 0.97 && !strings.tightening(b);
    const tension = b ? (b.tension[0] + b.tension[1] + b.tension[2]) / 3 : 0;
    this.tugV -= this.tugV * Math.min(1, dt * 6);
    this.pull += ((b && !done ? tension * 1.4 : 0) + this.tugV * 0.08 - this.pull) * Math.min(1, dt * 5);

    for (const h of [this.l, this.r]) {
      let target, right, up;
      if (b) {
        // кончики пальцев — сбоку от позвонка, на уровне его центра; натяжение отводит руки наружу
        right = new THREE.Vector3(1, 0, 0).applyQuaternion(b.target.quat);
        up = new THREE.Vector3(0, 1, 0).applyQuaternion(b.target.quat);
        const D = b.w / 2 + 3.8 + this.pull + (done ? 4 : 0);
        target = b.group.position.clone().addScaledVector(right, h.side * D).add(new THREE.Vector3(0, 0, done ? 3 : 0.6));
      } else {
        right = new THREE.Vector3(1, 0, 0); up = new THREE.Vector3(0, 1, 0);
        target = REST(h.side);
      }
      h.dist = target.distanceTo(h.pos);
      target.z += Math.min(h.dist, 30) * 0.35;                    // в пути рука идёт дугой, отходя от спины
      target.addScaledVector(up, Math.sin(time * 1.1 + h.side) * 0.12);
      // пружина: разгон, торможение, лёгкий доводящий перелёт
      const k = 26, c = 2 * Math.sqrt(k) * 0.82;
      h.vel.addScaledVector(target.sub(h.pos), k * dt).addScaledVector(h.vel, -c * dt);
      h.pos.addScaledVector(h.vel, dt);
      h.holder.position.copy(h.pos);
      h.holder.position.y += this.tugV * 0.01 * Math.sin(time * 47 + h.side);   // дрожь после щипка
      // пальцы смотрят на позвонок, большой палец — вверх; запястье чуть подаётся при натяжении
      const dir = right.clone().multiplyScalar(-h.side);
      const a = up.clone().addScaledVector(dir, -up.dot(dir)).normalize();
      const goalQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, a, new THREE.Vector3().crossVectors(dir, a)));
      goalQ.multiply(qX.setFromAxisAngle(Z, -h.side * this.pull * 0.05 + Math.sin(time * 0.8 + h.side) * 0.02));
      h.holder.quaternion.slerp(goalQ, Math.min(1, dt * 6));
    }
    // хват: обе руки на месте, а позвонок ещё не встал
    const arrived = !!b && this.l.dist < 1.5 && this.r.dist < 1.5 && this.l.vel.length() < 8 && this.r.vel.length() < 8;
    const wantGrip = b === focus && arrived && !done ? 1 : 0;
    this.grip += (wantGrip - this.grip) * Math.min(1, dt * (wantGrip ? 3.2 : 2.5));
    if (b === focus) this.attach = THREE.MathUtils.smoothstep(this.grip, 0.3, 0.9);

    for (const h of [this.l, this.r]) {
      for (const c of h.fingers) bendFinger(c, THREE.MathUtils.smoothstep(this.grip, c.lag, c.lag + 0.75));
      h.holder.updateMatrixWorld(true);
      for (const [k, bone] of Object.entries(h.tips)) h.out[k] = bone.getWorldPosition(h.out[k] ?? new THREE.Vector3());
      h.mat.userData.u.fade.value += ((b ? 1 : 0.5) - h.mat.userData.u.fade.value) * Math.min(1, dt * 2);
    }
  }
}
