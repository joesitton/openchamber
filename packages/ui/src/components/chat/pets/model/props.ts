import * as THREE from 'three';
import type { LaptopFace } from './laptopMoves';
import { ball, block, ClosedOutline, flat, group, mesh, NO_CAST, NO_SHADOW, toon, tube, vec, type Color, type Part } from './parts';

const PAPER = '#fdf8ec';
const TEXT = '#8a8494';
const strip = (w: number, h: number, color: Color, x: number, y: number, z: number): Part => block([w, h, 0.16], 0.07, flat(color), vec(x, y, z), NO_CAST);

type Held = { group: THREE.Group; left: THREE.Vector3; right: THREE.Vector3 };

export const bookProp = (): Held => {
  const made = group();
  for (const side of [-1, 1]) {
    const half = group(block([7.4, 12.4, 0.8], 0.38, toon('#c2475f'), vec(side * 3.7, 0, 0)));
    const arch = new ClosedOutline();
    arch.moveTo(0, 0).quadraticCurveTo(0.6, 2.1, 2.6, 1.9).quadraticCurveTo(5, 1.7, 6.8, 1.1).lineTo(6.8, 0).lineTo(0, 0);
    const pages = mesh(new THREE.ExtrudeGeometry(arch, { depth: 11, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2).translate(0, 5.5, 0.3), toon(PAPER));
    pages.scale.x = side;
    half.add(pages);
    const text = group();
    if (side < 0) {
      text.add(strip(4.4, 3.4, '#7fc0b8', 0, 2.5, 0), ball([0.85, 0.85, 0.12], flat('#ffd66b'), vec(1, 3.1, 0.06)));
      [4.4, 3.6, 4.2].forEach((w, row) => text.add(strip(w, 0.7, TEXT, (w - 4.4) / 2, -0.7 - row * 1.5, 0)));
    } else [4.4, 3.6, 4.4, 3, 4.2, 2.4].forEach((w, row) => text.add(strip(w, 0.7, TEXT, (w - 4.4) / 2, 3.8 - row * 1.5, 0)));
    text.position.set(side * 3.9, 0, 2.18);
    text.rotation.y = side * 0.13;
    half.add(text);
    half.rotation.y = -side * 0.3;
    made.add(half);
  }
  const spine = mesh(new THREE.CapsuleGeometry(0.75, 11, 6, 16), toon('#9c3449'));
  spine.position.z = -0.2;
  made.add(spine, block([0.9, 4.6, 0.2], 0.09, toon('#ffc94d'), vec(0.5, -7, 1.6)));
  return { group: made, left: vec(-6.6, -2.6, 1.6), right: vec(4, -5.9, 2.2) };
};

export const fileProp = (): Omit<Held, 'right'> => {
  const under = block([10.6, 13.6, 0.4], 0.18, toon('#d9d2c2'), vec(0.5, -0.3, -0.45));
  under.rotation.z = -0.07;
  const made = group(under, block([10.6, 13.6, 0.5], 0.22, toon(PAPER)), strip(8, 1.7, '#5b9be0', -0.2, 4.7, 0.3));
  [7.6, 5.8, 8, 6.6, 4.4].forEach((w, row) => {
    if (row === 2) made.add(strip(8.8, 1.5, '#ffe07a', 0, 2.4 - row * 1.75, 0.27));
    made.add(strip(w, 0.7, TEXT, (w - 8) / 2 - 0.1, 2.4 - row * 1.75, 0.32));
  });
  return { group: made, left: vec(-5.6, -2.6, -0.4) };
};

export const glassTool = (): THREE.Group => {
  const handle = mesh(new THREE.CapsuleGeometry(1.05, 4.2, 8, 18), toon('#d9643f'));
  handle.position.y = -7.6;
  const collar = mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 18), toon('#c9cfdb'));
  collar.position.y = -4.7;
  return group(
    mesh(new THREE.TorusGeometry(3.8, 0.75, 18, 48), toon('#e9b949')),
    ball([3.4, 3.4, 0.2], flat('#cfeaff', 0.42), vec(0, 0, 0), NO_SHADOW),
    tube([vec(-2.2, 0.5, 0.35), vec(-1.7, 1.6, 0.35), vec(-0.6, 2.3, 0.35)], 0.28, flat('#ffffff', 0.9), NO_SHADOW),
    collar,
    handle,
  );
};

