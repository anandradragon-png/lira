// Опоры главной струны: золотая точка в центре Земли под стопами и звезда над головой.
import * as THREE from 'three';

export const EARTH_Y = -130, STAR_Y = 230;

export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,230,170,0.85)'); r.addColorStop(0.5, 'rgba(212,175,55,0.22)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class Poles {
  constructor(scene) {
    const tex = glowTexture();
    const make = (color, size, y) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.scale.setScalar(size); s.position.set(0, y, 0); scene.add(s);
      return s;
    };
    this.earth = make(new THREE.Color(2.4, 1.7, 0.6), 26, EARTH_Y);
    this.star = make(new THREE.Color(2.6, 2.2, 1.4), 40, STAR_Y);
  }

  // Вспышка звезды, когда выровнен весь позвоночник: волна света доходит до неё и раскрывает её.
  flare(at) { this.flareAt = at; }

  update(time) {
    const f = this.flareAt != null && time >= this.flareAt ? Math.exp(-(time - this.flareAt) * 1.4) : 0;
    this.earth.material.opacity = 0.9 + 0.05 * Math.sin(time * 0.5);
    this.star.material.opacity = Math.min(1, 0.9 + 0.05 * Math.sin(time * 0.5 + 1) + f);
    this.star.scale.setScalar(40 * (1 + 1.2 * f));
    this.star.material.rotation = time * 0.05;
  }
}
