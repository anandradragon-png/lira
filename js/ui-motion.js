// Моушн интерфейса: буквы заголовков проявляются по одной, панели въезжают после «Войти»,
// имя позвонка сменяется с переходом, полоска под ним показывает, насколько позвонок встал.

// Делит текст на буквы, каждой — свой номер для задержки анимации. Экранный диктор читает целое слово.
export function splitLetters(el, text = el.textContent) {
  el.textContent = '';
  el.setAttribute('aria-label', text);
  [...text].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'ch'; s.ariaHidden = 'true';
    s.style.setProperty('--i', i);
    s.textContent = ch === ' ' ? ' ' : ch;
    el.appendChild(s);
  });
  el.classList.add('split');
}

export function stagger(parent) { [...parent.children].forEach((c, i) => c.style.setProperty('--i', i)); }

// Подпись выбранного позвонка: старое имя уходит вверх и растворяется, новое проявляется по буквам.
export class Caption {
  constructor(sec, line) { this.sec = sec; this.line = line; this.text = ''; this.timer = 0; this.done = false; }

  set(text) {
    if (text === this.text) return;
    this.text = text;
    clearTimeout(this.timer);
    this.sec.classList.add('out');
    this.timer = setTimeout(() => { splitLetters(this.sec, text); this.sec.classList.remove('out'); }, 260);
  }

  progress(a) {
    this.line.style.setProperty('--a', Math.max(0, Math.min(1, a)).toFixed(3));
    const done = a > 0.97;
    if (done && !this.done) { this.line.classList.remove('done'); void this.line.offsetWidth; this.line.classList.add('done'); }
    this.done = done;
  }
}

// Короткая анимация на элементе: снять класс, пересчитать вёрстку, поставить снова — анимация стартует заново.
export function replay(el, cls) {
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

export function enterLive() { document.body.classList.add('live'); }
