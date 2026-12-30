import * as THREE from 'three';
import type { ModelLook } from './clips';
import { CLOUD_COATS } from './elementals';
import { puff } from './failedPlants';
import { bareheaded, beside, figure, reachOut, STILL } from './figure';
import { fallingHat, type Landing } from './hat';
import { ease, lerp } from './motion';
import { eachPart, group, mesh, mixed, NO_SHADOW, vec, type Part } from './parts';

type Ellipse = readonly [x: number, y: number, rx: number, ry: number];
const HEAPS: readonly Ellipse[] = [[0, -1.9, 12.4, 9.2], [-4.6, 5.4, 9.4, 8.8], [6.8, 3.8, 7.6, 7.2], [-12.4, -2.3, 7.2, 6.8], [13, -3.2, 6.6, 6.2], [-17.6, -5.6, 3.8, 3.6]];
const FOG: readonly Ellipse[] = [[0, -6.8, 12.5, 6.8], [-9.5, -8.8, 7.6, 4.2], [10, -8.4, 8, 4.5], [-2.6, -4, 9.4, 6], [7.4, -5.6, 7, 4.6], [-19.5, -7, 2.8, 1.2], [20.5, -10.6, 3, 1.2]];

const VERTEX = 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAGMENT = `
varying vec2 at;
uniform vec4 heaps[${HEAPS.length}];
uniform vec4 puffs[${FOG.length}];
uniform float time, stir, thin, soft, fog, shown;
uniform vec3 light, dark;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float curls(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 2; i++) { sum += size * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; size *= 0.5; }
  return sum;
}
void main() {
  vec2 flow = vec2(curls(at * 0.075 + vec2(-time * 0.35, 2.0)), curls(at * 0.075 + vec2(5.2, time * 0.3))) - 0.5;
  vec2 p = at + flow * stir * vec2(13.0, 8.0);
  float body = -1.0;
  for (int i = 0; i < ${HEAPS.length}; i++) { vec2 e = (p - heaps[i].xy) / heaps[i].zw; body = max(body, 1.0 - dot(e, e)); }
  float shreds = curls(p * vec2(0.13, 0.24) + flow * 2.0 + vec2(-time * 0.25, 0.0));
  float left = smoothstep(0.0, soft, body - thin * (0.35 + 1.9 * shreds) - smoothstep(0.7, 1.0, thin)) * (1.0 - 0.35 * thin);
  float bank = -1.0;
  vec2 q = at + flow * vec2(2.4, 1.6);
  for (int i = 0; i < ${FOG.length}; i++) { vec2 e = (q - puffs[i].xy) / puffs[i].zw; bank = max(bank, 1.0 - dot(e, e)); }
  float settled = fog * (0.58 * smoothstep(0.0, 0.35, bank) + 0.24 * smoothstep(0.25, 0.8, bank));
  float amount = 1.0 - (1.0 - left) * (1.0 - settled);
  vec3 color = mix(dark, light, smoothstep(-13.0, -7.0, at.y + shreds * 5.0 * stir));
  color = mix(color, vec3(0.50, 0.58, 0.69), 0.25 * settled * (1.0 - left));
  gl_FragColor = vec4(color, amount * shown);
  #include <colorspace_fragment>
}`;

const GREY = '#9aa0aa';
const FADED = 0.16;
type CloudCoat = (typeof CLOUD_COATS)[number];
const vapour = (coat: CloudCoat, s: number): Part => {
  const spread = ease(0.45, 2.7, s);
  const settles = ease(0.5, 2.6, s);
  const uniforms = {
    heaps: { value: HEAPS.map(([x, y, rx, ry]) => new THREE.Vector4(x * (1 + spread * 0.15), lerp(y, -6, spread * 0.5), rx * (1.03 + spread * 0.15), ry * (1.03 - spread * 0.15))) },
    puffs: { value: FOG.map(([x, y, rx, ry]) => new THREE.Vector4(x * lerp(0.6, 1, settles), y, rx, ry)) },
    time: { value: s },
    stir: { value: ease(0.3, 1.7, s) },
    thin: { value: ease(0.35, 2.3, s) },
    soft: { value: lerp(0.05, 0.3, ease(0.3, 1.3, s)) },
    fog: { value: ease(0.45, 1.7, s) },
    shown: { value: ease(0.25, 0.42, s) },
    light: { value: mixed(coat.light, GREY, FADED) },
    dark: { value: mixed(coat.base, GREY, FADED) },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthTest: false, depthWrite: false });
  const made = mesh(new THREE.PlaneGeometry(110, 60), material, NO_SHADOW);
  made.renderOrder = -50;
  return made;
};

const POP = 0.28;
const VAPOUR_FROM = 0.25;
const SOLID_UNTIL = 0.43;
const HAT_ON_FOG: Landing = { at: [-1, 3.6, -0.6], lean: 0.14, letsGo: 0.4 };
export const drawDissipated = (pet: ModelLook, s: number): THREE.Group => {
  const coat = CLOUD_COATS[pet.coat] ?? CLOUD_COATS[0];
  const look = figure(bareheaded(pet), 0.1, { mood: s > 0.3 ? { eyes: 'shut' } : {}, life: STILL, dull: ease(0.05, 0.4, s) * FADED, dye: new THREE.Color(GREY) });
  if (pet.hasHat) look.group.add(fallingHat(pet.kind, s, HAT_ON_FOG));
  eachPart(look.group, (part) => {
    if (part.material.vertexColors) part.visible = s < SOLID_UNTIL;
    else part.material.transparent = true;
  });
  look.group.position.y = -2.6 * ease(0.6, 2.4, s);
  const root = group(look.group);
  if (s < POP) reachOut(root, look, beside(look));
  if (s > VAPOUR_FROM) root.add(vapour(coat, s));
  const age = (s - POP) / 0.5;
  if (age >= 0 && age < 1) for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.3;
    const far = 1.6 + 4.6 * (1 - (1 - age) ** 2.4);
    const size = (i % 2 ? 2.7 : 2.1) * (1 - age) ** 0.6;
    root.add(group(...puff(beside(look)(side).add(vec(Math.cos(angle) * far, Math.sin(angle) * far * 0.85 + age * 1.5, 2)), size, coat.light, 0.95)));
  }
  return root;
};
