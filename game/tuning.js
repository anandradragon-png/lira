// «Настройка» (ТЗ 2, шаг 3): она тянет три струнки бусины, пока та не встанет на место.
// Пока бусина не на месте, звук струны «плывёт» (лёгкая расстройка и дрожь высоты), когда встала — звучит чисто.
// Время считается от момента, когда пальцы взяли струны, до момента, когда бусина встала.
// Сравнение — только с её же прошлым временем.

export class Tuning {
  constructor(app) {
    this.app = app;
    this.b = null;
    app.frameHooks.push(() => this.frame());
    // «плывущий» звук: чем дальше бусина от места, тем сильнее расстройка
    app.lyre.wobbleFor = (bead) => (this.app.soft || this.b ? Math.max(0, 1 - bead.align) : 0);
  }

  // Начать настройку бусины. done(seconds) вызывается, когда она встала.
  start(id, done) {
    const { spine, strings } = this.app;
    const b = spine.byId(id);
    // если бусина уже стоит, она снова чуть «отходит» — чтобы было что настроить (у неё своё положение со снимка)
    if (b.align > 0.9) {
      const m0 = b.mis0, small = Object.values(m0).every((v) => Math.abs(v) < 1e-4);
      b.mis = small ? { rx: 0.05, ry: 0.12, rz: -0.08, x: 0.25, y: -0.1, z: 0.12 } : { ...m0 };
      b.align = 0; b.alignTarget = 0; b.tension = [0, 0, 0];
      for (const s of b.strings) s.tighten = null;
    }
    this.b = b; this.t0 = null; this.done = done;
    this.app.select(b, true);
    strings.focus = b;
  }

  cancel() { this.b = null; this.done = null; }

  frame() {
    const b = this.b;
    if (!b) return;
    const now = performance.now();
    if (this.t0 == null && this.app.hands.ready(b)) this.t0 = now;
    if (this.t0 != null && b.align > 0.97 && !this.app.strings.tightening(b)) {
      const sec = (now - this.t0) / 1000, done = this.done;
      this.b = null; this.done = null;
      done?.(sec);
    }
  }
}
