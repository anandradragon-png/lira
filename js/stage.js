// Сцена: рендер, камера с плавными пролётами, свет, золотое свечение, пыль в воздухе.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sph = new THREE.Spherical();

const Finish = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;
    float r(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float v = smoothstep(1.15, 0.35, length(vUv - 0.5) * 1.35);
      c.rgb *= mix(0.35, 1.0, v);
      gl_FragColor = c; }`
};

export class Stage {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.maxPR = Math.min(window.devicePixelRatio, 1.75);
    r.setPixelRatio(this.maxPR);
    this.perf = { last: 0, sum: 0, n: 0, good: 0 };
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.8;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080808);
    this.scene.fog = new THREE.FogExp2(0x080808, 0.0011);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
    this.camera.position.set(0, 16, 340);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 520;
    this.controls.target.set(0, 6, 0);
    this.controls.autoRotate = !REDUCED;          // на заставке фигура медленно поворачивается
    this.controls.autoRotateSpeed = 0.5;
    this.controls.addEventListener('start', () => { this.userHold = performance.now() + 7000; this.fly = null; this.touching = true; });
    this.controls.addEventListener('end', () => { this.touching = false; });
    this.drift = new THREE.Vector3(); this.driftAmp = 0;

    const key = new THREE.DirectionalLight(0xffe2b8, 1.7); key.position.set(40, 90, 80); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xd4af37, 1.6); rim.position.set(-60, 40, -50); this.scene.add(rim);
    const fill = new THREE.PointLight(0xffb070, 110, 120, 1.6); fill.position.set(0, 30, 40); this.scene.add(fill);
    this.scene.add(new THREE.HemisphereLight(0x3a2a18, 0x080808, 0.6));
    this.follow = new THREE.PointLight(0xffd27a, 0, 30, 1.8); this.scene.add(this.follow);

    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.4, 1.0);
    this.composer.addPass(this.bloom);
    this.finish = new ShaderPass(Finish);
    this.composer.addPass(this.finish);
    this.composer.addPass(new OutputPass());

    this.dust = this.makeDust();
    this.scene.add(this.dust);
    this.fly = null;
    this.userHold = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  makeDust() {
    const n = 1400, p = new Float32Array(n * 3), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (Math.random() - 0.5) * 260; p[i * 3 + 1] = Math.random() * 220 - 60; p[i * 3 + 2] = (Math.random() - 0.5) * 260;
      sz[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float time, px; attribute float seed; varying float vA;
        void main(){ vec3 q = position; q.y += sin(time * 0.1 + seed * 40.) * 3.; q.x += cos(time * 0.07 + seed * 20.) * 2.;
          vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv;
          vA = 0.35 + 0.3 * seed;
          vA *= smoothstep(12., 40., -mv.z);
          gl_PointSize = min(px * (1.0 + seed * 2.5) * 90. / -mv.z, 6. * px); }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.8, 0.45, vA * 0.5 * smoothstep(0.5, 0.0, d)); }`
    });
    m.uniforms.px.value = this.renderer.getPixelRatio();
    return new THREE.Points(g, m);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
    this.camera.aspect = w / h;
    // на узком экране отходим дальше, чтобы фигура помещалась
    this.camera.fov = w < h ? 52 : 38;
    this.camera.updateProjectionMatrix();
  }

  // Пролёт камеры: по дуге вокруг цели, а не по прямой; на длинных перелётах камера чуть отходит
  // в середине пути и снова приближается. Если человек сам крутит сцену — ждём, пока отпустит.
  flyTo(target, position, seconds = 4, then = null) {
    const fromT = this.controls.target.clone(), fromP = this.camera.position.clone();
    const sA = new THREE.Spherical().setFromVector3(fromP.clone().sub(fromT));
    const sB = new THREE.Spherical().setFromVector3(position.clone().sub(target));
    let dTheta = sB.theta - sA.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
    const lift = REDUCED ? 0 : Math.min(0.22, fromT.distanceTo(target) / 260 + Math.abs(dTheta) * 0.06);
    this.fly = { t0: performance.now(), dur: seconds * 1000, fromT, toT: target.clone(), sA, sB, dTheta, lift, then };
    this.zoomGoal = null;
  }

  // Чёткость под силу устройства: среднее время кадра за ~1 с. Медленнее 40 кадров/с — снижаем разрешение
  // на ступень (не ниже 1); три секунды подряд держит не меньше 50 кадров/с (кадр ≤ 20 мс) —
  // возвращаем ступень. Первые 4 с после запуска не считаем: видеокарта в это время готовит шейдеры.
  adapt() {
    const now = performance.now(), p = this.perf, dt = now - p.last;
    p.last = now;
    p.start ??= now + 4000;
    if (dt > 200 || now < p.start) return;                  // разогрев, спрятанная вкладка или разовая пауза
    p.sum += dt; p.n++;
    if (p.n < 60) return;
    const avg = p.sum / p.n; p.sum = 0; p.n = 0;
    const pr = this.renderer.getPixelRatio();
    if (avg > 25 && pr > 1) { p.failed = Math.min(p.failed ?? 9, pr); this.setPR(Math.max(1, pr - 0.25)); }
    else if (avg <= 20 && pr + 0.25 < (p.failed ?? 9) && pr < this.maxPR && ++p.good >= 3) { p.good = 0; this.setPR(Math.min(this.maxPR, pr + 0.25)); }
    else if (avg > 20) p.good = 0;
  }

  setPR(pr) { this.renderer.setPixelRatio(pr); this.composer.setPixelRatio?.(pr); this.dust.material.uniforms.px.value = pr; this.resize(); }

  // Живая камера: в покое едва заметно «дышит», как в руках оператора (до 0,6% расстояния до цели).
  // Смещение снимается перед каждым шагом управления, поэтому не копится; при касании и пролёте гаснет.
  handheld(time) {
    const idle = !REDUCED && !this.fly && !this.touching && performance.now() > this.userHold;
    this.driftAmp += ((idle ? 1 : 0) - this.driftAmp) * 0.02;
    const r = this.camera.position.distanceTo(this.controls.target) * 0.006 * this.driftAmp;
    this.drift.set(Math.sin(time * 0.31) + 0.4 * Math.sin(time * 0.83 + 1), 0.7 * Math.sin(time * 0.23 + 2) + 0.3 * Math.sin(time * 0.67), 0.5 * Math.sin(time * 0.19 + 4)).multiplyScalar(r);
    this.camera.position.add(this.drift);
    this.camera.lookAt(this.controls.target);
  }

  // Плавный зум: камера доезжает до расстояния, заданного жестом (zoom.js), примерно за 0,3 с.
  approach() {
    if (this.zoomGoal == null) return;
    const t = this.controls.target, off = this.camera.position.clone().sub(t), d = off.length();
    const nd = d + (this.zoomGoal - d) * 0.2;
    this.camera.position.copy(t).add(off.multiplyScalar(nd / d));
    if (Math.abs(nd - this.zoomGoal) < 0.005 * this.zoomGoal) this.zoomGoal = null;
  }

  tick(time) {
    this.adapt();
    this.camera.position.sub(this.drift);                    // сначала снять «живое» смещение прошлого кадра
    if (this.fly && performance.now() > this.userHold) {
      const f = this.fly, k = Math.min(1, (performance.now() - f.t0) / f.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const L = THREE.MathUtils.lerp;
      this.controls.target.lerpVectors(f.fromT, f.toT, e);
      sph.set(L(f.sA.radius, f.sB.radius, e) * (1 + f.lift * Math.sin(Math.PI * e)), L(f.sA.phi, f.sB.phi, e), f.sA.theta + f.dTheta * e);
      this.camera.position.setFromSpherical(sph).add(this.controls.target);
      if (k >= 1) { this.fly = null; f.then?.(); }
    }
    this.approach();
    this.controls.update();
    this.handheld(time);
    this.dust.material.uniforms.time.value = time;
    this.finish.uniforms.time.value = time;
    this.composer.render();
  }
}
