import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { 'Shape' as ClosedOutline, 'ShapeGeometry' as FilledOutline } from 'three';
export type Triple = readonly [number, number, number];
export type Color = THREE.ColorRepresentation;
export type Solid = THREE.MeshToonMaterial | THREE.MeshBasicMaterial;
type Shadows = { cast?: boolean; receive?: boolean };

export const NO_CAST: Shadows = { cast: false };
export const NO_SHADOW: Shadows = { cast: false, receive: false };
export const INK = '#2a201d';

export const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const curve = (...points: Triple[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(points.map((point) => vec(...point)));

const lightSteps = new THREE.DataTexture(new Uint8Array([165, 165, 165, 205, 238, 255, 255, 255]), 8, 1, THREE.RedFormat);
lightSteps.minFilter = THREE.NearestFilter;
lightSteps.magFilter = THREE.NearestFilter;
lightSteps.needsUpdate = true;

export const toon = (color: Color, side: THREE.Side = THREE.FrontSide): THREE.MeshToonMaterial => new THREE.MeshToonMaterial({ color, gradientMap: lightSteps, side });
export const flat = (color: Color, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
export const shade = (color: Color, by: number): THREE.Color => new THREE.Color(color).multiplyScalar(by);
export const mixed = (from: Color, to: Color, share: number): THREE.Color => new THREE.Color(from).lerp(new THREE.Color(to), share);

export class Part extends THREE.Mesh<THREE.BufferGeometry, Solid | THREE.ShaderMaterial> {}

export const group = (...parts: THREE.Object3D[]): THREE.Group => {
  const made = new THREE.Group();
  for (const part of parts) made.add(part);
  return made;
};

export const mesh = (geometry: THREE.BufferGeometry, material: Part['material'], { cast = true, receive = true }: Shadows = {}): Part => {
  const made = new Part(geometry, material);
  made.castShadow = cast;
  made.receiveShadow = receive;
  return made;
};

export const eachPart = (root: THREE.Object3D, visit: (part: Part) => void): void => {
  root.traverse((node) => {
    if (node instanceof Part) visit(node);
  });
};

export const uncast = (root: THREE.Object3D): THREE.Object3D => {
  eachPart(root, (part) => { part.castShadow = false; });
  return root;
};

const originals = new Map<string, THREE.BufferGeometry>();
const copyOf = (key: string, build: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  const original = originals.get(key) ?? build();
  originals.set(key, original);
  return new THREE.BufferGeometry().copy(original);
};

const BODY_RADIUS = 10;
const BENDABLE = 3;
export const ball = ([rx, ry, rz]: Triple, material: Solid, at = vec(0, 0, 0), shadows?: Shadows): Part => {
  const detail = Math.max(rx, ry, rz) > BODY_RADIUS ? BENDABLE : 1;
  const made = mesh(copyOf(`ball ${detail}`, () => new THREE.SphereGeometry(1, 48 * detail, 32 * detail)), material, shadows);
  made.scale.set(rx, ry, rz);
  made.position.copy(at);
  return made;
};

export const block = ([w, h, d]: Triple, round: number, material: Solid, at = vec(0, 0, 0), shadows?: Shadows): Part => {
  const made = mesh(copyOf(`block ${w} ${h} ${d} ${round}`, () => new RoundedBoxGeometry(w, h, d, 5, round)), material, shadows);
  made.position.copy(at);
  return made;
};

const THREAD_RADIUS = 0.6;
const thread = (ends: THREE.Vector3[], radius: number, material: Solid, shadows?: Shadows): THREE.Group => group(
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ends), 8, radius, 10), material, shadows),
  ...ends.map((end) => {
    const tip = mesh(copyOf('thread tip', () => new THREE.SphereGeometry(1, 12, 8)), material, shadows);
    tip.scale.setScalar(radius);
    tip.position.copy(end);
    return tip;
  }),
);
export const tube = (points: THREE.Vector3[], radius: number, material: Solid, shadows?: Shadows): THREE.Group => {
  if (points.length === 2 && radius <= THREAD_RADIUS) return thread(points, radius, material, shadows);
  const made = group(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, radius, 16), material, shadows));
  for (const end of [points[0], points[points.length - 1]]) made.add(ball([radius, radius, radius], material, end, shadows));
  return made;
};

const RINGS = 28;
const RING_POINTS = 20;
export const tapered = (path: THREE.Curve<THREE.Vector3>, widthAt: (along: number) => number, material: Solid, thin = 1): Part => {
  const geometry = new THREE.TubeGeometry(path, RINGS, 1, RING_POINTS);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const along = Math.floor(i / (RING_POINTS + 1)) / RINGS;
    const center = path.getPointAt(along);
    const width = widthAt(along);
    const point = vec(position.getX(i), position.getY(i), position.getZ(i)).sub(center);
    position.setXYZ(i, center.x + point.x * width * thin, center.y + point.y * width, center.z + point.z * width * thin);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, material);
};

export const band = (path: THREE.Curve<THREE.Vector3>, from: number, to: number, radiusAt: (along: number) => number, material: Solid): Part => {
  const points = Array.from({ length: 9 }, (_, i) => path.getPointAt(from + ((to - from) * i) / 8));
  const made = tapered(new THREE.CatmullRomCurve3(points), (along) => radiusAt(from + (to - from) * along) + 0.09, material);
  made.castShadow = false;
  return made;
};

export const surfaceOf = (position: number[], index: number[], material: Solid, shadows?: Shadows): Part => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return mesh(geometry, material, shadows);
};
