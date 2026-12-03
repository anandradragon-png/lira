// Тело вокруг позвоночника: настоящая фигура (MakeHuman, CC0), женская или мужская, подогнанная под скелет.
// Глубина взгляда: 0 — плотная кожа, 0.5 — кожа становится контуром, 1 — видно только кости.
import * as THREE from 'three';
import { loadFigure } from './anatomy.js';
import { skinMaterial } from './materials.js';
import { breath } from './breath.js';

export class Body {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.skinMat = skinMaterial();
    this.cache = new Map();
  }

  async build(female) {
    if (!this.cache.has(female)) this.cache.set(female, await loadFigure(female));
    this.root.clear();
    this.mesh = new THREE.Mesh(this.cache.get(female), this.skinMat);
    this.mesh.renderOrder = 10;
    this.mesh.position.z = female ? 2.2 : 1.2; // кожа спины ложится поверх остистых отростков и рёбер
    this.root.add(this.mesh);
  }

  // Дыхание кожи — в одном ритме с рёбрами (breath.js): на вдохе грудная клетка чуть расширяется.
  breathe(time) {
    if (!this.mesh) return;
    const u = (breath(time) + 1) / 2;
    this.mesh.scale.set(1 + 0.008 * u, 1 + 0.002 * u, 1 + 0.016 * u);
  }

  setDepth(d) {
    const sm = THREE.MathUtils.smoothstep, u = this.skinMat.userData.u;
    u.ghost.value = sm(d, 0.02, 0.45);
    u.fade.value = 1 - 0.8 * sm(d, 0.55, 1);
    this.skinMat.depthWrite = u.ghost.value < 0.02;
  }
}
