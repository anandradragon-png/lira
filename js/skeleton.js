// Остальной скелет — череп, руки, ноги (BodyParts3D): чтобы картина была целой, а не туловищем без головы и конечностей.
// Полупрозрачный, как окружение позвоночника; череп сидит на атланте и наклоняется вместе с ним.
// Кости рук и ног повёрнуты в суставах под позу фигуры (руки чуть отведены) — это сделано при подготовке моделей.
import * as THREE from 'three';
import { loadAnatomy } from './anatomy.js';
import { ghostBoneMaterial } from './materials.js';

export async function addSkeleton(spine) {
  // Кости рук и ног видны только сквозь прозрачную кожу: при плотной коже их нет — иначе пальцы скелета
  // торчат из кистей фигуры (поза рук у фигуры и у скелета немного разная).
  const parts = await loadAnatomy(() => {}, 'skeleton');
  const limbMat = ghostBoneMaterial(0.28), skullMat = spine.skullMat ?? ghostBoneMaterial(0.35);
  const atlas = spine.byId('C1');
  for (const [, p] of parts) {
    if (p.role === 'skull') {
      const g = p.geometry.clone(); g.translate(-atlas.pivot.x, -atlas.pivot.y, -atlas.pivot.z);
      const m = new THREE.Mesh(g, skullMat);
      atlas.group.add(m);
    } else spine.root.add(new THREE.Mesh(p.geometry, limbMat));
  }
  // Полупрозрачные кости рисуются в постоянном порядке: иначе при повороте камеры они пересортировываются
  // каждый кадр и мелькают друг перед другом.
  // Все они рисуются до кожи (у кожи порядок 10).
  let n = 0;
  spine.root.traverse((o) => { if (o.isMesh && o.material.transparent && !o.material.depthWrite) o.renderOrder = 1 + 0.001 * n++; });
  return { limbMat, skullMat };
}

// Видимость костей рук, ног и черепа по глубине взгляда: 0 — плотная кожа, 1 — только кости.
export function skeletonDepth(sk, d) {
  const k = THREE.MathUtils.smoothstep(d, 0.3, 0.75);
  sk.limbMat.opacity = 0.28 * k; sk.skullMat.opacity = 0.35 * k;
  sk.limbMat.visible = sk.skullMat.visible = k > 0.001;
}
