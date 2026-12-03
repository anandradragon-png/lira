// Руками: оттянуть и отпустить струну, щёлкнуть по ней, покрутить позвонок.
// Пустое место — вращение камеры (это делает OrbitControls).
import * as THREE from 'three';

export class Hand {
  constructor(app) {
    this.app = app;
    this.canvas = app.stage.renderer.domElement;
    this.ray = new THREE.Raycaster();
    this.drag = null;
    // ловим нажатие раньше OrbitControls: на уровне окна, в фазе захвата
    window.addEventListener('pointerdown', (e) => this.down(e), { capture: true });
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
  }

  ndc(e) { const r = this.canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }

  pickBead(e) {
    const { spine, stage } = this.app;
    this.ray.setFromCamera(this.ndc(e), stage.camera);
    const meshes = [];
    for (const b of spine.beads) meshes.push(b.mesh, ...b.extra);
    const hit = this.ray.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.bead : null;
  }

  down(e) {
    if (e.target !== this.canvas || (e.button ?? 0) !== 0 || !e.isPrimary) return;   // второй палец — это щипок (zoom.js)
    // игра «Найди шум»: касание позвонка — только выбор (без поворота и струн), засчитывается, когда палец поднят
    if (this.app.pickHook) {
      const bead = this.pickBead(e);
      if (bead) this.drag = { kind: 'pick', bead, x: e.clientX, y: e.clientY, moved: 0 };
      return;
    }
    const { strings, stage } = this.app;
    const r = this.canvas.getBoundingClientRect();
    const hit = strings.pick(e.clientX - r.left, e.clientY - r.top, stage.camera, r.width, r.height);
    if (hit) {
      const normal = stage.camera.getWorldDirection(new THREE.Vector3());
      this.drag = { kind: 'string', hit, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, hit.point), d: new THREE.Vector3(), x: e.clientX, y: e.clientY };
      stage.controls.enabled = false;
      this.app.select(hit.s.bead, false);
      return;
    }
    const bead = this.pickBead(e);
    if (bead) {
      this.drag = { kind: 'bead', bead, x: e.clientX, y: e.clientY, moved: 0 };
      stage.controls.enabled = false;
      this.app.select(bead, false);
    }
  }

  move(e) {
    const d = this.drag, { strings, stage, spine } = this.app;
    if (!d) {
      if (e.target !== this.canvas || e.pointerType === 'touch') return;
      const r = this.canvas.getBoundingClientRect();
      const over = strings.pick(e.clientX - r.left, e.clientY - r.top, stage.camera, r.width, r.height);
      this.canvas.classList.toggle('hover-string', !!over);
      return;
    }
    if (d.kind === 'string') {
      this.ray.setFromCamera(this.ndc(e), stage.camera);
      const p = new THREE.Vector3();
      if (this.ray.ray.intersectPlane(d.plane, p)) {
        d.d.copy(p).sub(d.hit.point).clampLength(0, 4.5);
        d.hit.s.pull = { u: d.hit.u, d: d.d };
      }
      return;
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.kind === 'pick' || d.moved < 4) return;
    this.canvas.classList.add('dragging');
    spine.twist(d.bead, dy * 0.005, dx * 0.007, e.shiftKey ? dx * 0.005 : 0);
    d.bead.align = 0;
  }

  // Второй палец коснулся экрана — начался щипок: струну отпустить без звука, поворот позвонка прекратить.
  cancel() {
    const d = this.drag;
    if (!d) return;
    if (d.kind === 'string') d.hit.s.pull = null;
    this.canvas.classList.remove('dragging');
    this.drag = null;
  }

  up() {
    const d = this.drag;
    if (!d) return;
    const { strings, stage } = this.app;
    if (d.kind === 'pick') {
      this.drag = null;
      if (d.moved < 8) this.app.pickHook?.(d.bead);                // палец почти не сдвинулся — это касание, а не поворот камеры
      return;
    }
    if (d.kind === 'string') {
      const s = d.hit.s, len = d.d.length();
      s.pull = null;
      const strength = Math.min(1, len / 4.5);
      if (len < 0.2) strings.pluck(s, 0.6, 0.34);
      else strings.pluck(s, strength, 0.2 + strength * 0.55);
    } else if (d.moved < 4) {
      this.app.select(d.bead, true);
    }
    this.canvas.classList.remove('dragging');
    stage.controls.enabled = true;
    this.drag = null;
  }
}
