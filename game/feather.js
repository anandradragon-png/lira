// Золотое перо для крыльев Юпика: стержень, опахало с разделёнными бородками и пух у основания.
// Движение — в css/game.css (.feather-svg): перо опускается, покачиваясь, потом парит, по нему пробегает блик.
let n = 0;

const BARBS = [30, 44, 58, 72, 86, 100, 112].map((y, i) =>
  `<path d="M33 ${y} Q${22 - (i % 2) * 2} ${y - 4} ${17 + i * 0.6} ${y - 14}"/><path d="M33 ${y - 4} Q${43 + (i % 2) * 2} ${y - 8} ${48 - i * 0.8} ${y - 18}"/>`).join('');

export function featherSvg(small = false) {
  const id = `fth${++n}`;
  return `<svg class="feather-svg${small ? ' small' : ''}" viewBox="0 0 64 160" aria-hidden="true">
  <defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="#FFE9A8"/><stop offset=".45" stop-color="#D4AF37"/><stop offset="1" stop-color="#9A7B1A"/>
    </linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF6D8" stop-opacity="0"/><stop offset=".5" stop-color="#FFF6D8" stop-opacity=".85"/><stop offset="1" stop-color="#FFF6D8" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="${id}c"><path d="M33 6 C47 18 55 46 51 78 C49 98 43 116 35 127 L32 127 C23 116 13 98 13 74 C13 44 21 20 33 6 Z"/></clipPath>
  </defs>
  <path d="M33 6 C47 18 55 46 51 78 C49 98 43 116 35 127 L32 127 C23 116 13 98 13 74 C13 44 21 20 33 6 Z" fill="url(#${id}g)"/>
  <g fill="none" stroke="#FFF1C4" stroke-opacity=".45" stroke-width=".7">${BARBS}</g>
  <g fill="none" stroke="#1a1612" stroke-width="1.6" stroke-linecap="round">
    <path d="M13.5 80 L22 74"/><path d="M15 96 L24 88"/><path d="M50.5 66 L42 62"/><path d="M48 98 L40 92"/>
  </g>
  <g clip-path="url(#${id}c)"><rect class="feather-shine" x="0" y="-40" width="64" height="40" fill="url(#${id}s)"/></g>
  <g fill="none" stroke="#FFE9A8" stroke-opacity=".7" stroke-width="1" stroke-linecap="round">
    <path d="M33 128 q-8 2 -12 -4"/><path d="M33 132 q-7 3 -10 0"/><path d="M33 128 q8 2 11 -5"/><path d="M33 133 q7 2 9 -2"/>
  </g>
  <path d="M33 156 Q34 100 33 8" fill="none" stroke="#FFF1C4" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;
}