const CODE = [
  { color: '#8b93a8', width: 4, indent: 0 }, { color: '#f2a65a', width: 3, indent: 1 }, { color: '#8fe06a', width: 5.6, indent: 1 },
  { color: '#6fc3ff', width: 4.4, indent: 2 }, { color: '#8fe06a', width: 6, indent: 1 }, { color: '#ff7d8c', width: 3.6, indent: 0 },
];
const codeLines = (): Part[] => CODE.map(({ color, width, indent }, row) => strip(width * 1.35, 0.78, color, -6.2 + indent * 1.1 + width * 0.675, 8.1 - row * 1.32, 0.64));

const PROMPT = '#5ee08a';
const OUTPUT = '#dfe6ee';
const TERMINAL = [{ isCommand: true, width: 5.2 }, { isCommand: false, width: 8.6 }, { isCommand: false, width: 6.4 }, { isCommand: true, width: 3.4 }];
const LINE_START = -6;
const COMMAND_START = -3.9;
const terminalLines = (scrolled: number): THREE.Object3D[] => TERMINAL.flatMap((_, row) => {
  const { isCommand, width } = TERMINAL[(row + scrolled) % TERMINAL.length];
  const y = 7.7 - row * 1.75;
  if (!isCommand) return [strip(width, 0.8, OUTPUT, LINE_START + width / 2, y, 0.64)];
  const mark = tube([vec(LINE_START, y + 0.62, 0.66), vec(LINE_START + 0.95, y, 0.66), vec(LINE_START, y - 0.62, 0.66)], 0.26, flat(PROMPT), NO_CAST);
  return [mark, strip(width, 0.8, PROMPT, COMMAND_START + width / 2, y, 0.64)];
});

const stroke = (...points: [number, number][]): THREE.Object3D[] => points.slice(1).map(([x, y], i) => (
  tube([vec(points[i][0], points[i][1], 0.75), vec(x, y, 0.75)], 0.75, flat('#ffffff'), NO_CAST)
));
const screenOf = (screen: 'code' | LaptopFace, scrolled: number): THREE.Object3D[] => {
  const panel = (color: Color) => block([13.8, 9.6, 0.3], 0.14, flat(color), vec(0, 5.6, 0.45), NO_CAST);
  if (screen === 'good') return [panel('#3f9142'), ...stroke([-3.2, 5.6], [-0.9, 3.2], [3.4, 8])];
  if (screen === 'bad') return [panel('#c8463c'), ...stroke([-2.5, 3.1], [2.5, 8.1]), ...stroke([-2.5, 8.1], [2.5, 3.1])];
  const buttons = ['#ff6b6b', '#ffd05c', '#6bd66f'].map((color, i) => ball([0.42, 0.42, 0.1], flat(color), vec(-6 + i * 1.2, 9.5, 0.62), NO_CAST));
  return [panel('#1c2233'), ...buttons, ...(screen === 'code' ? codeLines() : terminalLines(scrolled))];
};

const LID_ANGLE = -0.32;
export const laptopProp = (press = 0, screen: 'code' | LaptopFace = 'code', scrolled = 0): Held & { shutBy: (share: number) => void } => {
  const made = laptopBase();
  made.add(block([13.4, 0.2, 5.4], 0.09, toon('#5f7096'), vec(0, 0.66, 3.6), NO_CAST), block([4.6, 0.2, 2.2], 0.09, toon('#7e92ba'), vec(0, 0.66, 8.2), NO_CAST));
  for (let row = 0; row < 3; row += 1) for (let column = 0; column < 7; column += 1) {
    const x = (column - 3) * 1.82;
    const isDown = (press > 0.25 && x > 0.5 && (column + row) % 2 === 0) || (press < -0.25 && x < -0.5 && (column + row) % 2 === 1);
    made.add(block([1.45, 0.55, 1.35], 0.2, toon('#eef2fb'), vec(x, isDown ? 0.62 : 0.95, 1.9 + row * 1.7), NO_CAST));
  }
  const lid = laptopLid();
  lid.add(...screenOf(screen, scrolled));
  const shutBy = (share: number) => {
    lid.rotation.x = LID_ANGLE + (Math.PI / 2 - LID_ANGLE) * share;
    lid.position.set(0, 1.2 * share, -0.6 * share);
  };
  shutBy(0);
  made.add(lid);
  return { group: made, left: vec(-3.8, 2.7, 4.4), right: vec(3.9, 2.7, 5), shutBy };
};

const laptopBase = () => group(block([15.4, 1.4, 10], 0.65, toon('#94a8cf'), vec(0, 0, 5)));
const laptopLid = () => group(block([15.4, 11.2, 1], 0.48, toon('#aebfe0'), vec(0, 5.6, 0)), ball([1.6, 1.6, 0.2], toon('#eef2fb'), vec(0, 5.8, -0.5)));
