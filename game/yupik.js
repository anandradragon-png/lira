// Юпик — пушистый белый дракончик Юпленда. Картинка по состоянию, облачко с репликой, перья.
// Картинки — art/yupik/ (из YupMatch, Светлана разрешила 03.12.2026; yupik_sad.png не используем).
// Если файла нет — рисуется простая заглушка (белый пушистик с золотыми рожками).
// Чтобы сменить стиль Юпика, достаточно положить другие картинки с теми же именами.
const ART = { happy: 'art/yupik/happy.png', level: 'art/yupik/level.png', sleep: 'art/yupik/happy.png', fly: 'art/yupik/level.png' };

const PLACEHOLDER = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs><radialGradient id="yf" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#e9e2d6"/></radialGradient></defs>
  <path d="M40 34 L34 14 L48 30 Z M80 34 L86 14 L72 30 Z" fill="#D4AF37"/>
  <ellipse cx="60" cy="68" rx="40" ry="38" fill="url(#yf)"/>
  <ellipse cx="60" cy="52" rx="30" ry="24" fill="url(#yf)"/>
  <circle class="eye" cx="49" cy="52" r="4.5" fill="#2a2018"/><circle class="eye" cx="71" cy="52" r="4.5" fill="#2a2018"/>
  <path d="M53 63 Q60 68 67 63" stroke="#2a2018" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M22 70 Q8 58 14 44 Q24 58 30 62 Z M98 70 Q112 58 106 44 Q96 58 90 62 Z" fill="#f4efe6" stroke="#D4AF37" stroke-width="1.2"/>
</svg>`;

export class Yupik {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'yupik';
    this.el.innerHTML = `<div class="yupik-pic"></div><div class="yupik-feathers" aria-hidden="true"></div>`;
    root.appendChild(this.el);
    this.pic = this.el.querySelector('.yupik-pic');
    this.state = null;
    this.ok = null;                                              // есть ли картинки на этом устройстве
    const probe = new Image();
    probe.onload = () => { this.ok = true; this.set(this.state ?? 'happy'); };
    probe.onerror = () => { this.ok = false; this.set(this.state ?? 'happy'); };
    probe.src = ART.happy;
  }

  // happy — радуется, level — гордится находкой, sleep — спит, fly — летит (после девятого пера)
  set(state) {
    this.state = state;
    this.el.dataset.state = state;
    if (this.ok) this.pic.innerHTML = `<img src="${ART[state] ?? ART.happy}" alt="">`;
    else if (this.ok === false) this.pic.innerHTML = PLACEHOLDER;
  }

  // перья: до девяти золотых пёрышек под Юпиком (стадия крыльев)
  feathers(n) {
    const f = this.el.querySelector('.yupik-feathers');
    f.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  }

  // короткий «прыжок радости»
  hop() { this.el.classList.remove('hop'); void this.el.offsetWidth; this.el.classList.add('hop'); }
}
