// Материалы тканей: кость, межпозвонковый диск, кожа. Цвета — как у живой ткани.
// Состояние позвонка видно по подсветке: смещён — красноватый, встал на место — зелёный.
// Когда выровнен весь позвоночник, по всему скелету от таза к голове и стопам проходит зелёная волна света.
// Мягкая палитра (soft = 1, игра для игрока): «ждёт струн» — янтарный, «на месте» — золотой, волна тоже золотая.
import * as THREE from 'three';

const NOISE = /* glsl */`
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z);}
`;

// Общая для всех костей волна: центр (таз), радиус фронта, сила фронта и спокойное свечение после неё.
export const WAVE = { waveO: { value: new THREE.Vector3() }, waveR: { value: 0 }, waveOn: { value: 0 }, calm: { value: 0 }, soft: { value: 0 } };
const WAVE_GLSL = 'uniform vec3 waveO; uniform float waveR, waveOn, calm, soft; varying vec3 vWorld;';
const WAVE_LIGHT = `{
  float wd = abs(length(vWorld - waveO) - waveR);
  float wrim = pow(max(0.0, 1.0 - abs(dot(normalize(normal), vec3(0,0,1)))), 1.5);
  totalEmissiveRadiance += mix(vec3(0.3,1.0,0.45), vec3(1.0,0.78,0.32), soft) * (exp(-wd * wd / 60.0) * waveOn * 1.3 + calm * (0.08 + wrim * 0.3));
}`;

function withObjectPos(sh) {
  Object.assign(sh.uniforms, WAVE);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vWorld;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
}

/**
 * Кость: слоновая кость с тёплыми пятнами и мелкой пористостью кортикального слоя.
 * glow — зелёный отклик «встал», focus — выбранный позвонок (золотой контур), tension — насколько смещён (красноватый тон).
 */
export function boneMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xe8dcc6, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.25, sheenColor: new THREE.Color(0xffe2c0) });
  m.userData.u = { glow: { value: 0 }, focus: { value: 0 }, tension: { value: 0 }, time: { value: 0 }, lit: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    withObjectPos(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;\nuniform float glow,focus,tension,time,lit;\n${WAVE_GLSL}\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pores = smoothstep(0.18, 0.5, vnoise(vObj * 16.0));
        float mott = vnoise(vObj * 2.2) * 0.6 + vnoise(vObj * 7.0) * 0.4;
        vec3 ivory = mix(vec3(0.62,0.53,0.41), vec3(0.84,0.78,0.69), mott);
        diffuseColor.rgb = ivory * mix(0.8, 1.0, pores);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.82,0.28,0.3), vec3(0.86,0.46,0.18), soft), tension * 0.62);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42,0.82,0.5), vec3(1.0,0.86,0.5), soft), min(glow, 1.0) * mix(0.6, 0.7, soft));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(max(0.0, 1.0 - abs(dot(normalize(normal), vec3(0,0,1)))), 2.5);
        totalEmissiveRadiance += mix(vec3(1.0,0.2,0.25), vec3(1.0,0.42,0.06), soft) * tension * (0.1 + rim * 0.7);
        totalEmissiveRadiance += mix(vec3(0.25,1.0,0.4), vec3(1.0,0.82,0.4), soft) * min(glow, 2.4) * mix(0.08 + rim * 0.55, 0.16 + rim * 0.7, soft);
        totalEmissiveRadiance += vec3(1.0,0.75,0.3) * focus * (rim * 0.22 + max(focus - 1.0, 0.0) * 0.3);   // выше 1 — игра: волна-подсказка и отмеченные позвонки светятся целиком
        totalEmissiveRadiance += vec3(1.0,0.93,0.8) * lit * (0.05 + rim * 0.3) * (0.92 + 0.08 * sin(time * 0.9));   // карта внимания: тёплый свет, «сколько раз почувствовала»
        ${WAVE_LIGHT}`);
  };
  return m;
}

// Полупрозрачная кость для окружения (таз, лопатки, череп, руки, ноги): видно форму, но не заслоняет позвоночник.
export function ghostBoneMaterial(opacity) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xded0b8, roughness: 0.6, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    withObjectPos(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${WAVE_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.45,0.85,0.55), vec3(0.95,0.84,0.55), soft), calm * 0.55);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${WAVE_LIGHT}`);
  };
  return m;
}

// Межпозвонковый диск: волокнистый хрящ, перламутровый, с кольцами фиброзного кольца.
export function discMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xd8e2ea, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  m.userData.u = { squeeze: { value: 0 }, glow: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    withObjectPos(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;\nuniform float squeeze,glow;\n${WAVE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rings = 0.5 + 0.5 * sin(length(vObj.xz * vec2(1.0, 1.3)) * 18.0);
        diffuseColor.rgb = mix(vec3(0.78,0.82,0.86), vec3(0.95,0.95,0.96), rings);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88,0.62,0.58), squeeze * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.7,0.92,0.72), vec3(0.98,0.9,0.66), soft), min(glow, 1.0) * 0.3);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${WAVE_LIGHT}`);
  };
  return m;
}

/**
 * Кожа: тёплый телесный тон с мягким контурным светом.
 * ghost 0 — плотная кожа, 1 — остаётся только контур; fade — общая видимость; gold — «новая ты».
 */
export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xd9a688, roughness: 0.58, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc9a8), transparent: true });
  m.userData.u = { ghost: { value: 0 }, fade: { value: 1 }, gold: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float ghost, fade, gold;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95,0.78,0.42), gold);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(max(0.0, 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)))), 2.2);
        totalEmissiveRadiance += mix(vec3(0.9,0.6,0.45), vec3(1.0,0.75,0.35), gold) * rim * (0.12 + ghost * 0.45 + gold * 0.6);
        diffuseColor.a = fade * mix(1.0, 0.03 + rim * 0.75, ghost);`);
  };
  return m;
}
