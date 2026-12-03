// Приближение и отдаление: колёсико мыши, щипок на тачпаде (Chrome и Safari), щипок двумя пальцами на телефоне.
// Камера не прыгает ступенями: жест задаёт желаемое расстояние, камера плавно доезжает до него (stage.js).
//
// Почему отдельно от OrbitControls: Safari на Mac присылает щипок тачпада событиями gesture*, которых OrbitControls
// не понимает; колёсико там приближает одинаковым шагом на любое движение; а на телефоне первый палец на кости
// забирает касание под поворот позвонка, и щипок вторым пальцем пропадает.
export class Zoom {
  constructor(app) {
    this.app = app;
    const st = app.stage, c = st.renderer.domElement;
    this.c = c;
    st.controls.enableZoom = false;
    this.touches = new Map();
    this.pinch = null;
    this.gesture = null;

    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.gesture) return;                                  // в Safari щипок уже пришёл жестом
      const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
      // щипок тачпада (Chrome присылает его с ctrlKey) — чувствительнее, колёсико и прокрутка двумя пальцами — мягче
      this.by(Math.exp(clamp(px, -120, 120) * (e.ctrlKey ? 0.012 : 0.0015)));
    }, { passive: false });

    // Safari на Mac: щипок тачпада
    c.addEventListener('gesturestart', (e) => { e.preventDefault(); this.gesture = e.scale || 1; });
    c.addEventListener('gesturechange', (e) => { e.preventDefault(); if (!this.gesture) return; this.by(this.gesture / e.scale); this.gesture = e.scale; });
    c.addEventListener('gestureend', (e) => { e.preventDefault(); this.gesture = null; });

    // Телефон: два пальца на холсте — щипок; поворот позвонка, начатый первым пальцем, отменяется
    window.addEventListener('pointerdown', (e) => this.down(e), { capture: true });
    window.addEventListener('pointermove', (e) => this.move(e), { capture: true });
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => this.up(e), { capture: true });
  }

  // Изменить расстояние до цели в k раз (k < 1 — ближе).
  by(k) {
    const st = this.app.stage, ctl = st.controls;
    const now = st.zoomGoal ?? st.camera.position.distanceTo(ctl.target);
    st.zoomGoal = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, now * k));
    st.fly = null;                                                // жест важнее автоматического пролёта
    st.userHold = performance.now() + 7000;
  }

  dist() { const [a, b] = [...this.touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }

  down(e) {
    if (e.pointerType !== 'touch' || e.target !== this.c) return;
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.touches.size === 2) {
      this.app.hand.cancel();
      this.app.stage.controls.enabled = false;                    // на время щипка камеру не вращаем
      this.pinch = this.dist();
    }
  }

  move(e) {
    const t = this.touches.get(e.pointerId);
    if (!t) return;
    t.x = e.clientX; t.y = e.clientY;
    if (!this.pinch || this.touches.size < 2) return;
    const d = this.dist();
    if (d > 0 && this.pinch > 0) this.by(this.pinch / d);
    this.pinch = d;
  }

  up(e) {
    if (!this.touches.delete(e.pointerId)) return;
    if (this.touches.size < 2) this.pinch = null;
    if (this.touches.size === 0) this.app.stage.controls.enabled = true;
  }
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
