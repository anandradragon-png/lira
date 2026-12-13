// Звук лиры: щипок струны, тихий фон-бурдон и колокольчик, когда позвонок встал.
// Ноты — пентатоника ре, снизу вверх выше: это музыка, а не физиология.
// Физиология — в пульсации: громкость каждой струны дрожит с собственной частотой позвоночника (vibration.js).
import { SPINE_HZ } from './vibration.js';
const PENTA = [0, 2, 4, 7, 9];

export class Lyre {
  // Выбор «звук / фон» запоминается на устройстве: выключила — при следующем заходе тоже тихо.
  // Фоновый гул сам не включается никогда: только если она нажала «Фон» (ключ v2 — прежнее «фон вкл по умолчанию» сброшено).
  constructor() {
    this.ctx = null; this.on = true; this.bgOn = false;
    try { const p = JSON.parse(localStorage.getItem('lira.sound.v2') ?? '{}'); this.on = p.on ?? true; this.bgOn = p.bg === true; } catch { /* приватный режим */ }
  }

  save() { try { localStorage.setItem('lira.sound.v2', JSON.stringify({ on: this.on, bg: this.bgOn })); } catch { /* приватный режим */ } }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = this.on ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    this.wet = ctx.createConvolver(); this.wet.buffer = this.impulse(4.2);
    const wg = ctx.createGain(); wg.gain.value = 0.55;
    this.wet.connect(wg).connect(this.master);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.7; this.dry.connect(this.master);
    this.bus = ctx.createGain(); this.bus.connect(this.dry); this.bus.connect(this.wet);
    if (this.bgOn) this.drone();
    // страницу скрыли (другая вкладка, свернули окно) — звук замолкает, вернулись — продолжается
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : this.on && ctx.resume()));
    if (!this.on) ctx.suspend();
  }

  impulse(sec) {
    const ctx = this.ctx, n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }

  drone() {
    const ctx = this.ctx;
    const g = ctx.createGain(), osc = [];
    g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 4);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoG = ctx.createGain(); lfoG.gain.value = 260; lfo.connect(lfoG).connect(lp.frequency); lfo.start(); osc.push(lfo);
    for (const [f, type, v] of [[73.42, 'sine', 1], [110, 'triangle', 0.35], [146.83, 'sine', 0.3], [220.5, 'sine', 0.12]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v;
      o.connect(og).connect(lp); o.start(); osc.push(o);
    }
    lp.connect(g).connect(this.bus);
    this.droneNodes = { g, osc };
  }

  // Фон (тихий гул) включается и выключается отдельно от струн.
  // Выключила — гул гаснет за полсекунды и останавливается совсем, а не просто тихнет.
  setBackground(on) {
    this.bgOn = on; this.save();
    if (!this.ctx) return;
    if (on) { if (!this.droneNodes) this.drone(); return; }
    const d = this.droneNodes; this.droneNodes = null;
    if (!d) return;
    const t = this.ctx.currentTime;
    d.g.gain.cancelScheduledValues(t); d.g.gain.setValueAtTime(d.g.gain.value, t); d.g.gain.linearRampToValueAtTime(0, t + 0.5);
    for (const o of d.osc) o.stop(t + 0.6);
    setTimeout(() => d.g.disconnect(), 800);
  }

  // Выключить — значит тишина наверняка: громкость гаснет за полсекунды, потом звук в браузере останавливается целиком.
  setOn(on) {
    this.on = on; this.save();
    if (!this.master) return;
    const g = this.master.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.setTargetAtTime(on ? 0.9 : 0, t, on ? 0.2 : 0.08);
    clearTimeout(this.offTimer);
    if (on) this.ctx.resume(); else this.offTimer = setTimeout(() => !this.on && this.ctx.suspend(), 500);
  }

  noteFor(index, k) {
    const deg = Math.floor(index * 0.55);
    const semi = PENTA[deg % 5] + 12 * Math.floor(deg / 5) + [0, 7, 12][k];
    return 146.83 * Math.pow(2, semi / 12);
  }

  // Щипок: несколько обертонов, у низких — долгий хвост, у высоких — короткий.
  // wobble 0…1 — «плывущий» звук (игра «Настройка»): пока позвонок не на месте, к струне добавляется
  // слегка расстроенный близнец и дрожь высоты; на месте (wobble 0) струна звучит чисто.
  pluck(freq, strength = 0.7, pan = 0, wobble = 0) {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.bus);
    const amp = 0.12 * (0.4 + strength);
    // пульсация с частотой позвоночника: громкость качается на ±45%
    const trem = ctx.createGain(); trem.gain.value = 1;
    const lfo = ctx.createOscillator(); lfo.frequency.value = SPINE_HZ;
    const depth = ctx.createGain(); depth.gain.value = 0.45;
    lfo.connect(depth).connect(trem.gain); lfo.start(t); lfo.stop(t + 6);
    trem.connect(p);
    [[1, 1, 5.5], [2, 0.45, 3.5], [3, 0.22, 2.2], [4, 0.12, 1.4], [5.02, 0.06, 0.9]].forEach(([h, a, dec]) => {
      const o = ctx.createOscillator(); o.type = h === 1 ? 'triangle' : 'sine';
      o.frequency.value = freq * h; o.detune.value = (Math.random() - 0.5) * 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g).connect(trem); o.start(t); o.stop(t + dec + 0.1);
      if (wobble > 0.02 && h <= 2) {
        const tw = ctx.createOscillator(); tw.type = o.type;
        tw.frequency.value = freq * h; tw.detune.value = 18 + wobble * 32;          // близнец на 18–50 центов выше
        const vib = ctx.createOscillator(); vib.frequency.value = 4.5;
        const vg = ctx.createGain(); vg.gain.value = wobble * 14;                    // дрожь высоты до ±14 центов
        vib.connect(vg).connect(o.detune); vib.connect(vg).connect(tw.detune);
        const g2 = ctx.createGain(); g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(amp * a * 0.8 * wobble, t + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        tw.connect(g2).connect(trem); tw.start(t); vib.start(t); tw.stop(t + dec + 0.1); vib.stop(t + dec + 0.1);
      }
    });
    // лёгкий «шорох» пальца по струне
    const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, ctx.sampleRate * 0.03, ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    n.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 6; bp.Q.value = 3;
    const ng = ctx.createGain(); ng.gain.value = amp * 0.5;
    n.connect(bp).connect(ng).connect(p); n.start(t);
  }

  bell(freq) {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [h, a] of [[2, 0.05], [5.4, 0.018], [8.9, 0.008]]) {
      const o = ctx.createOscillator(); o.frequency.value = freq * h;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
      o.connect(g).connect(this.bus); o.start(t); o.stop(t + 4.2);
    }
  }

  // Глиссандо по позвонкам снизу вверх — «главная струна звучит».
  sweep(count, gap = 0.12) {
    for (let i = 0; i < count; i++) setTimeout(() => this.pluck(this.noteFor(i, 0), 0.45, 0), i * gap * 1000);
  }

  // Тихий низкий гул главной струны.
  hum() { this.pluck(73.42, 0.9, 0); this.pluck(110, 0.5, 0); }
}
