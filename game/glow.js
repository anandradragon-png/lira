// Карта внимания на её позвоночнике: каждая бусина светится тем ярче, чем больше дней она её чувствовала.
// Это не очки за ловкость, а след её внимания — за неделю видно, куда она уже «дошла».
import { GLOW_FULL } from './config.js';

export function applyGlow(app, progress) {
  for (const b of app.spine.beads) {
    const n = progress.attention(b.id);
    b.mat.userData.u.lit.value = Math.min(1, n / GLOW_FULL);
  }
}
